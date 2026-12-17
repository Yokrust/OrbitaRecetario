-- ─────────────────────────────────────────────────────────────────────────────
-- Datos: vaso de cada receta y espresso en shots (docs/brief-anadir-recetas.md)
-- Actualiza la base en marcha sin volver a cargar el seed. Solo toca `vasos`,
-- `cantidades_por_vaso` de la coctelería y, en los dos americanos, el espresso y el
-- tamaño. No toca las recetas a las que ya se les haya puesto vaso, así que se puede
-- repetir. Sobre una base vacía no hace nada: los datos llegan con seed.sql.
-- No están: carajillo (sin confirmar si es de 12 o 16 oz), extras, comida y ocultas,
-- salvo el V60, que sigue oculto.
-- ─────────────────────────────────────────────────────────────────────────────

-- ── Americanos: de 40 ml a shot doble, y sin tamaños ─────────────────────────
update public.recetas
set ingredientes = (
      select jsonb_agg(
        case when i ->> 'tipo_capa' = 'espresso' and i ->> 'unidad' in ('ml', 'g') then
          case when i ->> 'nota' = 'doble espresso' then i - 'nota' else i end
          || '{"cantidad": 2, "unidad": "shot"}'::jsonb
        else i end
        order by n)
      from jsonb_array_elements(ingredientes) with ordinality as e(i, n)
    ),
    tamanos_disponibles = '{}',
    rendimiento_base_oz = null,
    rendimiento = '',
    parametros_por_tamano = '{}'
where slug in ('americano', 'americano-frio')
  and vasos = '{}';

-- ── Vasos, y cantidades por vaso donde cambian con el tamaño ─────────────────
update public.recetas r
set vasos = v.vasos,
    ingredientes = (
      select jsonb_agg(
        case when i ? 'cantidades_por_tamano' then
          i || jsonb_build_object('cantidades_por_vaso', (
            select jsonb_object_agg('llevar_' || oz, c)
            from jsonb_each(i -> 'cantidades_por_tamano') as t(oz, c)
          ))
        else i end
        order by n)
      from jsonb_array_elements(r.ingredientes) with ordinality as e(i, n)
    )
from (
  select slug, vasos::text[]
  from (values
    ('americano', '{taza_8}'),
    ('cappuccino', '{taza_8}'),
    ('flat-white', '{taza_5}'),
    ('infusion-caliente', '{taza_5}'),
    ('v60', '{taza_5}'),
    ('latte', '{taza_6_7}'),
    ('latte-caramelo', '{taza_6_7}'),
    ('latte-vainilla', '{taza_6_7}'),
    ('latte-irish-cream', '{taza_6_7}'),
    ('latte-cinnamon-hazelnut', '{taza_6_7}'),
    ('mocha', '{taza_6_7}'),
    ('chai-latte', '{taza_6_7}'),
    ('dirty-chai', '{taza_6_7}'),
    ('matcha-latte', '{taza_6_7}'),
    ('chocolate-caliente', '{taza_6_7}'),
    ('earl-grey', '{taza_6_7}'),
    ('espresso', '{taza_espresso}'),
    ('cortado', '{taza_espresso}'),
    ('limonada', '{vaso_largo}'),
    ('jamaica-brew', '{vaso_largo}'),
    ('ginger-tonic', '{vaso_largo}'),
    ('americano-frio', '{vaso_corto}'),
    ('latte-frio', '{vaso_corto}'),
    ('latte-caramelo-frio', '{vaso_corto}'),
    ('latte-vainilla-frio', '{vaso_corto}'),
    ('latte-irish-cream-frio', '{vaso_corto}'),
    ('mocha-frio', '{vaso_corto}'),
    ('malcriado', '{vaso_corto}'),
    ('cold-brew', '{vaso_corto}'),
    ('cold-brew-latte', '{vaso_corto}'),
    ('cold-brew-latte-syrup', '{vaso_corto}'),
    ('strawberry-brew', '{vaso_corto}'),
    ('chai-latte-frio', '{vaso_corto}'),
    ('chai-fresa', '{vaso_corto}'),
    ('chai-tonic', '{vaso_corto}'),
    ('dirty-chai-frio', '{vaso_corto}'),
    ('matcha-latte-frio', '{vaso_corto}'),
    ('matcha-fresa', '{vaso_corto}'),
    ('infusion-fria', '{vaso_corto}'),
    ('chocolate-frio', '{vaso_corto}'),
    ('espresso-martini', '{llevar_16}'),
    ('stoli-pepino', '{llevar_16}'),
    ('mezcalita-jamaica', '{llevar_16}'),
    ('mezcalita-maracuya', '{llevar_16}'),
    ('fig', '{llevar_16}'),
    ('citricos', '{llevar_16}'),
    ('gin-tonic-raspberry', '{llevar_16,llevar_32}'),
    ('gin-tonic-toronja', '{llevar_16,llevar_32}'),
    ('pink-lemonade', '{llevar_16,llevar_32}'),
    ('dirty-lemonade', '{llevar_16,llevar_32}')
  ) as f(slug, vasos)
) as v
where r.slug = v.slug
  and r.vasos = '{}';

-- ── El espresso, solo en shots: 1 = sencillo, 2 = doble ──────────────────────
-- Va después de los datos porque antes los americanos no lo cumplían.
create or replace function public.espresso_en_shots(ingredientes jsonb)
returns boolean
language sql
immutable parallel safe
set search_path = ''
as $$
  select case when jsonb_typeof(ingredientes) = 'array' then not exists (
    select 1
    from jsonb_array_elements(ingredientes) as e(i)
    where i ->> 'tipo_capa' = 'espresso'
      and (
        -- sin cifra vale (cortado); con unidad, solo shot
        coalesce(i ->> 'unidad', 'shot') <> 'shot'
        or coalesce(i -> 'cantidad', 'null'::jsonb) not in ('1'::jsonb, '2'::jsonb, 'null'::jsonb)
        or jsonb_path_exists(i, '$.cantidades_por_vaso.* ? (@ != 1 && @ != 2 && @ != null)')
        or jsonb_path_exists(i, '$.cantidades_por_tamano.* ? (@ != 1 && @ != 2)')
      )
  ) else false end
$$;

comment on function public.espresso_en_shots(jsonb) is
  'CHECK de recetas: el espresso se mide en 1 shot (sencillo) o 2 (doble), nunca en ml ni g.';

-- Tres recetas de ejemplo ocultas llevan el espresso en gramos: habrá que corregirlo para mostrarlas.
alter table public.recetas
  add constraint recetas_espresso_en_shots check (not activa or public.espresso_en_shots(ingredientes));
