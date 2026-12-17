-- ─────────────────────────────────────────────────────────────────────────────
-- Realtime y Storage
-- ─────────────────────────────────────────────────────────────────────────────

-- ── Realtime ─────────────────────────────────────────────────────────────────
-- Las tablets se suscriben a postgres_changes de public.recetas: cualquier
-- INSERT / UPDATE / DELETE llega al instante. Realtime aplica RLS: como anon
-- puede leer todas las recetas, recibe todos los cambios.
-- En DELETE solo llega la clave primaria (old.id): suficiente para quitarla.
alter publication supabase_realtime add table public.recetas;

-- ── Storage: fotos del resultado montado ─────────────────────────────────────
-- Bucket público: cualquiera (las tablets) descarga por URL pública
--   <SUPABASE_URL>/storage/v1/object/public/fotos-recetas/<slug>.jpg
-- Solo encargados suben, reemplazan, listan y borran.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos-recetas', 'fotos-recetas', true, 5242880,  -- 5 MB
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "fotos-recetas: encargados listan"
  on storage.objects
  for select
  to authenticated
  using (bucket_id = 'fotos-recetas' and (select public.es_encargado()));

create policy "fotos-recetas: encargados suben"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'fotos-recetas' and (select public.es_encargado()));

create policy "fotos-recetas: encargados reemplazan"
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'fotos-recetas' and (select public.es_encargado()))
  with check (bucket_id = 'fotos-recetas' and (select public.es_encargado()));

create policy "fotos-recetas: encargados borran"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'fotos-recetas' and (select public.es_encargado()));
