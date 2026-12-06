-- =====================================================================
-- SISTEMA DECE · MÓDULO 2: ESTUDIANTES
-- Ficha del estudiante en 3 tablas, separando los datos sensibles:
--   · estudiantes                    → datos básicos (nombre, documento, curso…)
--   · estudiantes_contactos          → representante legal y contactos
--   · estudiantes_datos_relevantes   → discapacidad, enfermedades, con quién vive
-- Acceso:
--   · Coordinadora: ve y edita todo.
--   · Profesional DECE: solo ve los datos básicos. Los datos sensibles se le
--     abrirán por caso asignado en el módulo de casos.
--   · Docente: sin acceso por ahora (se definirá en el módulo de alertas).
-- Los estudiantes no se eliminan: se marcan como inactivos (retirados).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Extensiones para búsqueda sin tildes y rápida
-- ---------------------------------------------------------------------
create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm  with schema extensions;

-- ---------------------------------------------------------------------
-- 2. Tipos
-- ---------------------------------------------------------------------
create type public.tipo_documento as enum ('cedula', 'pasaporte', 'otro');

-- Niveles del sistema educativo ecuatoriano, en orden
create type public.curso_estudiante as enum (
  'inicial_1', 'inicial_2',
  'egb_1', 'egb_2', 'egb_3', 'egb_4', 'egb_5', 'egb_6', 'egb_7', 'egb_8', 'egb_9', 'egb_10',
  'bgu_1', 'bgu_2', 'bgu_3'
);

create type public.jornada_estudiante as enum ('matutina', 'vespertina', 'nocturna');

-- ---------------------------------------------------------------------
-- 3. Funciones de trigger compartidas (esquema privado, no expuesto)
-- ---------------------------------------------------------------------
-- Mantiene updated_at y protege id/created_at
create or replace function privado.marcar_actualizado()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' then
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;

