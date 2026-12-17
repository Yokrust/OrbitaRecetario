# Órbita · Recetario de barra (front)

App de recetas para las tablets Android de la barra (horizontal, ~1280×800 dp). Next.js (App
Router) + TypeScript + Tailwind v4, instalable como PWA y con Supabase Realtime para que un cambio
de receta llegue a todas las tablets sin recargar.

- Dirección visual: [`docs/brief-diseno.md`](../docs/brief-diseno.md), [`design/v2/`](../design/v2/README.md) y,
  para los vasos y el formulario, [`design/v3/`](../design/v3/README.md).
- Contrato de datos: [`shared/tipos.ts`](../shared/tipos.ts) y [`docs/contrato-datos.md`](../docs/contrato-datos.md).
  Los tipos se importan desde `@shared/tipos` (alias en `tsconfig.json`); no hay copia en `web/`.

## Correrla en local

Necesitas Node 20 o superior (24 para las pruebas).

```bash
cd web
npm install
npm run dev
```

Abre <http://localhost:3000>. Sin variables de entorno usa el seed `shared/seed/recetas.json`,
empaquetado con la app.

Para probar el modo offline y el service worker hay que usar el build de producción (en desarrollo
el service worker no se registra):

```bash
npm run build
npm start
```

`npm start` sirve `out/` en <http://localhost:3211> con el simulador local de Cloudflare.

Comprobaciones:

```bash
npm run lint
npm test
npm run build
```

`npm test` prueba qué se guarda y qué no, contra las migraciones de `supabase/` aplicadas a un Postgres
en memoria (PGlite) y con un Supabase de mentira (`pruebas/servidor.mjs`). Nada sale del ordenador. Para
usar la app entera contra él, sin tocar la base real:

```bash
node --import ./pruebas/alias.mjs pruebas/servidor.mjs 3199
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:3199 NEXT_PUBLIC_SUPABASE_ANON_KEY=falsa npm run dev
```

El código de ese servidor es `codigo-de-prueba-1`. Si compilas con esas variables, vuelve a compilar sin
ellas antes de publicar.

## Conectar con Supabase

Crea `web/.env.local` con la URL del proyecto y la clave anónima (Supabase → Project Settings →
API):

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

Con las dos variables, la app:

1. Pinta al instante la última copia guardada en la tablet (si hay).
2. Pide `select * from recetas order by orden` y guarda la respuesta en `localStorage`.
3. Se suscribe a `postgres_changes` de `public.recetas`: un INSERT, UPDATE o DELETE desde el panel
   de Supabase se ve en todas las tablets sin recargar. Las recetas con `activa = false`
   desaparecen del catálogo.
4. Si la red falla, sigue con la copia guardada y muestra la franja
   «Sin conexión · mostrando recetas guardadas a las HH:MM». Al volver la conexión recarga sola.

Las variables `NEXT_PUBLIC_*` se incrustan en el build: después de cambiarlas, vuelve a ejecutar
`npm run build`. El esquema, RLS y Realtime están en [`supabase/`](../supabase).

## Añadir y editar recetas

El **+** del catálogo (`/nueva`) y **Editar** en la ficha (`/editar?receta=slug`) abren el mismo formulario.

- **Código del equipo** (`lib/equipo.ts`): es la contraseña del usuario `equipo@recetario.orbita` de
  Supabase, que se crea en el panel ([`supabase/README.md`](../supabase/README.md)). Se pone una vez en cada
  tablet; lo que se guarda es la sesión, no el código. El cliente que escribe es distinto del que lee, que
  sigue siendo anónimo: si la sesión caduca, las recetas se siguen viendo y al guardar se vuelve a pedir.
- **Qué se guarda** (`lib/formulario.ts`): pasa siempre por `alinearVasos()`. «Sin rellenar» y «no lleva» son
  cosas distintas, y con cantidades sin rellenar no se puede guardar. Al editar, un insumo que no se ha
  tocado se escribe tal como estaba, con su nota, variante y alternativas.
- **Para llevar sin cantidades** (`vasosPorCompletar()` en `lib/forma.ts`): la ficha enseña ese apartado en todas las
  bebidas aunque la base aún no tenga el vaso: 12 oz las calientes (menos el flat white), 16 las frías y también 32 la
  limonada. Dice «Falta» en vez de las cifras de tomar aquí, y «Poner cantidades» abre el formulario en ese vaso
  (`/editar?receta=slug&vaso=llevar_12`). No se escribe nada en la base hasta guardar.
