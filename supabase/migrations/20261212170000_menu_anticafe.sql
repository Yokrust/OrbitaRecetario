-- ─────────────────────────────────────────────────────────────────────────────
-- Menú real del anticafé (docs/menu-anticafe.md y docs/contrato-datos.md, 2026-12-12)
--  · Categorías del menú y servicio (para tomar aquí / para llevar).
--  · Recetas sin tamaño, sin temperatura, sin vaso o sin pasos cuando el menú no los da.
--  · Ingredientes sin cifra (cantidad null + `medida`) y alternativas (`opcion`).
--  · Tamaño de 32 oz y unidades sobre, lata, rodaja y diente.
-- Solo amplía lo admitido: las recetas ya guardadas siguen siendo válidas y quedan
-- con servicio = 'aqui'. Las del menú entran al ejecutar supabase/seed.sql.
-- ─────────────────────────────────────────────────────────────────────────────

-- ── Categorías y servicio ────────────────────────────────────────────────────
-- Postgres no deja usar un valor de enum en la misma transacción que lo añade:
-- esta migración no los usa, y el seed va aparte.
alter type public.categoria_receta add value if not exists 'cold_brew';
alter type public.categoria_receta add value if not exists 'chai';
alter type public.categoria_receta add value if not exists 'matcha_tes';
alter type public.categoria_receta add value if not exists 'cocteleria';
alter type public.categoria_receta add value if not exists 'extras';
alter type public.categoria_receta add value if not exists 'comida';

create type public.servicio_receta as enum ('aqui', 'llevar');

-- ── Ingredientes: sin cifra, alternativas y unidades nuevas ──────────────────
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
                                     'cafe_filtrado', 'agua', 'concentrado', 'garnish', 'otro')
         -- variante: opcional y solo en concentrados
         and (not (i ? 'variante')
              or (i ->> 'tipo_capa' = 'concentrado'
                  and (i ->> 'variante') in ('chai', 'matcha', 'cacao')))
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

-- ── Tabla ────────────────────────────────────────────────────────────────────
alter table public.recetas
  add column servicio public.servicio_receta not null default 'aqui',
  alter column temperatura drop not null,
  alter column rendimiento_base_oz drop not null,
  alter column rendimiento set default '',
  alter column tamanos_disponibles set default '{}',
  alter column vaso set default '',
  alter column pasos set default '{}',
  drop constraint recetas_rendimiento_no_vacio,
  drop constraint recetas_vaso_no_vacio,
  drop constraint recetas_rendimiento_base_valido,
  drop constraint recetas_tamanos_validos,
  drop constraint recetas_pasos_no_vacios,
  -- Con tamaño: base entre los disponibles y texto. Sin tamaño: los tres vacíos.
  add constraint recetas_tamanos_validos check (
    tamanos_disponibles <@ array[4, 8, 12, 16, 32]::smallint[]  -- también rechaza NULL
    and case when rendimiento_base_oz is null
          then cardinality(tamanos_disponibles) = 0 and rendimiento = ''
          else rendimiento_base_oz = any (tamanos_disponibles) and length(trim(rendimiento)) > 0
        end
  ),
  -- Puede no haber pasos, pero ninguno vacío.
  add constraint recetas_pasos_no_vacios check (
    array_position(pasos, null) is null
    and not ('' = any (pasos))
  );

comment on column public.recetas.servicio is
  'aqui = para tomar en el local; llevar = para llevar. Cantidades distintas → una receta por servicio.';
comment on column public.recetas.temperatura is 'null en comida y extras.';
comment on column public.recetas.rendimiento_base_oz is
  'null = sin tamaño: cantidades exactas, sin escalar.';
comment on column public.recetas.hielo_g is 'null = sin dato (no significa «sin hielo»).';
comment on column public.recetas.garnish is 'null = sin dato (no significa «sin garnish»).';
comment on column public.recetas.alergenos is
  'Solo los evidentes por el nombre del insumo. Vacío = sin revisar (no significa «sin alérgenos»).';
