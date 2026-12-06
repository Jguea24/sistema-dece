-- =====================================================================
-- SISTEMA DECE · MÓDULO 3: ATENCIONES
-- Registro de cada atención (individual, familiar o grupal). Una atención
-- puede incluir varios estudiantes; el historial de cada estudiante se arma
-- con las atenciones en las que participó.
-- Acceso:
--   · Coordinadora: ve todas; registra; edita solo las propias.
--   · Profesional DECE: registra; ve y edita solo las que registró.
--     (En el módulo de casos se sumarán las de sus casos asignados.)
--   · Docente: sin acceso.
-- Las atenciones no se eliminan: son un registro oficial.
-- =====================================================================

create type public.tipo_atencion as enum ('individual', 'familiar', 'grupal');

-- ---------------------------------------------------------------------
-- 1. Tabla: atenciones
-- ---------------------------------------------------------------------
create table public.atenciones (
  id              uuid primary key default gen_random_uuid(),
  fecha           date not null check (fecha >= date '2020-01-01'),
  tipo            public.tipo_atencion not null,
  motivo          text not null check (motivo in (
                    'academico', 'conducta', 'emocional', 'familiar', 'violencia',
                    'consumo', 'salud', 'orientacion', 'seguimiento', 'otro')),
  motivo_detalle  text check (char_length(motivo_detalle) <= 300),
  asistentes      text check (char_length(asistentes) <= 500),
  observaciones   text not null check (char_length(observaciones) between 1 and 5000),
  acuerdos        text check (char_length(acuerdos) <= 3000),
  registrado_por  uuid not null default auth.uid() references public.perfiles (id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

comment on table public.atenciones is 'Atenciones del DECE. Información confidencial. No se eliminan.';

create index atenciones_fecha_idx on public.atenciones (fecha desc);
create index atenciones_registrado_por_idx on public.atenciones (registrado_por);

-- Quién registró y cuándo se creó no cambian nunca
create or replace function privado.proteger_atencion()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.registrado_por := old.registrado_por;
  new.created_at := old.created_at;
  new.updated_at := now();
  return new;
end;
$$;

create trigger atenciones_proteger
  before update on public.atenciones
  for each row execute function privado.proteger_atencion();

-- ---------------------------------------------------------------------
-- 2. Tabla: atenciones_estudiantes (participantes)
-- ---------------------------------------------------------------------
create table public.atenciones_estudiantes (
  atencion_id    uuid not null references public.atenciones (id) on delete cascade,
  estudiante_id  uuid not null references public.estudiantes (id),
  primary key (atencion_id, estudiante_id)
);

-- Para armar el historial de un estudiante rápidamente
create index atenciones_estudiantes_estudiante_idx on public.atenciones_estudiantes (estudiante_id);

-- ---------------------------------------------------------------------
-- 3. Permisos y Row Level Security
-- ---------------------------------------------------------------------
revoke all on public.atenciones, public.atenciones_estudiantes from anon;
revoke delete, truncate on public.atenciones from authenticated;
grant select, insert, update on public.atenciones to authenticated, service_role;
grant select, insert, delete on public.atenciones_estudiantes to authenticated, service_role;

alter table public.atenciones             enable row level security;
alter table public.atenciones_estudiantes enable row level security;

-- atenciones
create policy "Ver atenciones propias o todas si es coordinadora"
  on public.atenciones for select to authenticated
  using (
    (select privado.es_coordinadora())
    or (registrado_por = (select auth.uid()) and (select privado.rol_actual()) = 'profesional')
  );

create policy "Coordinadora y profesional registran atenciones"
  on public.atenciones for insert to authenticated
  with check (
    registrado_por = (select auth.uid())
    and (select privado.rol_actual()) in ('coordinadora', 'profesional')
  );

create policy "Cada uno edita sus propias atenciones"
  on public.atenciones for update to authenticated
  using (registrado_por = (select auth.uid()) and (select privado.rol_actual()) in ('coordinadora', 'profesional'))
  with check (registrado_por = (select auth.uid()) and (select privado.rol_actual()) in ('coordinadora', 'profesional'));

-- participantes: visibles si la atención es visible; modificables por su autor
create policy "Ver participantes de atenciones visibles"
  on public.atenciones_estudiantes for select to authenticated
  using (exists (select 1 from public.atenciones a where a.id = atencion_id));

create policy "El autor agrega participantes"
  on public.atenciones_estudiantes for insert to authenticated
  with check (exists (
    select 1 from public.atenciones a
    where a.id = atencion_id and a.registrado_por = (select auth.uid())
  ));

create policy "El autor quita participantes"
  on public.atenciones_estudiantes for delete to authenticated
  using (exists (
    select 1 from public.atenciones a
    where a.id = atencion_id and a.registrado_por = (select auth.uid())
  ));

-- ---------------------------------------------------------------------
-- 4. Guardado atómico (atención + participantes)
--    SECURITY INVOKER: RLS se aplica con los permisos de quien llama.
-- ---------------------------------------------------------------------
create or replace function public.guardar_atencion(
  p_id           uuid,
  p_atencion     jsonb,
  p_estudiantes  uuid[]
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
begin
  if (select privado.rol_actual()) is distinct from 'coordinadora'
     and (select privado.rol_actual()) is distinct from 'profesional' then
    raise exception 'No tiene permiso para registrar atenciones.' using errcode = '42501';
  end if;

  if v_fecha > current_date then
    raise exception 'La fecha no puede ser futura.' using errcode = '22023';
  end if;

  -- Participantes según el tipo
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

  if p_id is null then
    insert into public.atenciones (fecha, tipo, motivo, motivo_detalle, asistentes, observaciones, acuerdos)
    values (
      v_fecha, v_tipo,
      p_atencion ->> 'motivo',
      nullif(p_atencion ->> 'motivo_detalle', ''),
      nullif(p_atencion ->> 'asistentes', ''),
      p_atencion ->> 'observaciones',
      nullif(p_atencion ->> 'acuerdos', '')
    )
    returning id into v_id;
  else
    -- RLS solo permite actualizar las atenciones propias
    update public.atenciones set
      fecha          = v_fecha,
      tipo           = v_tipo,
      motivo         = p_atencion ->> 'motivo',
      motivo_detalle = nullif(p_atencion ->> 'motivo_detalle', ''),
      asistentes     = nullif(p_atencion ->> 'asistentes', ''),
      observaciones  = p_atencion ->> 'observaciones',
      acuerdos       = nullif(p_atencion ->> 'acuerdos', '')
    where id = p_id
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

revoke execute on function public.guardar_atencion(uuid, jsonb, uuid[]) from public, anon;
grant  execute on function public.guardar_atencion(uuid, jsonb, uuid[]) to authenticated;
