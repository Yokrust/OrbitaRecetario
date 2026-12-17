-- ─────────────────────────────────────────────────────────────────────────────
-- Órbita · Recetario de barra — esquema
-- Una fila por receta. Ingredientes y parámetros técnicos en JSONB (validados con
-- CHECK), pasos y listas en arrays. `select *` devuelve exactamente un `Receta`
-- de shared/tipos.ts. Ver supabase/README.md («Modelo de datos»).
-- ─────────────────────────────────────────────────────────────────────────────

-- En Supabase las extensiones viven en el esquema "extensions".
create schema if not exists extensions;
create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- ── Tipos ────────────────────────────────────────────────────────────────────
create type public.categoria_receta as enum ('espresso', 'filtrado', 'frio', 'sin_cafe');
create type public.temperatura_receta as enum ('caliente', 'frio');

-- ── Funciones auxiliares ─────────────────────────────────────────────────────

-- unaccent() no es IMMUTABLE (depende del diccionario), así que no sirve en un
-- índice. Esta envoltura fija el diccionario y sí puede indexarse.
create or replace function public.f_unaccent(texto text)
returns text
language sql
immutable strict parallel safe
set search_path = ''
as $$
  select extensions.unaccent('extensions.unaccent'::regdictionary, texto)
$$;

comment on function public.f_unaccent(text) is
  'unaccent inmutable para índices y búsquedas sin acentos.';

-- Valida el array de ingredientes contra el contrato (Ingrediente en shared/tipos.ts).
-- `tamanos` = tamanos_disponibles de la receta: si un insumo escala "por_tamano",
-- debe traer cantidad para cada tamaño disponible.
create or replace function public.ingredientes_validos(ingredientes jsonb, tamanos smallint[])
returns boolean
language sql
immutable parallel safe
set search_path = ''
as $$
  -- CASE en vez de AND: SQL no garantiza el orden de evaluación del AND y las
  -- funciones jsonb_* lanzan error si el valor no es array/objeto.
  select case when jsonb_typeof(ingredientes) = 'array' then
     jsonb_array_length(ingredientes) > 0
     and not exists (
       select 1
       from jsonb_array_elements(ingredientes) as e(i)
       where not coalesce(
         case when jsonb_typeof(i) <> 'object' then false else
         -- solo claves conocidas
         not exists (
           select 1 from jsonb_object_keys(i) as k
           where k not in ('nombre', 'cantidad', 'unidad', 'tipo_capa', 'escala',
                           'cantidades_por_tamano', 'nota')
         )
         and jsonb_typeof(i -> 'nombre') = 'string'
         and length(trim(i ->> 'nombre')) > 0
         and case when jsonb_typeof(i -> 'cantidad') = 'number'
                  then (i -> 'cantidad')::numeric > 0 else false end
         and (i ->> 'unidad') in ('ml', 'g', 'shot', 'pza', 'oz', 'gotas')
         and (i ->> 'tipo_capa') in ('jarabe', 'hielo', 'leche', 'espuma', 'espresso',
                                     'cafe_filtrado', 'agua', 'concentrado', 'garnish', 'otro')
         and (i ->> 'escala') in ('proporcional', 'fija', 'por_tamano')
         and (not (i ? 'nota') or jsonb_typeof(i -> 'nota') = 'string')
         and case
               when i ->> 'escala' = 'por_tamano' then
                 jsonb_typeof(i -> 'cantidades_por_tamano') = 'object'
                 and not exists (
                   select 1 from unnest(tamanos) as t
                   where coalesce(jsonb_typeof(i -> 'cantidades_por_tamano' -> (t::text)), '') <> 'number'
                 )
               else not (i ? 'cantidades_por_tamano')
             end
         end,
         false)
     )
  else false end
$$;

comment on function public.ingredientes_validos(jsonb, smallint[]) is
  'CHECK de recetas.ingredientes: array no vacío de Ingrediente válidos.';

