# Historial y estado del proyecto

Qué se ha hecho, en orden, y dónde está todo hoy. Para entender el proyecto entero, empieza por [guia.md](guia.md).

Las versiones de la **app** son las de `VERSION` en `web/public/sw.js` (`orbita-v1` … `orbita-v11`). Las del **diseño** son
las carpetas `design/`, `design/v2/`, `design/v3/` y `design/v4/`. No coinciden entre sí.

## Estado a 2026-12-17

| Qué | Estado |
|---|---|
| App publicada | **v11** en <https://recetario.orbita-anticafe.workers.dev> (comprobado en su `sw.js` el 2026-12-17). Es la misma que este repositorio |
| Base de datos | Supabase, proyecto `orbita-recetario`. Las 10 migraciones de `supabase/migrations/`. Hay volcados de la base real tomados antes de las migraciones de vasos y de limonadas (`respaldos/`, 2026-12-13) |
| Recetas | 65 en el seed: 55 visibles del menú, el chocolate syrup oculto (incompleto) y 9 de ejemplo ocultas. El equipo puede haber cambiado más desde la app: la base real manda |
| Diseño | v4 (adaptable), aprobado e implementado |
| Pruebas | `npm test`: 62 de 62 en verde. `npm run lint`: limpio |
| Repositorio | <https://github.com/Yokrust/OrbitaRecetario>, rama `main`. Primer commit `d10e419` el 2026-12-17 |

## Cronología

### 2026-12-11 · Arranque: diseño v1, base de datos y primera app

- **Brief de diseño** ([brief-diseno.md](brief-diseno.md)), compartido por tres sesiones: diseño, datos y front.
- **Diseño v1** en Figma: 9 pantallas a 1280×800, letra Archivo, paleta clara, el **diagrama del vaso** con capas en orden
  de servido y 16 fotos generadas con la IA de Figma (`design/fotos/`).
- **Datos**: esquema en Supabase (una tabla `recetas` con JSONB validado por `CHECK`), seguridad (RLS y encargados),
  Realtime y bucket de fotos. Seed con **21 recetas de ejemplo inventadas**. Contrato en `shared/tipos.ts`.
- Por la tarde, tras comparar con Figma: `parametros_por_tamano` (dosis distinta en 16 oz) y `variante` del concentrado
  (chai, matcha, cacao), aprobados por la usuaria.
- **Front v1**: Next.js exportado como estático, PWA instalable, copia sin conexión y Realtime.

### 2026-12-12 · Diseño v2, colores oscuros y el menú real

- **Revisión del diseño** ([revision-diseno-v2.md](revision-diseno-v2.md)): a la usuaria le gustaba, pero pedía algo más
  profesional y limpio. Sale la **v2**: **Hanken Grotesk** (cifras más distinguibles a distancia), tres niveles de peso,
  catálogo agrupado por sección, ocho bebidas visibles al abrir. **Aprobada por la usuaria.**
- La usuaria pide **colores oscuros**. Se guarda la versión clara (`respaldos/web-claro-2026-12-12`, app v6).
- **Menú real**: llega el PDF del anticafé y **sustituye a las recetas inventadas** ([menu-anticafe.md](menu-anticafe.md)).
  Decisiones de la usuaria: todo es para tomar ahí; lo que no tiene tamaño queda sin tamaño; las 9 de ejemplo se ocultan;
  en el cold brew latte syrup se elige un jarabe. Nuevas secciones del menú, insumos sin cifra, alternativas, 32 oz.
  Seed de 65 recetas. Migraciones `…12170000_menu_anticafe` y `…12180000_capas_licor_fruta_jamaica`.
- La usuaria quita el filtro **«Leche vegetal»**: no es asunto del recetario, es un costo extra.
- **Diseño v2 · Menú real** (pantallas 15–27): la **ficha de solo insumos**, «Alérgenos sin revisar», caliente y frío
  como dos recetas emparejadas. Aprobado por la usuaria.
- Primera publicación en **Cloudflare Workers** (no Vercel, por sus términos de uso no comercial).

### 2026-12-13 · Vasos reales, shots y añadir recetas desde la app

- La app publicada al empezar el día es la **v7**: menú real en colores oscuros.
- **Encargo de añadir y editar recetas** ([brief-anadir-recetas.md](brief-anadir-recetas.md)). La usuaria da:
  - los **vasos reales** que tiene: seis de tomar aquí y tres para llevar (12, 16 y 32 oz);
  - la regla de los **shots**: el espresso nunca en ml ni g, solo sencillo o doble;
  - un botón **+** y un **código del equipo** que se pone una vez por tablet.
