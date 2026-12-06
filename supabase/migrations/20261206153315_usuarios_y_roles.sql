-- =====================================================================
-- SISTEMA DECE · MÓDULO 1: USUARIOS Y ROLES
-- Migración inicial (ya aplicada a mano en el SQL Editor el 2026-12-06).
-- No editar: para cambios, crear una migración nueva.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Tipo enumerado de roles
-- ---------------------------------------------------------------------
create type public.rol_usuario as enum ('coordinadora', 'profesional', 'docente');

-- ---------------------------------------------------------------------
-- 2. Validación de cédula ecuatoriana (algoritmo módulo 10 del Registro Civil)
--    Se usa como restricción CHECK para que la base de datos nunca acepte
--    una cédula inválida, aunque alguien evite la validación de la aplicación.
-- ---------------------------------------------------------------------
create or replace function public.cedula_valida(p_cedula text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_provincia int;
  v_suma int := 0;
  v_producto int;
  v_verificador int;
begin
  if p_cedula is null or p_cedula !~ '^[0-9]{10}$' then
    return false;
  end if;

  v_provincia := substring(p_cedula from 1 for 2)::int;
  if not ((v_provincia between 1 and 24) or v_provincia = 30) then
    return false;
  end if;

  if substring(p_cedula from 3 for 1)::int >= 6 then
    return false;
  end if;

  for i in 1..9 loop
    v_producto := substring(p_cedula from i for 1)::int * (case when i % 2 = 1 then 2 else 1 end);
    if v_producto > 9 then
      v_producto := v_producto - 9;
    end if;
    v_suma := v_suma + v_producto;
  end loop;

  v_verificador := (10 - (v_suma % 10)) % 10;
  return v_verificador = substring(p_cedula from 10 for 1)::int;
end;
$$;

-- ---------------------------------------------------------------------
-- 3. Tabla de perfiles
-- ---------------------------------------------------------------------
create table public.perfiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  nombres     text not null check (char_length(nombres) between 2 and 100),
  apellidos   text not null check (char_length(apellidos) between 2 and 100),
  cedula      varchar(10) not null unique check (public.cedula_valida(cedula)),
  rol         public.rol_usuario not null default 'docente',
  activo      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.perfiles is 'Datos de los usuarios del sistema DECE. No se eliminan: se desactivan.';

create index perfiles_rol_idx on public.perfiles (rol);

-- ---------------------------------------------------------------------
-- 4. Funciones auxiliares SECURITY DEFINER para las políticas RLS.
--    Al ejecutarse con los permisos del dueño, leen "perfiles" sin pasar
--    por RLS y así evitan la recursión infinita en las políticas.
--    Un usuario DESACTIVADO no tiene rol (devuelve null) → pierde permisos.
-- ---------------------------------------------------------------------
create or replace function public.rol_actual()
returns public.rol_usuario
language sql
stable
security definer
set search_path = ''
as $$
  select p.rol
  from public.perfiles p
  where p.id = (select auth.uid())
    and p.activo = true;
$$;

create or replace function public.es_coordinadora()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.rol_actual() = 'coordinadora', false);
$$;

revoke execute on function public.rol_actual()      from public, anon;
revoke execute on function public.es_coordinadora() from public, anon;
grant  execute on function public.rol_actual()      to authenticated;
grant  execute on function public.es_coordinadora() to authenticated;

-- ---------------------------------------------------------------------
-- 5. Trigger de protección en UPDATE:
--    · Nadie puede cambiar su propio rol.
--    · Nadie puede desactivar su propia cuenta (evita que la coordinadora se bloquee).
--    · id y created_at son inmutables; updated_at se actualiza solo.
--    (auth.uid() es null cuando actúa el rol de servicio / SQL Editor.)
-- ---------------------------------------------------------------------
create or replace function public.proteger_perfil()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and old.id = (select auth.uid()) then
    if new.rol is distinct from old.rol then
      raise exception 'No puede cambiar su propio rol.' using errcode = '42501';
    end if;
    if new.activo is distinct from old.activo then
      raise exception 'No puede activar ni desactivar su propia cuenta.' using errcode = '42501';
    end if;
  end if;

  new.id         := old.id;
  new.created_at := old.created_at;
  new.updated_at := now();
  return new;
