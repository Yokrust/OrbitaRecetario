-- ─────────────────────────────────────────────────────────────────────────────
-- Vasos reales y edición desde la app (docs/brief-anadir-recetas.md, 2026-12-13)
--  · recetas.vasos: en qué vasos se sirve, de aquí y para llevar.
--  · ingredientes[].cantidades_por_vaso: cifra en cada vaso; null = en ese no va.
--  · Permisos revisados para escribir de verdad con la sesión de un encargado.
-- Aditiva: no cambia ninguna receta (eso lo hace 20261213130100) y no quita ni
-- renombra nada de lo que lee la app publicada (v7).
-- ─────────────────────────────────────────────────────────────────────────────

-- ── Catálogo de vasos ────────────────────────────────────────────────────────
-- Igual que VASOS en shared/vasos.ts. Para añadir uno: migración nueva con esta
-- función y la lista completa, más una línea en vasos.ts. No quites ids en uso.
create or replace function public.vasos_admitidos()
returns text[]
language sql
immutable parallel safe
set search_path = ''
as $$
  select array[
    'taza_espresso', 'taza_5', 'taza_6_7', 'taza_8', 'vaso_largo', 'vaso_corto',
    'llevar_12', 'llevar_16', 'llevar_32'
  ]
$$;

create or replace function public.vasos_validos(vasos text[])
returns boolean
language sql
immutable parallel safe
set search_path = ''
as $$
  select vasos <@ public.vasos_admitidos()  -- también rechaza NULL
     and cardinality(vasos) = (select count(distinct v) from unnest(vasos) as v)
$$;

comment on function public.vasos_validos(text[]) is
  'CHECK de recetas.vasos: ids del catálogo (shared/vasos.ts), sin repetir.';

-- ── Ingredientes: clave cantidades_por_vaso ──────────────────────────────────
-- Igual que en 20261212180000, más esa clave. Solo amplía lo admitido.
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
                           'variante', 'escala', 'cantidades_por_tamano', 'cantidades_por_vaso', 'nota')
         )
         and jsonb_typeof(i -> 'nombre') = 'string'
         and length(trim(i ->> 'nombre')) > 0
         -- con cifra: cantidad > 0 y unidad, sin medida.
         -- sin cifra: cantidad y unidad null (explícitos), escala fija y medida opcional.
         -- con cantidades_por_vaso, cantidad null = no va en el primer vaso: conserva la
         -- unidad y no lleva medida (el resto lo mira cantidades_por_vaso_validas).
         and case jsonb_typeof(i -> 'cantidad')
               when 'number' then
                 (i -> 'cantidad')::numeric > 0
                 and (i ->> 'unidad') in ('ml', 'g', 'shot', 'pza', 'oz', 'gotas',
                                          'sobre', 'lata', 'rodaja', 'diente')
                 and not (i ? 'medida')
               when 'null' then
                 i ->> 'escala' = 'fija'
                 and case when i ? 'cantidades_por_vaso' then
                       (i ->> 'unidad') in ('ml', 'g', 'shot', 'pza', 'oz', 'gotas',
                                            'sobre', 'lata', 'rodaja', 'diente')
                       and not (i ? 'medida')
                     else
                       jsonb_typeof(i -> 'unidad') = 'null'
                       and (not (i ? 'medida')
                            or (jsonb_typeof(i -> 'medida') = 'string' and length(trim(i ->> 'medida')) > 0))
                     end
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