-- Texto normalizado (minúsculas, sin tildes) para buscar por nombre o documento
create or replace function privado.estudiante_texto_busqueda()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.busqueda := lower(extensions.unaccent(
    new.nombres || ' ' || new.apellidos || ' ' || new.apellidos || ' ' || new.nombres || ' ' || new.numero_documento
  ));
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Tabla: estudiantes (datos básicos)
-- ---------------------------------------------------------------------
create table public.estudiantes (
  id                uuid primary key default gen_random_uuid(),
  tipo_documento    public.tipo_documento not null default 'cedula',
  numero_documento  text not null unique check (numero_documento ~ '^[A-Z0-9-]{4,20}$'),
  nombres           text not null check (char_length(nombres) between 2 and 100),
  apellidos         text not null check (char_length(apellidos) between 2 and 100),
  fecha_nacimiento  date check (fecha_nacimiento >= date '1990-01-01'),
  curso             public.curso_estudiante not null,
  paralelo          text not null check (paralelo ~ '^[A-Z]$'),
  jornada           public.jornada_estudiante not null,
  activo            boolean not null default true,
  busqueda          text not null default '',
  created_by        uuid default auth.uid() references auth.users (id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  -- Si es cédula, debe pasar el algoritmo oficial
  constraint estudiantes_cedula_valida check (tipo_documento <> 'cedula' or public.cedula_valida(numero_documento))
);

comment on table public.estudiantes is 'Datos básicos del estudiante. No se eliminan: se desactivan.';

create index estudiantes_curso_idx on public.estudiantes (curso, paralelo, jornada);
create index estudiantes_busqueda_idx on public.estudiantes using gin (busqueda extensions.gin_trgm_ops);

create trigger estudiantes_actualizado
  before update on public.estudiantes
  for each row execute function privado.marcar_actualizado();

create trigger estudiantes_busqueda
  before insert or update of nombres, apellidos, numero_documento on public.estudiantes
  for each row execute function privado.estudiante_texto_busqueda();

-- ---------------------------------------------------------------------
-- 5. Tabla: estudiantes_contactos (representante legal y contactos)
-- ---------------------------------------------------------------------
create table public.estudiantes_contactos (
  id                      uuid primary key default gen_random_uuid(),
  estudiante_id           uuid not null references public.estudiantes (id) on delete cascade,
  nombres_completos       text not null check (char_length(nombres_completos) between 3 and 150),
  parentesco              text not null check (parentesco in ('madre', 'padre', 'abuelo', 'tio', 'hermano', 'tutor_legal', 'otro')),
  numero_documento        text check (numero_documento ~ '^[A-Z0-9-]{4,20}$'),
  telefono                text not null check (telefono ~ '^\+?[0-9]{7,15}$'),
  telefono_alterno        text check (telefono_alterno ~ '^\+?[0-9]{7,15}$'),
  correo                  text check (correo ~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' and char_length(correo) <= 254),
  direccion               text check (char_length(direccion) <= 300),
  es_representante_legal  boolean not null default false,
  created_at              timestamptz not null default now()
);

create index estudiantes_contactos_estudiante_idx on public.estudiantes_contactos (estudiante_id);
-- Un solo representante legal por estudiante
create unique index estudiantes_un_representante on public.estudiantes_contactos (estudiante_id) where es_representante_legal;

-- ---------------------------------------------------------------------
-- 6. Tabla: estudiantes_datos_relevantes (información sensible, 1 a 1)
-- ---------------------------------------------------------------------
create table public.estudiantes_datos_relevantes (
  estudiante_id            uuid primary key references public.estudiantes (id) on delete cascade,
  tiene_discapacidad       boolean not null default false,
  tipo_discapacidad        text check (tipo_discapacidad in ('fisica', 'intelectual', 'auditiva', 'visual', 'psicosocial', 'multiple', 'otra')),
  porcentaje_discapacidad  smallint check (porcentaje_discapacidad between 1 and 100),
  enfermedades             text check (char_length(enfermedades) <= 1000),
  medicacion               text check (char_length(medicacion) <= 1000),
  vive_con                 text check (vive_con in ('ambos_padres', 'madre', 'padre', 'abuelos', 'otros_familiares', 'tutor_legal', 'otro')),
  vive_con_detalle         text check (char_length(vive_con_detalle) <= 300),
  observaciones            text check (char_length(observaciones) <= 2000),
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  -- Sin discapacidad no puede haber tipo ni porcentaje
  constraint datos_relevantes_discapacidad_coherente
    check (tiene_discapacidad or (tipo_discapacidad is null and porcentaje_discapacidad is null))
);

comment on table public.estudiantes_datos_relevantes is 'Información sensible del estudiante (salud, discapacidad, convivencia).';

create trigger datos_relevantes_actualizado
  before update on public.estudiantes_datos_relevantes
  for each row execute function privado.marcar_actualizado();

-- ---------------------------------------------------------------------
-- 7. Permisos de tabla (explícitos) y Row Level Security
-- ---------------------------------------------------------------------
revoke all on public.estudiantes, public.estudiantes_contactos, public.estudiantes_datos_relevantes from anon;
revoke delete, truncate on public.estudiantes, public.estudiantes_datos_relevantes from authenticated;
grant select, insert, update on public.estudiantes, public.estudiantes_datos_relevantes to authenticated, service_role;
grant select, insert, update, delete on public.estudiantes_contactos to authenticated, service_role;

alter table public.estudiantes                  enable row level security;
alter table public.estudiantes_contactos        enable row level security;
alter table public.estudiantes_datos_relevantes enable row level security;

-- estudiantes: coordinadora y profesional leen; solo la coordinadora escribe
create policy "Coordinadora y profesional ven estudiantes"
  on public.estudiantes for select to authenticated
  using ((select privado.rol_actual()) in ('coordinadora', 'profesional'));

create policy "Coordinadora crea estudiantes"
  on public.estudiantes for insert to authenticated
  with check ((select privado.es_coordinadora()));

create policy "Coordinadora edita estudiantes"
  on public.estudiantes for update to authenticated
  using ((select privado.es_coordinadora()))
  with check ((select privado.es_coordinadora()));

-- contactos: solo coordinadora (el profesional se agregará por caso asignado)
create policy "Coordinadora ve contactos"
  on public.estudiantes_contactos for select to authenticated
  using ((select privado.es_coordinadora()));

create policy "Coordinadora crea contactos"
  on public.estudiantes_contactos for insert to authenticated
  with check ((select privado.es_coordinadora()));

create policy "Coordinadora edita contactos"
  on public.estudiantes_contactos for update to authenticated
  using ((select privado.es_coordinadora()))
  with check ((select privado.es_coordinadora()));

create policy "Coordinadora elimina contactos"
  on public.estudiantes_contactos for delete to authenticated
  using ((select privado.es_coordinadora()));

-- datos relevantes: solo coordinadora (el profesional se agregará por caso asignado)
create policy "Coordinadora ve datos relevantes"
  on public.estudiantes_datos_relevantes for select to authenticated
  using ((select privado.es_coordinadora()));

create policy "Coordinadora crea datos relevantes"
  on public.estudiantes_datos_relevantes for insert to authenticated
  with check ((select privado.es_coordinadora()));

create policy "Coordinadora edita datos relevantes"
  on public.estudiantes_datos_relevantes for update to authenticated
  using ((select privado.es_coordinadora()))
  with check ((select privado.es_coordinadora()));

-- ---------------------------------------------------------------------
-- 8. Guardado atómico de la ficha completa
--    SECURITY INVOKER: se ejecuta con los permisos de quien llama, así que
--    RLS aplica igual. O se guarda todo, o no se guarda nada.
-- ---------------------------------------------------------------------
create or replace function public.guardar_estudiante(
  p_id          uuid,
  p_estudiante  jsonb,
  p_relevantes  jsonb,
  p_contactos   jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
  v_representantes int;
begin
  if not (select privado.es_coordinadora()) then
    raise exception 'No tiene permiso para guardar estudiantes.' using errcode = '42501';
  end if;

  if jsonb_typeof(p_contactos) is distinct from 'array' or jsonb_array_length(p_contactos) not between 1 and 5 then
    raise exception 'Debe registrar entre 1 y 5 contactos.' using errcode = '22023';
  end if;

  select count(*) into v_representantes
  from jsonb_array_elements(p_contactos) c
  where coalesce((c ->> 'es_representante_legal')::boolean, false);

  if v_representantes <> 1 then
    raise exception 'Debe haber exactamente un representante legal.' using errcode = '22023';
  end if;

  -- Datos básicos
  if p_id is null then
    insert into public.estudiantes (tipo_documento, numero_documento, nombres, apellidos, fecha_nacimiento, curso, paralelo, jornada)
    values (
      (p_estudiante ->> 'tipo_documento')::public.tipo_documento,
      p_estudiante ->> 'numero_documento',
      p_estudiante ->> 'nombres',
      p_estudiante ->> 'apellidos',
      nullif(p_estudiante ->> 'fecha_nacimiento', '')::date,
      (p_estudiante ->> 'curso')::public.curso_estudiante,
      p_estudiante ->> 'paralelo',
      (p_estudiante ->> 'jornada')::public.jornada_estudiante
    )
    returning id into v_id;
  else
    update public.estudiantes set
      tipo_documento   = (p_estudiante ->> 'tipo_documento')::public.tipo_documento,
      numero_documento = p_estudiante ->> 'numero_documento',
      nombres          = p_estudiante ->> 'nombres',
      apellidos        = p_estudiante ->> 'apellidos',
      fecha_nacimiento = nullif(p_estudiante ->> 'fecha_nacimiento', '')::date,
      curso            = (p_estudiante ->> 'curso')::public.curso_estudiante,
      paralelo         = p_estudiante ->> 'paralelo',
      jornada          = (p_estudiante ->> 'jornada')::public.jornada_estudiante
    where id = p_id
    returning id into v_id;

    if v_id is null then
      raise exception 'El estudiante no existe.' using errcode = 'P0002';
    end if;
  end if;

  -- Datos relevantes (crear o actualizar)
  insert into public.estudiantes_datos_relevantes (
    estudiante_id, tiene_discapacidad, tipo_discapacidad, porcentaje_discapacidad,
    enfermedades, medicacion, vive_con, vive_con_detalle, observaciones
  )
  values (
    v_id,
    coalesce((p_relevantes ->> 'tiene_discapacidad')::boolean, false),
    nullif(p_relevantes ->> 'tipo_discapacidad', ''),
    nullif(p_relevantes ->> 'porcentaje_discapacidad', '')::smallint,
    nullif(p_relevantes ->> 'enfermedades', ''),
    nullif(p_relevantes ->> 'medicacion', ''),
    nullif(p_relevantes ->> 'vive_con', ''),
    nullif(p_relevantes ->> 'vive_con_detalle', ''),
    nullif(p_relevantes ->> 'observaciones', '')
  )
  on conflict (estudiante_id) do update set
    tiene_discapacidad      = excluded.tiene_discapacidad,
    tipo_discapacidad       = excluded.tipo_discapacidad,
    porcentaje_discapacidad = excluded.porcentaje_discapacidad,
    enfermedades            = excluded.enfermedades,
    medicacion              = excluded.medicacion,
    vive_con                = excluded.vive_con,
    vive_con_detalle        = excluded.vive_con_detalle,
    observaciones           = excluded.observaciones;

  -- Contactos: se reemplaza la lista completa
  delete from public.estudiantes_contactos where estudiante_id = v_id;

  insert into public.estudiantes_contactos (
    estudiante_id, nombres_completos, parentesco, numero_documento,
    telefono, telefono_alterno, correo, direccion, es_representante_legal
  )
  select
    v_id,
    c ->> 'nombres_completos',
    c ->> 'parentesco',
    nullif(c ->> 'numero_documento', ''),
    c ->> 'telefono',
    nullif(c ->> 'telefono_alterno', ''),
    nullif(c ->> 'correo', ''),
    nullif(c ->> 'direccion', ''),
    coalesce((c ->> 'es_representante_legal')::boolean, false)
  from jsonb_array_elements(p_contactos) c;

  return v_id;
end;
$$;

revoke execute on function public.guardar_estudiante(uuid, jsonb, jsonb, jsonb) from public, anon;
grant  execute on function public.guardar_estudiante(uuid, jsonb, jsonb, jsonb) to authenticated;
