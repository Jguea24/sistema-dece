-- =====================================================================
-- SISTEMA DECE · MÓDULO 4: CASOS Y SEGUIMIENTO
--   · casos           → situación que requiere acompañamiento continuo
--   · casos_acciones  → línea de tiempo (manuales + automáticas)
--   · atenciones.caso_id → atenciones vinculadas al caso
-- Acceso:
--   · Coordinadora: todo. Asigna y reasigna.
--   · Profesional: solo sus casos asignados. Mientras el caso esté activo,
--     ve también los contactos, datos relevantes y TODAS las atenciones del
--     estudiante (aunque las haya registrado otra persona).
--   · Docente: sin acceso.
-- Casos y acciones no se eliminan.
-- =====================================================================

create type public.estado_caso    as enum ('abierto', 'en_seguimiento', 'cerrado');
create type public.prioridad_caso as enum ('alta', 'media', 'baja');

create sequence public.casos_numero_seq;

-- ---------------------------------------------------------------------
-- 1. Tabla: casos
-- ---------------------------------------------------------------------
create table public.casos (
  id                uuid primary key default gen_random_uuid(),
  codigo            text not null unique default '',
  estudiante_id     uuid not null references public.estudiantes (id),
  categoria         text not null check (categoria in (
                      'violencia', 'consumo', 'embarazo', 'rendimiento', 'conducta', 'emocional', 'otro')),
  prioridad         public.prioridad_caso not null default 'media',
  descripcion       text not null check (char_length(descripcion) between 1 and 5000),
  estado            public.estado_caso not null default 'abierto',
  profesional_id    uuid not null references public.perfiles (id),
  fecha_apertura    date not null default current_date check (fecha_apertura >= date '2020-01-01'),
  fecha_cierre      date,
  motivo_cierre     text check (char_length(motivo_cierre) <= 2000),
  abierto_por       uuid not null default auth.uid() references public.perfiles (id),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint casos_cierre_con_motivo check (estado <> 'cerrado' or (motivo_cierre is not null and fecha_cierre is not null))
);

comment on table public.casos is 'Casos del DECE. Información confidencial. No se eliminan.';

create index casos_estudiante_idx  on public.casos (estudiante_id);
create index casos_profesional_idx on public.casos (profesional_id, estado);
create index casos_estado_idx      on public.casos (estado, prioridad);
-- Un solo caso activo por estudiante y categoría
create unique index casos_un_activo_por_categoria on public.casos (estudiante_id, categoria) where estado <> 'cerrado';

-- ---------------------------------------------------------------------
-- 2. Tabla: casos_acciones (línea de tiempo; inmutable)
-- ---------------------------------------------------------------------
create table public.casos_acciones (
  id              uuid primary key default gen_random_uuid(),
  caso_id         uuid not null references public.casos (id) on delete cascade,
  fecha           date not null default current_date check (fecha >= date '2020-01-01'),
  tipo            text not null check (tipo in (
                    -- registradas por el equipo
                    'seguimiento', 'llamada', 'visita', 'reunion', 'derivacion', 'nota',
                    -- automáticas
                    'apertura', 'cambio_estado', 'reasignacion')),
  descripcion     text not null check (char_length(descripcion) between 1 and 5000),
  derivado_a      text check (char_length(derivado_a) <= 200),
  registrado_por  uuid default auth.uid() references public.perfiles (id),
  created_at      timestamptz not null default now(),
  constraint acciones_derivacion_con_destino check (tipo <> 'derivacion' or derivado_a is not null)
);

create index casos_acciones_caso_idx on public.casos_acciones (caso_id, fecha desc, created_at desc);

-- ---------------------------------------------------------------------
-- 3. Atenciones vinculadas a un caso
-- ---------------------------------------------------------------------
alter table public.atenciones add column caso_id uuid references public.casos (id);
create index atenciones_caso_idx on public.atenciones (caso_id);

