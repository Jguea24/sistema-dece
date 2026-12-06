-- =====================================================================
-- Mueve las funciones auxiliares de RLS a un esquema "privado" que la
-- Data API no publica. Así no se pueden invocar por /rest/v1/rpc/...
-- (aviso 0029 del revisor de seguridad de Supabase).
-- Las políticas se actualizan con ALTER POLICY, sin quedar sin protección.
-- =====================================================================

create schema if not exists privado;
revoke all on schema privado from public, anon;
grant usage on schema privado to authenticated;

-- Rol del usuario actual (null si no existe o está desactivado)
create or replace function privado.rol_actual()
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

-- ¿El usuario actual es coordinadora activa?
create or replace function privado.es_coordinadora()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(privado.rol_actual() = 'coordinadora', false);
$$;

revoke execute on function privado.rol_actual()      from public, anon;
revoke execute on function privado.es_coordinadora() from public, anon;
grant  execute on function privado.rol_actual()      to authenticated;
grant  execute on function privado.es_coordinadora() to authenticated;

-- Las políticas pasan a usar las funciones privadas
alter policy "Coordinadora ve todos los perfiles" on public.perfiles
  using ((select privado.es_coordinadora()));

alter policy "Coordinadora crea perfiles" on public.perfiles
  with check ((select privado.es_coordinadora()));

alter policy "Coordinadora edita perfiles" on public.perfiles
  using ((select privado.es_coordinadora()))
  with check ((select privado.es_coordinadora()));

-- Eliminar las versiones públicas (ya ninguna política depende de ellas)
drop function public.es_coordinadora();
drop function public.rol_actual();