- **Dos tablets a la vez** (`lib/guardar.ts`): el `update` lleva como condición la `actualizada_en` que se vio
  al abrir. Si no afecta a ninguna fila, otra la cambió y se pregunta.
- **Sin internet** se puede rellenar; al guardar se avisa y queda el borrador (`lib/borrador.ts`), uno para la
  receta nueva y otro por cada una que se edite. Si se pierde la respuesta, repetir no duplica.
- **Fotos**: se reducen a 1200 px y van al bucket `fotos-recetas` con un nombre único.
- **Eliminar** (ficha y formulario) pone `activa = false` y deja deshacerlo durante 10 s. La fila no se borra: volver a
  mostrarla más tarde se hace en el panel.

## Fotos

`foto_url` del seed apunta a `/fotos/<slug>.jpg`, servido desde `web/public/fotos/`. Las fotos las
publica la sesión de diseño en `design/fotos/*.png`; para copiarlas reducidas (800 px, JPEG):

```bash
sh scripts/fotos.sh
```

Si una receta no tiene foto (o no carga sin conexión), el catálogo dibuja el vaso de la
receta y la ficha no deja hueco.

## Publicar en Cloudflare

La app se exporta como archivos estáticos (`output: "export"` → `out/`) y se sirve con Cloudflare
Workers, sin código de servidor (`wrangler.jsonc`, cabeceras en `public/_headers`). No se usa el plan
gratuito de Vercel porque sus términos lo limitan a uso no comercial.

```bash
npx wrangler login
npm run build && npx wrangler deploy
```

Dirección: <https://recetario.orbita-anticafe.workers.dev>. Los cambios de recetas no necesitan publicar
de nuevo. Una receta **creada** después de publicar
funciona igual: no tiene página propia y la pinta `app/not-found.tsx` con los datos sincronizados.

## Instalarla en una tablet Android

La PWA necesita HTTPS (o `localhost`). Publícala (sección «Publicar en Cloudflare») y, en cada tablet:

1. Abre la URL de la app en **Chrome**.
2. Espera a que cargue el catálogo completo una vez con conexión: así se guardan todas las fichas
   y fotos para usarlas sin red.
3. Menú **⋮** → **Instalar app** (en algunas versiones, **Añadir a pantalla de inicio** →
   **Instalar**).
4. Abre **Órbita** desde el icono: se abre a pantalla completa y en horizontal, sin barra de
   Chrome.
5. Recomendado para la barra:
   - Ajustes → Pantalla → tiempo de espera largo. La ficha abierta ya mantiene la pantalla
     encendida (Wake Lock), pero el catálogo no.
   - Ajustes → Seguridad → **Fijar aplicación** (screen pinning) para que nadie salga de la app
     por accidente.
   - Brillo alto y fijo: la paleta está pensada para luz de barra.

Para probar desde un portátil en la misma red sin desplegar: `npm run build && npm start` y, en la
tablet con depuración USB, `chrome://inspect` → *Port forwarding* `3211 → localhost:3211`, y abre
`http://localhost:3211` en la tablet (Chrome trata `localhost` como seguro).

### Actualizar la app instalada

Al desplegar una versión nueva, sube `VERSION` en `public/sw.js` para que las tablets descarten la
caché anterior. Las recetas no necesitan esto: llegan por Supabase Realtime.

## Estructura