-- ---------------------------------------------------------------------
-- 4. Funciones auxiliares SECURITY DEFINER (evitan recursión en RLS)
-- ---------------------------------------------------------------------
-- Estudiantes con un caso ACTIVO asignado al profesional actual
create or replace function privado.estudiantes_asignados()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select c.estudiante_id
  from public.casos c
  where c.profesional_id = (select auth.uid())
    and c.estado <> 'cerrado'
    and (select privado.rol_actual()) = 'profesional';
$$;

-- Atenciones en las que participó alguno de esos estudiantes
create or replace function privado.atenciones_de_asignados()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select distinct ae.atencion_id
  from public.atenciones_estudiantes ae
  where ae.estudiante_id in (select privado.estudiantes_asignados());
$$;

revoke execute on function privado.estudiantes_asignados(), privado.atenciones_de_asignados() from public, anon;
grant  execute on function privado.estudiantes_asignados(), privado.atenciones_de_asignados() to authenticated;

-- ---------------------------------------------------------------------
-- 5. Triggers de casos
-- ---------------------------------------------------------------------
-- Antes de guardar: código, responsable válido, campos inmutables, fechas de cierre
create or replace function privado.preparar_caso()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- El responsable debe ser coordinadora o profesional activo
  if not exists (
    select 1 from public.perfiles p
    where p.id = new.profesional_id and p.activo and p.rol in ('coordinadora', 'profesional')
  ) then
    raise exception 'El responsable debe ser un profesional o la coordinadora, con cuenta activa.' using errcode = '22023';
  end if;

  if tg_op = 'INSERT' then
    new.codigo := format('C-%s-%s', extract(year from new.fecha_apertura)::int, lpad(nextval('public.casos_numero_seq')::text, 4, '0'));
    new.estado := 'abierto';
    new.fecha_cierre := null;
    new.motivo_cierre := null;
  else
    -- Inmutables
    new.codigo := old.codigo;
    new.estudiante_id := old.estudiante_id;
    new.abierto_por := old.abierto_por;
    new.fecha_apertura := old.fecha_apertura;
    new.created_at := old.created_at;
    new.updated_at := now();

    -- Cerrar: fecha de cierre automática. Reabrir: se limpia el cierre.
    if new.estado = 'cerrado' and old.estado <> 'cerrado' then
      new.fecha_cierre := current_date;
    elsif new.estado <> 'cerrado' then
      new.fecha_cierre := null;
      new.motivo_cierre := null;
    end if;
  end if;
  return new;
end;
$$;

create trigger casos_preparar
  before insert or update on public.casos
  for each row execute function privado.preparar_caso();

-- Después de guardar: eventos automáticos en la línea de tiempo
create or replace function privado.registrar_eventos_caso()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nombre text;
  v_estados jsonb := '{"abierto":"Abierto","en_seguimiento":"En seguimiento","cerrado":"Cerrado"}';
begin
  if tg_op = 'INSERT' then
    insert into public.casos_acciones (caso_id, fecha, tipo, descripcion)
    values (new.id, new.fecha_apertura, 'apertura', 'Caso abierto: ' || new.descripcion);
    return new;
  end if;

  if new.estado is distinct from old.estado then
    insert into public.casos_acciones (caso_id, tipo, descripcion)
    values (
      new.id, 'cambio_estado',
      format('Estado: %s → %s', v_estados ->> old.estado::text, v_estados ->> new.estado::text)
        || case when new.estado = 'cerrado' then E'\nMotivo de cierre: ' || new.motivo_cierre else '' end
    );
  end if;

  if new.profesional_id is distinct from old.profesional_id then
    select p.nombres || ' ' || p.apellidos into v_nombre from public.perfiles p where p.id = new.profesional_id;
    insert into public.casos_acciones (caso_id, tipo, descripcion)
    values (new.id, 'reasignacion', 'Caso reasignado a ' || v_nombre);
  end if;
  return new;
end;
$$;

create trigger casos_eventos
  after insert or update on public.casos
  for each row execute function privado.registrar_eventos_caso();

