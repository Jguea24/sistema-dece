-- =====================================================================
-- SISTEMA DECE · MÓDULO 6: AGENDA DE CITAS
-- Citas con estudiantes y reuniones con representantes.
-- Estados: pendiente, atendida, no asistió, cancelada.
-- Acceso:
--   · Coordinadora: todas; puede agendar para cualquier profesional.
--   · Profesional: las de su agenda y las que agendó.
--   · Docente: sin acceso.
-- No se eliminan (se cancelan).
-- =====================================================================

create type public.tipo_cita   as enum ('estudiante', 'representante', 'otra');
create type public.estado_cita as enum ('pendiente', 'atendida', 'no_asistio', 'cancelada');

create table public.citas (
  id              uuid primary key default gen_random_uuid(),
  fecha           date not null check (fecha >= date '2020-01-01'),
  hora_inicio     time not null check (hora_inicio between time '06:00' and time '20:00'),
  hora_fin        time not null check (hora_fin <= time '21:00'),
  tipo            public.tipo_cita not null,
  estudiante_id   uuid references public.estudiantes (id),
  caso_id         uuid references public.casos (id),
  profesional_id  uuid not null default auth.uid() references public.perfiles (id),
  asunto          text not null check (char_length(asunto) between 1 and 300),
  participantes   text check (char_length(participantes) <= 300),
  lugar           text check (char_length(lugar) <= 150),
  notas           text check (char_length(notas) <= 3000),
  estado          public.estado_cita not null default 'pendiente',
  observacion_estado text check (char_length(observacion_estado) <= 1000),
  creado_por      uuid not null default auth.uid() references public.perfiles (id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint citas_horario check (hora_fin > hora_inicio),
  -- Citas y reuniones con representantes siempre tienen estudiante
  constraint citas_con_estudiante check (tipo = 'otra' or estudiante_id is not null),
  constraint citas_caso_con_estudiante check (caso_id is null or estudiante_id is not null)
);

comment on table public.citas is 'Agenda del DECE. Información confidencial. No se eliminan.';

create index citas_agenda_idx     on public.citas (profesional_id, fecha, hora_inicio);
create index citas_fecha_idx      on public.citas (fecha, hora_inicio);
create index citas_estudiante_idx on public.citas (estudiante_id, fecha desc);
create index citas_caso_idx       on public.citas (caso_id);

-- ---------------------------------------------------------------------
-- Validaciones al guardar (SECURITY DEFINER: necesita ver perfiles y la
-- agenda completa del profesional para detectar cruces; solo lanza errores)
-- ---------------------------------------------------------------------
create or replace function privado.validar_cita()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hoy date := (now() at time zone 'America/Guayaquil')::date;
begin
  if tg_op = 'UPDATE' then
    -- Estudiante y caso no cambian: para otro estudiante se agenda otra cita
    new.estudiante_id := old.estudiante_id;
    new.caso_id := old.caso_id;
    new.creado_por := old.creado_por;
    new.created_at := old.created_at;
    new.updated_at := now();
  end if;

  if new.fecha > v_hoy + 366 then
    raise exception 'La cita no puede agendarse con más de un año de anticipación.' using errcode = '22023';
  end if;

  -- No se puede marcar como atendida o no asistió una cita futura
  if new.estado in ('atendida', 'no_asistio') and new.fecha > v_hoy then
    raise exception 'Una cita futura no puede marcarse como atendida o no asistida.' using errcode = '22023';
  end if;

  -- La agenda es de un profesional o de la coordinadora, con cuenta activa
  if (tg_op = 'INSERT' or new.profesional_id is distinct from old.profesional_id)
     and not exists (
       select 1 from public.perfiles p
       where p.id = new.profesional_id and p.activo and p.rol in ('coordinadora', 'profesional')
     ) then
    raise exception 'La cita debe asignarse a un profesional o a la coordinadora, con cuenta activa.' using errcode = '22023';
  end if;

  -- Sin cruces de horario en la agenda del mismo profesional
  if new.estado <> 'cancelada' and exists (
    select 1 from public.citas c
    where c.profesional_id = new.profesional_id
      and c.fecha = new.fecha
      and c.id <> new.id
      and c.estado <> 'cancelada'
      and c.hora_inicio < new.hora_fin
      and new.hora_inicio < c.hora_fin
  ) then
    raise exception 'El profesional ya tiene una cita en ese horario.' using errcode = '23P01';
  end if;

  return new;
end;
$$;

create trigger citas_validar
  before insert or update on public.citas
  for each row execute function privado.validar_cita();

-- ---------------------------------------------------------------------
-- Permisos y RLS
-- ---------------------------------------------------------------------
revoke all on public.citas from anon;
revoke delete, truncate on public.citas from authenticated;
grant select, insert, update on public.citas to authenticated, service_role;

alter table public.citas enable row level security;

create policy "Ver citas: coordinadora todas, profesional su agenda y las que agendó"
  on public.citas for select to authenticated
  using (
    (select privado.es_coordinadora())
    or (
      (select privado.rol_actual()) = 'profesional'
      and (profesional_id = (select auth.uid()) or creado_por = (select auth.uid()))
    )
  );

-- El profesional solo agenda en su propia agenda. Si se vincula un caso,
-- debe ser visible, estar activo y ser del mismo estudiante.
create policy "Agendar citas"
  on public.citas for insert to authenticated
  with check (
    creado_por = (select auth.uid())
    and (
      (select privado.es_coordinadora())
      or ((select privado.rol_actual()) = 'profesional' and profesional_id = (select auth.uid()))
    )
    and (
      caso_id is null
      or exists (
        select 1 from public.casos c
        where c.id = caso_id and c.estado <> 'cerrado' and c.estudiante_id = citas.estudiante_id
      )
    )
  );

-- Reprogramar o cambiar el estado: coordinadora, o el profesional en su agenda
-- (no puede pasar la cita a otro profesional)
create policy "Actualizar citas: coordinadora o dueño de la agenda"
  on public.citas for update to authenticated
  using (
    (select privado.es_coordinadora())
    or ((select privado.rol_actual()) = 'profesional' and profesional_id = (select auth.uid()))
  )
  with check (
    (select privado.es_coordinadora())
    or ((select privado.rol_actual()) = 'profesional' and profesional_id = (select auth.uid()))
  );