```
web/
├─ app/
│  ├─ layout.tsx            Hanken Grotesk (next/font), proveedores, registro del SW
│  ├─ page.tsx              Catálogo
│  ├─ receta/[slug]/        Ficha (las del seed se generan en el build)
│  ├─ nueva/, editar/       Formulario
│  ├─ not-found.tsx         Recetas creadas después de publicar
│  ├─ manifest.ts           Manifest PWA (fullscreen, landscape)
│  └─ globals.css           Tokens del diseño en @theme de Tailwind y las transiciones
├─ components/
│  ├─ Catalogo.tsx          Riel de categorías, búsqueda, chips, cuadrícula, estados
│  ├─ Ficha.tsx             Tres columnas, selector de tamaño, parámetros y pasos
│  ├─ Cantidades.tsx        Ficha de solo insumos: vaso, guías y cantidades grandes
│  ├─ Montaje.tsx           Ficha completa: vaso numerado con guías e insumos
│  ├─ VasoReal.tsx          Los nueve vasos: quietos (catálogo, estante) y con movimiento
│  ├─ Vaso.tsx              Vaso genérico, piezas (sobre, rodaja) y miniatura sin foto
│  ├─ formulario/           Añadir y editar: vaso y filas, despensa, ajuste y teclado, detalles;
│  │                        Adaptable.tsx, por debajo de 1240
│  ├─ RutaFormulario.tsx    Entradas y salidas del formulario
│  ├─ Puerta.tsx            Código del equipo y borrador encontrado
│  ├─ Dialogo.tsx, Toast.tsx, Hoja.tsx
│  ├─ FotoReceta.tsx        Foto, con alternativa si falta o no carga
│  ├─ FranjaConexion.tsx    Franja «Sin conexión…» / «Conexión recuperada»
│  ├─ Iconos.tsx            Iconos de Figma (trazo 24 dp)
│  ├─ MantenerPantalla.tsx  Wake Lock
│  └─ RegistroSW.tsx
├─ lib/
│  ├─ recetas.ts            Fuentes de datos: seed y Supabase (+ Realtime)
│  ├─ cache.ts              Copia local en localStorage
│  ├─ estado.tsx            Contexto de recetas y de filtros
│  ├─ filtrar.ts            Búsqueda sin acentos, categoría y temperatura
│  ├─ formulario.ts         Qué hay en el formulario y qué se guarda, sin interfaz
│  ├─ guardar.ts, equipo.ts Escribir en Supabase y sesión del equipo
│  ├─ despensa.ts           Insumos que se ofrecen y cantidades usuales
│  ├─ forma.ts, motor.ts    Geometría de los vasos (design/v3/vasos.json) y su movimiento
│  ├─ insumos.ts            Qué capas, piezas y guías lleva cada receta
│  ├─ borrador.ts, aviso.ts, foto.ts
│  ├─ disposicion.ts        Qué disposición toca según la ventana
│  ├─ capas.ts              Escalado (cantidadPara) y geometría de capas, colores por insumo
│  ├─ categorias.ts, texto.ts
├─ public/
│  ├─ sw.js                 Service worker (offline)
│  ├─ iconos/               Generados con `node scripts/iconos.mjs`
│  └─ fotos/                Generadas con `sh scripts/fotos.sh`
├─ pruebas/                 `npm test`
└─ scripts/
```

## Celular, tablet vertical y ordenador (v4)

Fuente: [`design/v4/README.md`](../design/v4/README.md). Desde 1240 de ancho es la v10 sin tocar (se comprueba
comparando capturas píxel a píxel a 1280×800, 1240×800 y 1240×1000); por encima de 1280 solo crecen las columnas
del catálogo, la tercera columna de la ficha y la despensa, y por encima de 1600 el contenido se centra.

- **Cortes** (`app/globals.css`): variantes `cel:` (< 600), `vertical:`, `horizontal:` y `baja:` (600–1239, según
  la orientación y si el alto baja de 560), `chica:` (< 1240) y `ancha:` (> 1280). Lo que se coloca con números
  (vaso, guías, formulario) lo decide `useDisposicion()` (`lib/disposicion.ts`). Al girar no se desmonta nada.
- **Catálogo**: riel en horizontal y en la barra; en celular y horizontal baja, botón «Todas ⌄» que abre una
  hoja (`components/Hoja.tsx`); en tablet vertical, fichas de sección.
- **Ficha**: el vaso y sus cantidades se recolocan con `columnaPara()` en `components/Cantidades.tsx`.
- **Formulario**: la geometría del lado del vaso sale de `geometria()` (`components/formulario/Vaso.tsx`), que a 848
  de ancho da los números de la v3. Por debajo de 1240, `components/formulario/Adaptable.tsx`; en celular, la
  despensa y el ajuste van en hojas desde abajo.
- **Ordenador**: Escape, Enter en el buscador (echa el primero o crea), ↑ ↓ para cambiar de fila, + y − para
  la cantidad, y las cifras se escriben directamente. Al pasar el ratón, `pulsado` al 60 %, solo con ratón.