-- ---------------------------------------------------------------------
-- 6. Permisos y RLS de casos y acciones
-- ---------------------------------------------------------------------
revoke all on public.casos, public.casos_acciones from anon;
revoke delete, truncate on public.casos, public.casos_acciones from authenticated;
revoke update on public.casos_acciones from authenticated;
grant select, insert, update on public.casos to authenticated, service_role;
grant select, insert on public.casos_acciones to authenticated, service_role;

alter table public.casos          enable row level security;
alter table public.casos_acciones enable row level security;

create policy "Ver casos: coordinadora todos, profesional los asignados"
  on public.casos for select to authenticated
  using (
    (select privado.es_coordinadora())
    or (profesional_id = (select auth.uid()) and (select privado.rol_actual()) = 'profesional')
  );

create policy "Abrir casos: coordinadora, o profesional asignándose a sí mismo"
  on public.casos for insert to authenticated
  with check (
    abierto_por = (select auth.uid())
    and (
      (select privado.es_coordinadora())
      or (profesional_id = (select auth.uid()) and (select privado.rol_actual()) = 'profesional')
    )
  );

-- El profesional no puede reasignar (el WITH CHECK exige que siga siendo suyo)
create policy "Actualizar casos: coordinadora o profesional responsable"
  on public.casos for update to authenticated
  using (
    (select privado.es_coordinadora())
    or (profesional_id = (select auth.uid()) and (select privado.rol_actual()) = 'profesional')
  )
  with check (
    (select privado.es_coordinadora())
    or (profesional_id = (select auth.uid()) and (select privado.rol_actual()) = 'profesional')
  );

create policy "Ver acciones de casos visibles"
  on public.casos_acciones for select to authenticated
  using (exists (select 1 from public.casos c where c.id = caso_id));

-- Solo acciones manuales, en casos visibles y no cerrados, a nombre propio
create policy "Registrar acciones en casos activos"
  on public.casos_acciones for insert to authenticated
  with check (
    registrado_por = (select auth.uid())
    and tipo in ('seguimiento', 'llamada', 'visita', 'reunion', 'derivacion', 'nota')
    and exists (select 1 from public.casos c where c.id = caso_id and c.estado <> 'cerrado')
  );

-- ---------------------------------------------------------------------
-- 7. Ampliar accesos del profesional por caso asignado (módulos 2 y 3)
-- ---------------------------------------------------------------------
alter policy "Coordinadora ve contactos" on public.estudiantes_contactos
  using ((select privado.es_coordinadora()) or estudiante_id in (select privado.estudiantes_asignados()));
alter policy "Coordinadora ve contactos" on public.estudiantes_contactos
  rename to "Ver contactos: coordinadora o profesional con caso activo";

alter policy "Coordinadora ve datos relevantes" on public.estudiantes_datos_relevantes
  using ((select privado.es_coordinadora()) or estudiante_id in (select privado.estudiantes_asignados()));
alter policy "Coordinadora ve datos relevantes" on public.estudiantes_datos_relevantes
  rename to "Ver datos relevantes: coordinadora o profesional con caso activo";

alter policy "Ver atenciones propias o todas si es coordinadora" on public.atenciones
  using (
    (select privado.es_coordinadora())
    or (registrado_por = (select auth.uid()) and (select privado.rol_actual()) = 'profesional')
    or id in (select privado.atenciones_de_asignados())
  );
alter policy "Ver atenciones propias o todas si es coordinadora" on public.atenciones
  rename to "Ver atenciones: coordinadora, propias o de estudiantes con caso asignado";

-- El personal DECE ve los nombres de sus colegas (responsables en casos y atenciones)
create policy "Personal DECE ve a sus colegas"
  on public.perfiles for select to authenticated
  using (
    rol in ('coordinadora', 'profesional')
    and (select privado.rol_actual()) in ('coordinadora', 'profesional')
  );

-- ---------------------------------------------------------------------
-- 8. guardar_atencion con caso opcional (reemplaza la versión anterior)
-- ---------------------------------------------------------------------
drop function public.guardar_atencion(uuid, jsonb, uuid[]);

