-- =====================================================================
-- Permisos explícitos sobre "perfiles" y la función de cédula.
-- Idempotente: GRANT/REVOKE se pueden repetir sin efectos secundarios.
-- Necesario si el proyecto NO otorga acceso automático a tablas nuevas,
-- o si se ejecutó una versión inicial del SQL sin estas líneas.
-- =====================================================================

-- Tabla perfiles: anon sin acceso; nadie puede borrar (solo desactivar)
revoke all on public.perfiles from anon;
revoke delete, truncate on public.perfiles from authenticated;
grant select, insert, update on public.perfiles to authenticated;

-- service_role = clave secreta, usada solo por las Server Actions del servidor
grant select, insert, update on public.perfiles to service_role;

-- Función de cédula usada en el CHECK de la tabla
revoke execute on function public.cedula_valida(text) from public, anon;
grant  execute on function public.cedula_valida(text) to authenticated, service_role;

-- Funciones auxiliares de RLS: solo usuarios autenticados
revoke execute on function public.rol_actual()      from public, anon;
revoke execute on function public.es_coordinadora() from public, anon;
grant  execute on function public.rol_actual()      to authenticated;
grant  execute on function public.es_coordinadora() to authenticated;
