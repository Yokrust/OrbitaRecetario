-- ─────────────────────────────────────────────────────────────────────────────
-- Seguridad (RLS)
--  · Tablets: leen con la clave anónima (rol anon). No escriben nunca.
--  · Encargados: usuarios autenticados que aparecen en public.encargados.
--    Son los únicos que crean, editan y borran recetas y fotos.
--  · Un usuario autenticado que no es encargado solo puede leer.
-- ─────────────────────────────────────────────────────────────────────────────

-- ── Encargados ───────────────────────────────────────────────────────────────
-- Se dan de alta desde el panel de Supabase (Table Editor o SQL Editor, que
-- usan el rol de servicio). Nadie puede hacerse encargado desde la API.
create table public.encargados (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  nombre     text,
  creado_en  timestamptz not null default now()
);

comment on table public.encargados is
  'Usuarios con permiso para crear, editar y borrar recetas y fotos. Alta solo desde el panel.';

alter table public.encargados enable row level security;

-- Cada usuario autenticado ve únicamente su propia fila (útil para depurar);
-- no hay políticas de escritura → la API no puede insertar, editar ni borrar.
create policy "encargados: cada quien ve su fila"
  on public.encargados
  for select
  to authenticated
  using (user_id = (select auth.uid()));

revoke insert, update, delete, truncate, references, trigger on public.encargados from anon, authenticated;
revoke select on public.encargados from anon;

-- ¿El usuario de esta petición es encargado?
-- SECURITY DEFINER para leer public.encargados sin depender de sus políticas.
-- Expuesta como RPC a propósito: el front la usa para mostrar u ocultar la edición
-- (supabase.rpc('es_encargado')). Con la clave anónima siempre devuelve false.
create or replace function public.es_encargado()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.encargados e where e.user_id = (select auth.uid())
  )
$$;

revoke execute on function public.es_encargado() from public;
grant execute on function public.es_encargado() to anon, authenticated, service_role;

-- ── Recetas ──────────────────────────────────────────────────────────────────
alter table public.recetas enable row level security;

-- Lectura para todos, también recetas inactivas: si la tablet no pudiera ver una
-- receta al pasar a activa = false, Realtime no le avisaría del cambio y se
-- quedaría mostrando la versión vieja. El front filtra por `activa`.
create policy "recetas: lectura para todos"
  on public.recetas
  for select
  to anon, authenticated
  using (true);

create policy "recetas: encargados crean"
  on public.recetas
  for insert
  to authenticated
  with check ((select public.es_encargado()));

create policy "recetas: encargados editan"
  on public.recetas
  for update
  to authenticated
  using ((select public.es_encargado()))
  with check ((select public.es_encargado()));

create policy "recetas: encargados borran"
  on public.recetas
  for delete
  to authenticated
  using ((select public.es_encargado()));

-- Defensa en profundidad: la clave anónima ni siquiera tiene el privilegio de
-- escribir (Supabase concede ALL por defecto en public). TRUNCATE no pasa por RLS.
revoke insert, update, delete, truncate, references, trigger on public.recetas from anon;
revoke truncate, references, trigger on public.recetas from authenticated;