- **Diseño v3**: el formulario es la propia ficha; la despensa, el insumo que **cae en el vaso**, el teclado propio, los
  nueve vasos con su silueta y el movimiento.
- **Datos**: `Receta.vasos`, `cantidades_por_vaso`, permisos para escribir con la sesión de un encargado. Migraciones
  `…13130000_vasos_y_edicion` y `…13130100_datos_vasos_y_shots`, aplicadas sobre la base en marcha sin recargar el seed
  (volcado previo en `respaldos/base-real-antes-de-vasos-2026-12-13.json`).
- **App v8**: el formulario de añadir y editar, con borrador, sin internet, dos tablets a la vez y nombre repetido.
- **App v9**: la usuaria pide **«Para llevar» en todas las bebidas**, aunque falten las cantidades: la ficha dice «Falta» y
  «Poner cantidades» abre ese vaso. Nunca se enseñan las de tomar aquí en su lugar.
- Por la noche: **sección Limonadas** (la limonada sale de «Matcha y tés»; pink y dirty siguen en coctelería) y botón
  **Eliminar**, que oculta con 10 s para deshacer. Migraciones `…13200000` y `…13200100` (volcado previo en
  `respaldos/base-real-antes-de-limonadas-2026-12-13.json`). Es la **v10**.

### 2026-12-14 · v10 publicada y encargo adaptable

- La **v10** está publicada (`respaldos/web-v10-2026-12-14`).
- La usuaria pide que **se adapte a cualquier pantalla**: celular, tablet vertical y ordenador
  ([brief-adaptable.md](brief-adaptable.md)). Regla: la tablet de la barra no cambia ni un píxel desde 1240 de ancho.
- **Diseño v4**: cortes por tamaño de ventana, hojas desde abajo en celular, teclado en ordenador, zonas seguras.

### 2026-12-14 a 2026-12-17 · App v11, adaptable

- El front construye la v4: variantes `cel:`, `vertical:`, `horizontal:`, `baja:`, `chica:` y `ancha:`;
  `useDisposicion()` para lo que se coloca con números; `Adaptable.tsx` para el formulario por debajo de 1240; la app gira.
- Revisión de la v4 y correcciones: ficha completa en celular y tablet; columna de cantidades en horizontal de menos de 1016
  de ancho; el vaso del formulario se recoloca al girar; en ordenador, + y − cierran el teclado propio y la primera cifra
  no se repite; la hoja inferior solo se cierra al tocar el velo; una ventana cuadrada usa la disposición horizontal.
- **v11 publicada.**

### 2026-12-17 · Repositorio y documentación

- Primer commit en git (`d10e419`), subido a GitHub: app, migraciones, seed, contrato y diseño. Quedan fuera
  `respaldos/` y los `.env`.
- Esta documentación: [guia.md](guia.md), este historial, [`README.md`](../README.md) y [`AGENTS.md`](../AGENTS.md).

## Copias de seguridad (`respaldos/`, fuera de git)

| Copia | Qué es |
|---|---|
| `web-v1-2026-12-12` | La primera app (diseño v1, clara, recetas de ejemplo) |
| `web-antes-menu-real-2026-12-12` | App v3: diseño v2, antes de cargar el menú real |
| `web-claro-2026-12-12` | App v6: la última en colores claros |
| `web-v7-2026-12-13` | Menú real en oscuro, antes de añadir recetas |
| `antes-de-anadir-recetas-2026-12-13` | `shared/`, `supabase/` y `web/` antes del formulario |
| `web-v8-2026-12-13`, `web-v9-2026-12-13` | Con formulario; la v9 añade «Para llevar» con «Falta» |
| `web-v10-2026-12-14` | La v10, antes de hacerla adaptable |
| `base-real-antes-de-vasos-2026-12-13.json` | Volcado de la base real antes de las migraciones de vasos y shots |
| `base-real-antes-de-limonadas-2026-12-13.json` | Volcado de la base real antes de la sección Limonadas |

## Siguientes pasos posibles

Ninguno está encargado; son lo que queda abierto en la [guía](guia.md#13-pendiente-y-dudas-abiertas):

1. Que el equipo ponga las **cantidades para llevar** desde la app.
2. Resolver con la usuaria las **dudas del menú** (cortado, matcha, ginger tonic, hielo, carajillo…).
3. Comparar los **vasos dibujados** con fotos de los reales y anotar las capacidades que faltan.
4. **Revisar alérgenos** de verdad.
5. Probar la v11 en un **celular Android real**.
6. Guardar los **respaldos** en algún sitio además de este ordenador: no están en git porque llevan claves y datos de la
   base real.