- **Zonas seguras**: `viewport-fit=cover` y la clase `.zona-segura`. El manifiesto deja girar (`orientation: any`).

## Diseño: Figma y tokens (v2 y v3)

Fuente: [`design/v2/README.md`](../design/v2/README.md), sobre todo su sección «Menú real»,
[`design/v2/tokens.json`](../design/v2/tokens.json) y las capturas de `design/v2/capturas/` (15 a 27 para
el menú). Figma `IA4V3rL5uczgNrKl1pREwU`; los componentes llevan en un comentario el node-id de su
equivalente. Versiones anteriores de la app, en [`respaldos/`](../respaldos).

- **Tokens**: `app/globals.css` vacía la paleta de Tailwind (`--color-*: initial`) y define solo los
  colores del diseño. Una clase como `bg-red-500` no compila. Cada estilo de texto de Figma es una
  clase que ya trae tamaño, interlínea, interletraje y peso (`text-cantidad`, `text-insumo`…).
- **Colores oscuros** (los pidió la usuaria el 2026-12-12). Los nombres dicen el papel, no el color:
  `porcelana` es el fondo, `superficie` lo que va encima y `tostado` el texto y lo seleccionado. Los
  números de las capas usan `numero-claro` o `numero-oscuro`, y toda foto lleva encima `velo-foto`.
  La versión clara completa está en `respaldos/web-claro-2026-12-12/`.
- **Color de categoría** (`lib/categorias.ts`): nunca lleva texto ni va solo.
- **Catálogo**: una sección por categoría, con el título fijo al desplazar. Comida y extras, sin dibujo.
- **Dos fichas** (`components/Ficha.tsx`), que elige `soloInsumos()`:
  - *Solo insumos*, la de todo el menú real: sin parámetros. Cantidades grandes junto a su vaso (`lib/insumos.ts`, `components/Cantidades.tsx`).
  - *Completa*, para recetas con parámetros y pasos: montaje numerado en orden de servido, parámetros
    y pasos (`lib/capas.ts`, `components/Montaje.tsx`). Hoy solo la usan recetas ocultas.
- **Vasos**: los nueve de `shared/vasos.ts`, con la forma de `design/v3/vasos.json`, que se importa tal cual: si
  allí se corrige una silueta, basta con volver a compilar. `lib/forma.ts` explica cuánto sube cada capa.
- **Vaso genérico**, para lo que no dice en cuál se sirve (carajillo, recetas de ejemplo, copias antiguas y
  vasos que esta versión no conozca): sin números ni onzas supuestas. Frío, vaso; caliente, taza. Sin tamaño, lo medido llena el 84 %; si hay agua o hielo sin cifra
  («alargar», «½», una lata), completan hasta el 92 %. Con tamaño, manda la escala del vaso.
- **Alternativas** (`opcion`): una capa, partida si los colores difieren, y todas a la vista con corchete.
- **Pregunta al cliente**: insumos con nota «preguntar» u «ofrecer» y pasos que empiezan por
  «Preguntar». Se reconocen por el texto; un campo propio en los datos sería más seguro.
- **Caliente / Frío**: son dos recetas, emparejadas por el nombre (`lib/parejas.ts`).
- **Tomar aquí / Para llevar**: lo da el vaso. El control sale solo si la receta tiene vasos de los dos.
- **Espresso**: siempre «1 shot sencillo» o «1 shot doble» (`partesMedida()`).
- **Datos que el menú no da**: un campo vacío es «sin dato» y no se muestra. Nunca se escribe «Sin
  hielo», «Sin garnish» ni «Sin alérgenos»; la ficha avisa siempre de que los alérgenos están sin revisar.
- **Fotos**: las de ejemplo de bebidas frías están en vaso de plástico y no se usan (`sirveFoto()`). Las
  que suba la encargada se muestran siempre.
- **Movimiento**: servir la bebida y cambiar de vaso (`lib/motor.ts`), y las transiciones de guías y filas.
  Con `prefers-reduced-motion` no hay chorro ni paso de un vaso a otro.
- **Áreas táctiles**: 56 dp mínimo (`h-tactil`); 96 × 64 en los tamaños.
