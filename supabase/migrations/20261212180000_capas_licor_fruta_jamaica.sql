-- ─────────────────────────────────────────────────────────────────────────────
-- Capas nuevas del vaso (docs/contrato-datos.md, 2026-12-12)
--  · tipo_capa "licor" y "fruta".
--  · variante "jamaica" para los concentrados de jamaica / hibisco.
-- Misma función que en 20261212170000 con esos tres valores más. Solo amplía lo
-- admitido: no cambia datos; las recetas se actualizan al ejecutar supabase/seed.sql.
-- ─────────────────────────────────────────────────────────────────────────────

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
           where k not in ('nombre', 'cantidad', 'unidad', 'medida', 'opcion', 'tipo_capa',
                           'variante', 'escala', 'cantidades_por_tamano', 'nota')
         )
         and jsonb_typeof(i -> 'nombre') = 'string'
         and length(trim(i ->> 'nombre')) > 0
         -- con cifra: cantidad > 0 y unidad, sin medida.
         -- sin cifra: cantidad y unidad null (explícitos), escala fija y medida opcional.
         and case jsonb_typeof(i -> 'cantidad')
               when 'number' then
                 (i -> 'cantidad')::numeric > 0
                 and (i ->> 'unidad') in ('ml', 'g', 'shot', 'pza', 'oz', 'gotas',
                                          'sobre', 'lata', 'rodaja', 'diente')
                 and not (i ? 'medida')
               when 'null' then
                 jsonb_typeof(i -> 'unidad') = 'null'
                 and i ->> 'escala' = 'fija'
                 and (not (i ? 'medida')
                      or (jsonb_typeof(i -> 'medida') = 'string' and length(trim(i ->> 'medida')) > 0))
               else false
             end
         -- opcion: nombre del grupo de alternativas
         and (not (i ? 'opcion')
              or (jsonb_typeof(i -> 'opcion') = 'string' and length(trim(i ->> 'opcion')) > 0))
         and (i ->> 'tipo_capa') in ('jarabe', 'hielo', 'leche', 'espuma', 'espresso',
                                     'cafe_filtrado', 'agua', 'concentrado', 'licor', 'fruta',
                                     'garnish', 'otro')
         -- variante: opcional y solo en concentrados
         and (not (i ? 'variante')
              or (i ->> 'tipo_capa' = 'concentrado'
                  and (i ->> 'variante') in ('chai', 'matcha', 'cacao', 'jamaica')))
         and (i ->> 'escala') in ('proporcional', 'fija', 'por_tamano')
         -- sin tamaños no hay nada que escalar
         and (cardinality(tamanos) > 0 or i ->> 'escala' = 'fija')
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