-- Valida parametros (ParametrosTecnicos): objeto con claves conocidas y tipos correctos.
create or replace function public.parametros_validos(parametros jsonb)
returns boolean
language sql
immutable parallel safe
set search_path = ''
as $$
  select case when jsonb_typeof(parametros) = 'object' then
     not exists (
       select 1
       from jsonb_each(parametros) as kv(k, v)
       where not coalesce(
         case
           when k in ('ratio', 'molienda') then
             jsonb_typeof(v) = 'string' and length(trim(v #>> '{}')) > 0
           when k in ('dosis_g', 'agua_g', 'rendimiento_g', 'tiempo_extraccion_s',
                      'temperatura_agua_c', 'temperatura_texturizado_c', 'tiempo_infusion_min') then
             case when jsonb_typeof(v) = 'number' then v::numeric > 0 else false end
           else false
         end,
         false)
     )
  else false end
$$;

comment on function public.parametros_validos(jsonb) is
  'CHECK de recetas.parametros: objeto ParametrosTecnicos válido.';

-- ── Tabla ────────────────────────────────────────────────────────────────────
create table public.recetas (
  id                   uuid primary key default gen_random_uuid(),
  slug                 text not null,
  nombre               text not null,
  categoria            public.categoria_receta not null,
  temperatura          public.temperatura_receta not null,
  rendimiento_base_oz  smallint not null,
  rendimiento          text not null,
  tamanos_disponibles  smallint[] not null,
  vaso                 text not null,
  hielo_g              integer,
  garnish              text,
  ingredientes         jsonb not null,
  pasos                text[] not null,
  parametros           jsonb not null default '{}'::jsonb,
  foto_url             text not null default '',
  leches_alternativas  text[] not null default '{}',
  alergenos            text[] not null default '{}',
  notas                text,
  activa               boolean not null default true,
  orden                integer not null default 0,
  actualizada_en       timestamptz not null default now(),

  constraint recetas_slug_unico unique (slug),
  constraint recetas_slug_formato check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint recetas_nombre_no_vacio check (length(trim(nombre)) > 0),
  constraint recetas_rendimiento_no_vacio check (length(trim(rendimiento)) > 0),
  constraint recetas_vaso_no_vacio check (length(trim(vaso)) > 0),
  constraint recetas_rendimiento_base_valido check (rendimiento_base_oz in (4, 8, 12, 16)),
  constraint recetas_tamanos_validos check (
    cardinality(tamanos_disponibles) > 0
    and tamanos_disponibles <@ array[4, 8, 12, 16]::smallint[]  -- también rechaza NULL
    and rendimiento_base_oz = any (tamanos_disponibles)
  ),
  constraint recetas_hielo_positivo check (hielo_g is null or hielo_g > 0),
  constraint recetas_garnish_no_vacio check (garnish is null or length(trim(garnish)) > 0),
  constraint recetas_notas_no_vacias check (notas is null or length(trim(notas)) > 0),
  constraint recetas_ingredientes_validos check (public.ingredientes_validos(ingredientes, tamanos_disponibles)),
  constraint recetas_pasos_no_vacios check (
    cardinality(pasos) > 0
    and array_position(pasos, null) is null
    and not ('' = any (pasos))
  ),
  constraint recetas_parametros_validos check (public.parametros_validos(parametros)),
  constraint recetas_listas_sin_nulos check (
    array_position(leches_alternativas, null) is null
    and array_position(alergenos, null) is null
  )
);

comment on table public.recetas is
  'Recetas de bebidas de Órbita. Cada fila mapea 1:1 a Receta (shared/tipos.ts).';
comment on column public.recetas.ingredientes is
  'Ingrediente[] en orden de servido: el índice 0 es lo primero que entra al vaso.';
comment on column public.recetas.foto_url is
  'URL pública del bucket fotos-recetas, o ruta relativa servida por el front. Vacío = sin foto.';
comment on column public.recetas.activa is
  'false = oculta en las tablets (el front filtra). Se sigue sirviendo para que Realtime avise del cambio.';

-- ── Índices ──────────────────────────────────────────────────────────────────
-- Búsqueda por nombre sin acentos ni mayúsculas: ILIKE '%…%' y similitud (trigramas).
create index recetas_nombre_busqueda_idx
  on public.recetas
  using gin (public.f_unaccent(lower(nombre)) extensions.gin_trgm_ops);

-- Catálogo filtrado por categoría, en su orden.
create index recetas_categoria_orden_idx on public.recetas (categoria, orden);
-- Catálogo completo («Todas»), en su orden.
create index recetas_orden_idx on public.recetas (orden);

-- ── actualizada_en automática ────────────────────────────────────────────────
create or replace function public.tocar_actualizada_en()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizada_en := now();
  return new;
end;
$$;

create trigger recetas_tocar_actualizada_en
  before update on public.recetas
  for each row
  execute function public.tocar_actualizada_en();

-- ── Búsqueda (RPC: supabase.rpc('buscar_recetas', { q })) ────────────────────
-- Ignora acentos y mayúsculas. Primero coincidencias por subcadena (las que
-- empiezan por el texto, arriba) y luego las parecidas (errores de tecleo:
-- «capuchino» → Cappuccino). Respeta RLS (security invoker).
create or replace function public.buscar_recetas(q text)
returns setof public.recetas
language sql
stable
set search_path = ''
as $$
  with t as (
    select public.f_unaccent(lower(trim(coalesce(q, '')))) as texto
  ),
  p as (
    select texto,
           -- escapa los comodines de LIKE que escriba el usuario
           replace(replace(replace(texto, '\', '\\'), '%', '\%'), '_', '\_') as patron
    from t
  )
  select r.*
  from public.recetas r, p
  where p.texto <> ''
    and (
      public.f_unaccent(lower(r.nombre)) like '%' || p.patron || '%'
      or public.f_unaccent(lower(r.nombre)) operator(extensions.%) p.texto
    )
  order by
    (public.f_unaccent(lower(r.nombre)) like p.patron || '%') desc,
    (public.f_unaccent(lower(r.nombre)) like '%' || p.patron || '%') desc,
    extensions.similarity(public.f_unaccent(lower(r.nombre)), p.texto) desc,
    r.orden
$$;

comment on function public.buscar_recetas(text) is
  'Busca recetas por nombre sin acentos (subcadena + trigramas). Devuelve filas de recetas.';
