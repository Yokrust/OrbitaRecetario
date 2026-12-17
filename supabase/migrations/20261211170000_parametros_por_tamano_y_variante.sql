-- ─────────────────────────────────────────────────────────────────────────────
-- Parámetros por tamaño y variante de concentrado (docs/contrato-datos.md, 2026-12-11)
--  · recetas.parametros_por_tamano: lo que cambia en `parametros` en cada tamaño
--    distinto del base, p. ej. {"16": {"dosis_g": 27, "rendimiento_g": 54}}.
--  · ingredientes[].variante ("chai" | "matcha" | "cacao"), solo en concentrados.
-- No modifica datos: las recetas existentes quedan con '{}' y sin variante hasta
-- volver a ejecutar supabase/seed.sql o editarlas.
-- ─────────────────────────────────────────────────────────────────────────────

-- ── Variante de concentrado ──────────────────────────────────────────────────
-- Igual que en 20261211150000, más la clave opcional `variante`. Solo amplía lo
-- admitido, así que las filas ya guardadas siguen cumpliendo el CHECK.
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
           where k not in ('nombre', 'cantidad', 'unidad', 'tipo_capa', 'variante', 'escala',
                           'cantidades_por_tamano', 'nota')
         )
         and jsonb_typeof(i -> 'nombre') = 'string'
         and length(trim(i ->> 'nombre')) > 0
         and case when jsonb_typeof(i -> 'cantidad') = 'number'
                  then (i -> 'cantidad')::numeric > 0 else false end
         and (i ->> 'unidad') in ('ml', 'g', 'shot', 'pza', 'oz', 'gotas')
         and (i ->> 'tipo_capa') in ('jarabe', 'hielo', 'leche', 'espuma', 'espresso',
                                     'cafe_filtrado', 'agua', 'concentrado', 'garnish', 'otro')
         -- variante: opcional y solo en concentrados
         and (not (i ? 'variante')
              or (i ->> 'tipo_capa' = 'concentrado'
                  and (i ->> 'variante') in ('chai', 'matcha', 'cacao')))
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

-- ── Parámetros por tamaño ────────────────────────────────────────────────────
-- Objeto {"<oz>": parámetros}. Cada clave es un tamaño disponible distinto del
-- base (el base ya es `parametros`) y cada valor, un objeto no vacío que cumple
-- las mismas reglas que `parametros`.
create or replace function public.parametros_por_tamano_validos(
  por_tamano jsonb, base smallint, tamanos smallint[]
)
returns boolean
language sql
immutable parallel safe
set search_path = ''
as $$
  select case when jsonb_typeof(por_tamano) = 'object' then
     not exists (
       select 1
       from jsonb_each(por_tamano) as kv(k, v)
       where not coalesce(
         exists (select 1 from unnest(tamanos) as t where t::text = k and t <> base)
         and v <> '{}'::jsonb
         and public.parametros_validos(v),
         false)
     )
  else false end
$$;

comment on function public.parametros_por_tamano_validos(jsonb, smallint, smallint[]) is
  'CHECK de recetas.parametros_por_tamano: cambios de parámetros para tamaños disponibles no base.';

alter table public.recetas
  add column parametros_por_tamano jsonb not null default '{}'::jsonb,
  add constraint recetas_parametros_por_tamano_validos check (
    public.parametros_por_tamano_validos(parametros_por_tamano, rendimiento_base_oz, tamanos_disponibles)
  );

comment on column public.recetas.parametros_por_tamano is
  'Cambios sobre `parametros` por tamaño: {"16": {"dosis_g": 27}}. Se fusionan encima (parametrosPara en shared/tipos.ts).';