-- Reglas de cantidades_por_vaso. Va aparte de ingredientes_validos porque necesita
-- los vasos de la receta.
create or replace function public.cantidades_por_vaso_validas(ingredientes jsonb, vasos text[])
returns boolean
language sql
immutable parallel safe
set search_path = ''
as $$
  select case when jsonb_typeof(ingredientes) = 'array' then not exists (
    select 1
    from jsonb_array_elements(ingredientes) as e(i)
    where not coalesce(
      case
        when jsonb_typeof(i) <> 'object' then true  -- eso ya lo rechaza ingredientes_validos
        -- Sin el campo, la cantidad es la misma en todos los vasos. No vale si cambia por tamaño:
        -- la app nueva y la v7 dirían cosas distintas.
        when not (i ? 'cantidades_por_vaso') then
          cardinality(vasos) = 0 or not (i ? 'cantidades_por_tamano')
        when jsonb_typeof(i -> 'cantidades_por_vaso') <> 'object' then false
        else
          cardinality(vasos) > 0
          -- una clave por cada vaso, ni más ni menos
          and (i -> 'cantidades_por_vaso') ?& vasos
          and not exists (
            select 1 from jsonb_object_keys(i -> 'cantidades_por_vaso') as k where k <> all (vasos)
          )
          -- cifra > 0, o null = en ese vaso no va
          and not exists (
            select 1 from jsonb_each(i -> 'cantidades_por_vaso') as kv(k, c)
            where not case jsonb_typeof(c)
                        when 'number' then c::numeric > 0
                        when 'null' then true
                        else false
                      end
          )
          -- en algún vaso tiene que ir
          and exists (
            select 1 from jsonb_each(i -> 'cantidades_por_vaso') as kv(k, c) where jsonb_typeof(c) = 'number'
          )
          -- `cantidad` es la del primer vaso: es la que lee la v7
          and (i -> 'cantidad') = (i -> 'cantidades_por_vaso' -> vasos[1])
          -- y las cantidades por tamaño antiguas dicen lo mismo
          and (not (i ? 'cantidades_por_tamano') or not exists (
            select 1 from jsonb_each(i -> 'cantidades_por_tamano') as kv(oz, c)
            where (i -> 'cantidades_por_vaso' -> ('llevar_' || oz)) is distinct from c
          ))
      end,
      false)
  ) else true end
$$;

comment on function public.cantidades_por_vaso_validas(jsonb, text[]) is
  'CHECK de recetas: cantidades_por_vaso completas y de acuerdo con cantidad y cantidades_por_tamano.';

-- Los tamaños antiguos (16 / 32 oz en la coctelería) y los vasos no se contradicen.
create or replace function public.vasos_y_tamanos_coinciden(vasos text[], tamanos smallint[], base smallint)
returns boolean
language sql
immutable parallel safe
set search_path = ''
as $$
  select case
    when cardinality(vasos) = 0 or cardinality(tamanos) = 0 then true
    else (
      select vasos @> array_agg('llevar_' || t) and vasos <@ array_agg('llevar_' || t)
      from unnest(tamanos) as t
    ) and vasos[1] = 'llevar_' || base
  end
$$;

-- ── Tabla ────────────────────────────────────────────────────────────────────
alter table public.recetas
  add column vasos text[] not null default '{}',
  add constraint recetas_vasos_validos check (public.vasos_validos(vasos)),
  add constraint recetas_cantidades_por_vaso_validas check (
    public.cantidades_por_vaso_validas(ingredientes, vasos)
  ),
  -- Las ocultas pueden tener datos de ejemplo antiguos (el V60 es de 12 oz y va en taza de 5):
  -- se corrigen al volver a mostrarlas.
  add constraint recetas_vasos_y_tamanos check (
    not activa or public.vasos_y_tamanos_coinciden(vasos, tamanos_disponibles, rendimiento_base_oz)
  );

comment on column public.recetas.vasos is
  'Vasos en que se sirve (ids de shared/vasos.ts), primero los de tomar aquí. {} = sin vaso o por confirmar.';
comment on column public.recetas.servicio is
  'Ya no decide nada: queda en aqui. El servicio lo da cada vaso.';

-- ── Escribir desde la app ────────────────────────────────────────────────────
-- Privilegios explícitos: no dependen de los que Supabase conceda por defecto.
-- Quién puede escribir lo siguen decidiendo las políticas RLS.
grant select on public.recetas to anon, authenticated;
grant insert, update on public.recetas to authenticated;

-- Las recetas se ocultan (activa = false), no se borran. Borrar de verdad, solo desde el panel.
drop policy "recetas: encargados borran" on public.recetas;
revoke delete on public.recetas from authenticated;

-- actualizada_en también la pone la base al crear: es lo que compara la app para no
-- pisar el cambio de otra tablet, y no puede depender del reloj de una tablet.
create trigger recetas_fecha_al_crear
  before insert on public.recetas
  for each row
  execute function public.tocar_actualizada_en();
