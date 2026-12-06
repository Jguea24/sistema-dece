-- =====================================================================
-- SISTEMA DECE · MÓDULO 7: REPORTES
-- Estadísticas agregadas (solo conteos, sin datos personales) de un periodo.
-- SECURITY INVOKER: RLS se aplica con los permisos de quien consulta,
-- así la coordinadora obtiene todo el DECE y el profesional solo lo suyo.
-- =====================================================================

create or replace function public.reporte_estadistico(p_desde date, p_hasta date)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_resultado jsonb;
begin
  if (select privado.rol_actual()) is distinct from 'coordinadora'
     and (select privado.rol_actual()) is distinct from 'profesional' then
    raise exception 'No tiene permiso para ver reportes.' using errcode = '42501';
  end if;
  if p_desde is null or p_hasta is null or p_hasta < p_desde then
    raise exception 'Periodo no válido.' using errcode = '22023';
  end if;
  if p_hasta - p_desde > 1100 then
    raise exception 'El periodo no puede superar los 3 años.' using errcode = '22023';
  end if;

  with
  at as (
    select a.id, a.fecha, a.tipo, a.motivo from public.atenciones a
    where a.fecha between p_desde and p_hasta
  ),
  part as (
    select ae.atencion_id, ae.estudiante_id, e.curso
    from public.atenciones_estudiantes ae
    join at on at.id = ae.atencion_id
    join public.estudiantes e on e.id = ae.estudiante_id
  ),
  ca as (
    select c.id, c.categoria, c.estado, c.fecha_apertura, c.fecha_cierre, e.curso
    from public.casos c join public.estudiantes e on e.id = c.estudiante_id
  ),
  de as (
    select d.institucion, d.protocolo, d.estado, d.fecha_derivacion
    from public.derivaciones d where d.fecha_derivacion between p_desde and p_hasta
  ),
  ci as (
    select c.fecha, c.estado, c.tipo from public.citas c
    where c.fecha between p_desde and least(p_hasta, (now() at time zone 'America/Guayaquil')::date)
  ),
  meses as (
    select to_char(m, 'YYYY-MM') as mes
    from generate_series(date_trunc('month', p_desde), date_trunc('month', p_hasta), interval '1 month') m
  )
  select jsonb_build_object(
    'resumen', jsonb_build_object(
      'atenciones',            (select count(*) from at),
      'estudiantes_atendidos', (select count(distinct estudiante_id) from part),
      'casos_nuevos',          (select count(*) from ca where fecha_apertura between p_desde and p_hasta),
      'casos_cerrados',        (select count(*) from ca where fecha_cierre between p_desde and p_hasta),
      'casos_activos_hoy',     (select count(*) from ca where estado <> 'cerrado'),
      'derivaciones',          (select count(*) from de),
      'derivaciones_pendientes', (select count(*) from de where estado = 'pendiente'),
      'citas_atendidas',       (select count(*) from ci where estado = 'atendida'),
      'citas_no_asistio',      (select count(*) from ci where estado = 'no_asistio'),
      'citas_canceladas',      (select count(*) from ci where estado = 'cancelada'),
      'citas_sin_actualizar',  (select count(*) from ci where estado = 'pendiente')
    ),
    'atenciones_por_tipo', (
      select coalesce(jsonb_agg(jsonb_build_object('clave', tipo, 'total', n) order by n desc), '[]')
      from (select tipo::text, count(*) n from at group by tipo) x
    ),
    'atenciones_por_motivo', (
      select coalesce(jsonb_agg(jsonb_build_object('clave', motivo, 'total', n) order by n desc), '[]')
      from (select motivo, count(*) n from at group by motivo) x
    ),
    'por_mes', (
      select jsonb_agg(jsonb_build_object(
        'mes', m.mes,
        'atenciones',   (select count(*) from at where to_char(at.fecha, 'YYYY-MM') = m.mes),
        'casos_nuevos', (select count(*) from ca where to_char(ca.fecha_apertura, 'YYYY-MM') = m.mes and ca.fecha_apertura between p_desde and p_hasta),
        'derivaciones', (select count(*) from de where to_char(de.fecha_derivacion, 'YYYY-MM') = m.mes),
        'citas_atendidas', (select count(*) from ci where to_char(ci.fecha, 'YYYY-MM') = m.mes and ci.estado = 'atendida')
      ) order by m.mes)
      from meses m
    ),
    'por_curso', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'curso', curso, 'atenciones', atenciones, 'estudiantes', estudiantes, 'casos_nuevos', casos_nuevos
      ) order by curso), '[]')
      from (
        select coalesce(p.curso, c.curso) as curso,
               coalesce(p.atenciones, 0) as atenciones,
               coalesce(p.estudiantes, 0) as estudiantes,
               coalesce(c.casos_nuevos, 0) as casos_nuevos
        from (select curso, count(distinct atencion_id) atenciones, count(distinct estudiante_id) estudiantes from part group by curso) p
        full join (select curso, count(*) casos_nuevos from ca where fecha_apertura between p_desde and p_hasta group by curso) c
          on c.curso = p.curso
      ) x
    ),
    'casos_por_categoria', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'clave', categoria, 'nuevos', nuevos, 'cerrados', cerrados, 'activos_hoy', activos
      ) order by nuevos desc, activos desc), '[]')
      from (
        select categoria,
               count(*) filter (where fecha_apertura between p_desde and p_hasta) nuevos,
               count(*) filter (where fecha_cierre between p_desde and p_hasta) cerrados,
               count(*) filter (where estado <> 'cerrado') activos
        from ca group by categoria
      ) x
      where nuevos + cerrados + activos > 0
    ),
    'derivaciones_por_institucion', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'clave', institucion, 'total', total, 'respondidas', respondidas, 'pendientes', pendientes, 'sin_respuesta', sin_respuesta
      ) order by total desc), '[]')
      from (
        select institucion, count(*) total,
               count(*) filter (where estado = 'respondida') respondidas,
               count(*) filter (where estado = 'pendiente') pendientes,
               count(*) filter (where estado = 'sin_respuesta') sin_respuesta
        from de group by institucion
      ) x
    ),
    'derivaciones_por_protocolo', (
      select coalesce(jsonb_agg(jsonb_build_object('clave', protocolo, 'total', n) order by n desc), '[]')
      from (select coalesce(protocolo, 'ninguno') protocolo, count(*) n from de group by 1) x
    )
  ) into v_resultado;

  return v_resultado;
end;
$$;

revoke execute on function public.reporte_estadistico(date, date) from public, anon;
grant  execute on function public.reporte_estadistico(date, date) to authenticated;
