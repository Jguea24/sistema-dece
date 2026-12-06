-- =====================================================================
-- SISTEMA DECE · MÓDULO 5: DERIVACIONES
-- Registro de a dónde se derivó al estudiante, cuándo y con qué respuesta.
-- Respaldo de la aplicación de los protocolos de actuación.
-- Acceso:
--   · Coordinadora: todas.
--   · Profesional: las que registró, las de sus casos y las de estudiantes
--     con un caso activo asignado.
--   · Docente: sin acceso.
-- No se eliminan.
-- =====================================================================

create type public.estado_derivacion as enum ('pendiente', 'respondida', 'sin_respuesta');

create table public.derivaciones (
  id                  uuid primary key default gen_random_uuid(),
  estudiante_id       uuid not null references public.estudiantes (id),
  caso_id             uuid references public.casos (id),
  institucion         text not null check (institucion in (
                        'msp', 'junta_cantonal', 'fiscalia', 'udai', 'dinapen',
                        'policia', 'mies', 'consejo_proteccion', 'otro')),
  institucion_detalle text check (char_length(institucion_detalle) <= 200),
  protocolo           text check (protocolo in (
                        'violencia', 'violencia_sexual', 'consumo', 'embarazo',
                        'riesgo_suicida', 'otro')),
  fecha_derivacion    date not null check (fecha_derivacion >= date '2020-01-01'),
  medio               text not null check (medio in ('oficio', 'correo', 'presencial', 'telefono', 'sistema')),
  numero_oficio       text check (char_length(numero_oficio) <= 100),
  motivo              text not null check (char_length(motivo) between 1 and 5000),
  estado              public.estado_derivacion not null default 'pendiente',
  fecha_respuesta     date,
  respuesta           text check (char_length(respuesta) <= 5000),
  registrado_por      uuid not null default auth.uid() references public.perfiles (id),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint derivaciones_otro_con_detalle check (institucion <> 'otro' or institucion_detalle is not null),
  constraint derivaciones_respuesta_completa check (
    estado = 'pendiente' or (respuesta is not null and fecha_respuesta is not null)
  ),
  constraint derivaciones_fecha_respuesta check (fecha_respuesta is null or fecha_respuesta >= fecha_derivacion)
);

comment on table public.derivaciones is 'Derivaciones externas del DECE. Información confidencial. No se eliminan.';

create index derivaciones_estudiante_idx on public.derivaciones (estudiante_id);
create index derivaciones_caso_idx       on public.derivaciones (caso_id);
create index derivaciones_estado_idx     on public.derivaciones (estado, fecha_derivacion desc);
create index derivaciones_registrado_idx on public.derivaciones (registrado_por);

-- Antes de guardar: campos inmutables, fechas válidas y caso coherente
create or replace function privado.preparar_derivacion()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.fecha_derivacion > current_date or (new.fecha_respuesta is not null and new.fecha_respuesta > current_date) then
    raise exception 'Las fechas no pueden ser futuras.' using errcode = '22023';
  end if;

  if tg_op = 'UPDATE' then
    new.estudiante_id := old.estudiante_id;
    new.caso_id := old.caso_id;
    new.registrado_por := old.registrado_por;
    new.created_at := old.created_at;
    new.updated_at := now();
  end if;

  -- Si vuelve a "pendiente", se borra la respuesta
  if new.estado = 'pendiente' then
    new.respuesta := null;
    new.fecha_respuesta := null;
  end if;
  return new;
end;
$$;

create trigger derivaciones_preparar
  before insert or update on public.derivaciones
  for each row execute function privado.preparar_derivacion();

-- ---------------------------------------------------------------------
-- Permisos y RLS
-- ---------------------------------------------------------------------
revoke all on public.derivaciones from anon;
revoke delete, truncate on public.derivaciones from authenticated;
grant select, insert, update on public.derivaciones to authenticated, service_role;

alter table public.derivaciones enable row level security;

create policy "Ver derivaciones: coordinadora, propias, de sus casos o estudiantes asignados"
  on public.derivaciones for select to authenticated
  using (
    (select privado.es_coordinadora())
    or (
      (select privado.rol_actual()) = 'profesional'
      and (
        registrado_por = (select auth.uid())
        or caso_id in (select c.id from public.casos c where c.profesional_id = (select auth.uid()))
        or estudiante_id in (select privado.estudiantes_asignados())
      )
    )
  );

-- Si se vincula a un caso: debe estar activo, ser visible y del mismo estudiante
create policy "Coordinadora y profesional registran derivaciones"
  on public.derivaciones for insert to authenticated
  with check (
    registrado_por = (select auth.uid())
    and (select privado.rol_actual()) in ('coordinadora', 'profesional')
    and (
      caso_id is null
      or exists (
        select 1 from public.casos c
        where c.id = caso_id and c.estado <> 'cerrado' and c.estudiante_id = derivaciones.estudiante_id
      )
    )
  );

-- Editar o registrar la respuesta: coordinadora, quien la registró o el responsable del caso
create policy "Actualizar derivaciones: coordinadora, autor o responsable del caso"
  on public.derivaciones for update to authenticated
  using (
    (select privado.es_coordinadora())
    or (
      (select privado.rol_actual()) = 'profesional'
      and (
        registrado_por = (select auth.uid())
        or caso_id in (select c.id from public.casos c where c.profesional_id = (select auth.uid()))
      )
    )
  )
  with check (
    (select privado.es_coordinadora())
    or (
      (select privado.rol_actual()) = 'profesional'
      and (
        registrado_por = (select auth.uid())
        or caso_id in (select c.id from public.casos c where c.profesional_id = (select auth.uid()))
      )
    )
  );