end;
$$;

create trigger perfiles_proteger
  before update on public.perfiles
  for each row execute function public.proteger_perfil();

-- ---------------------------------------------------------------------
-- 6. Trigger que crea el perfil al crear un usuario en auth.users.
--    · nombres, apellidos y cédula se toman de raw_user_meta_data.
--    · El ROL se toma de raw_app_meta_data (solo modificable con la clave
--      secreta). Así, aunque alguien activara por error el registro público,
--      nadie podría autoasignarse "coordinadora" desde el navegador.
--      Si no viene, se usa 'docente' (mínimo privilegio); la Server Action de
--      creación fija luego el rol elegido. perfiles.rol es la fuente de verdad.
--    · Si faltan datos (p. ej. usuario creado a mano desde el panel de
--      Supabase), NO se crea perfil y esa cuenta no puede usar el sistema
--      hasta que se le cree un perfil manualmente.
-- ---------------------------------------------------------------------
create or replace function public.crear_perfil_nuevo_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nombres   text := nullif(trim(new.raw_user_meta_data ->> 'nombres'), '');
  v_apellidos text := nullif(trim(new.raw_user_meta_data ->> 'apellidos'), '');
  v_cedula    text := nullif(trim(new.raw_user_meta_data ->> 'cedula'), '');
  v_rol_texto text := new.raw_app_meta_data ->> 'rol';
  v_rol       public.rol_usuario := 'docente';
begin
  if v_nombres is null or v_apellidos is null or v_cedula is null then
    return new;
  end if;

  if v_rol_texto in ('coordinadora', 'profesional', 'docente') then
    v_rol := v_rol_texto::public.rol_usuario;
  end if;

  insert into public.perfiles (id, nombres, apellidos, cedula, rol)
  values (new.id, v_nombres, v_apellidos, v_cedula, v_rol);

  return new;
end;
$$;

revoke execute on function public.crear_perfil_nuevo_usuario() from public, anon, authenticated;

create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function public.crear_perfil_nuevo_usuario();

-- ---------------------------------------------------------------------
-- 7. Row Level Security
-- ---------------------------------------------------------------------
alter table public.perfiles enable row level security;

-- Permisos de tabla explícitos (funciona aunque el proyecto NO otorgue acceso
-- automático a tablas nuevas): anon sin acceso; nadie puede borrar (solo desactivar).
revoke all on public.perfiles from anon;
revoke delete, truncate on public.perfiles from authenticated;
grant select, insert, update on public.perfiles to authenticated;
-- service_role = clave secreta, usada solo por las Server Actions del servidor
grant select, insert, update on public.perfiles to service_role;

-- La función de cédula se usa en el CHECK de la tabla
revoke execute on function public.cedula_valida(text) from public, anon;
grant  execute on function public.cedula_valida(text) to authenticated, service_role;

-- Cada usuario ve su propio perfil
create policy "Ver propio perfil"
  on public.perfiles for select
  to authenticated
  using (id = (select auth.uid()));

-- La coordinadora ve todos los perfiles
create policy "Coordinadora ve todos los perfiles"
  on public.perfiles for select
  to authenticated
  using ((select public.es_coordinadora()));

-- La coordinadora crea perfiles
create policy "Coordinadora crea perfiles"
  on public.perfiles for insert
  to authenticated
  with check ((select public.es_coordinadora()));

-- La coordinadora edita perfiles (el trigger impide cambiar el propio rol)
create policy "Coordinadora edita perfiles"
  on public.perfiles for update
  to authenticated
  using ((select public.es_coordinadora()))
  with check ((select public.es_coordinadora()));

-- No se crea política DELETE: con RLS activo, eliminar queda prohibido.