create or replace function public.guardar_atencion(
  p_id           uuid,
  p_atencion     jsonb,
  p_estudiantes  uuid[],
  p_caso_id      uuid default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
  v_tipo public.tipo_atencion := (p_atencion ->> 'tipo')::public.tipo_atencion;
  v_fecha date := (p_atencion ->> 'fecha')::date;
  v_total int := coalesce(cardinality(p_estudiantes), 0);
  v_estudiante_caso uuid;
begin
  if (select privado.rol_actual()) is distinct from 'coordinadora'
     and (select privado.rol_actual()) is distinct from 'profesional' then
    raise exception 'No tiene permiso para registrar atenciones.' using errcode = '42501';
  end if;

  if v_fecha > current_date then
    raise exception 'La fecha no puede ser futura.' using errcode = '22023';
  end if;

  if v_total <> (select count(distinct x) from unnest(p_estudiantes) x) then
    raise exception 'Hay estudiantes repetidos.' using errcode = '22023';
  end if;
  if v_tipo = 'individual' and v_total <> 1 then
    raise exception 'Una atención individual debe tener un solo estudiante.' using errcode = '22023';
  elsif v_tipo = 'familiar' and v_total not between 1 and 5 then
    raise exception 'Una atención familiar debe tener entre 1 y 5 estudiantes.' using errcode = '22023';
  elsif v_tipo = 'grupal' and v_total not between 2 and 60 then
    raise exception 'Una atención grupal debe tener entre 2 y 60 estudiantes.' using errcode = '22023';
  end if;

  -- Vincular a un caso: visible para quien registra (RLS), activo, y su
  -- estudiante debe participar. Si la atención ya estaba vinculada a ese
  -- caso (edición), se conserva el vínculo sin volver a validarlo.
  if p_caso_id is not null
     and not exists (select 1 from public.atenciones a where a.id = p_id and a.caso_id = p_caso_id) then
    select c.estudiante_id into v_estudiante_caso
    from public.casos c
    where c.id = p_caso_id and c.estado <> 'cerrado';
    if v_estudiante_caso is null then
      raise exception 'El caso no existe, está cerrado o no tiene acceso.' using errcode = '42501';
    end if;
    if not (v_estudiante_caso = any (p_estudiantes)) then
      raise exception 'El estudiante del caso debe participar en la atención.' using errcode = '22023';
    end if;
  end if;

  if p_id is null then
    insert into public.atenciones (fecha, tipo, motivo, motivo_detalle, asistentes, observaciones, acuerdos, caso_id)
    values (
      v_fecha, v_tipo,
      p_atencion ->> 'motivo',
      nullif(p_atencion ->> 'motivo_detalle', ''),
      nullif(p_atencion ->> 'asistentes', ''),
      p_atencion ->> 'observaciones',
      nullif(p_atencion ->> 'acuerdos', ''),
      p_caso_id
    )
    returning id into v_id;
  else
    update public.atenciones set
      fecha          = v_fecha,
      tipo           = v_tipo,
      motivo         = p_atencion ->> 'motivo',
      motivo_detalle = nullif(p_atencion ->> 'motivo_detalle', ''),
      asistentes     = nullif(p_atencion ->> 'asistentes', ''),
      observaciones  = p_atencion ->> 'observaciones',
      acuerdos       = nullif(p_atencion ->> 'acuerdos', ''),
      caso_id        = p_caso_id
    where id = p_id and registrado_por = (select auth.uid())
    returning id into v_id;

    if v_id is null then
      raise exception 'La atención no existe o no puede editarla.' using errcode = '42501';
    end if;

    delete from public.atenciones_estudiantes where atencion_id = v_id;
  end if;

  insert into public.atenciones_estudiantes (atencion_id, estudiante_id)
  select v_id, x from unnest(p_estudiantes) x;

  return v_id;
end;
$$;

revoke execute on function public.guardar_atencion(uuid, jsonb, uuid[], uuid) from public, anon;
grant  execute on function public.guardar_atencion(uuid, jsonb, uuid[], uuid) to authenticated;
