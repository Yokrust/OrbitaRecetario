# Órbita · Recetario de barra — Guía completa

Fecha: 2026-12-17. Esta guía explica el proyecto entero para quien llega de nuevo: una persona o una IA. Dice qué es,
cómo se usa, cómo está hecho, cómo se pone en marcha, qué reglas no se pueden romper y qué falta. Lo que ya se ha
hecho, fecha por fecha, está en [historial.md](historial.md).

Si solo tienes cinco minutos, lee las secciones 1, 2 y 6.

## Índice

1. [Qué es](#1-qué-es)
2. [Cómo se usa la app](#2-cómo-se-usa-la-app)
3. [Cómo está hecha](#3-cómo-está-hecha)
4. [Qué hay en cada carpeta](#4-qué-hay-en-cada-carpeta)
5. [Los datos: una receta por dentro](#5-los-datos-una-receta-por-dentro)
6. [Reglas que no se rompen](#6-reglas-que-no-se-rompen)
7. [Ponerla en marcha](#7-ponerla-en-marcha)
8. [Tareas frecuentes, paso a paso](#8-tareas-frecuentes-paso-a-paso)
9. [Seguridad](#9-seguridad)
10. [Sin conexión y actualizaciones](#10-sin-conexión-y-actualizaciones)
11. [Diseño](#11-diseño)
12. [Pruebas](#12-pruebas)
13. [Pendiente y dudas abiertas](#13-pendiente-y-dudas-abiertas)
14. [Cómo se trabaja en este proyecto](#14-cómo-se-trabaja-en-este-proyecto)
15. [Glosario](#15-glosario)
16. [Mapa de documentos](#16-mapa-de-documentos)

---

## 1. Qué es

**Órbita** es la app con las recetas de bebidas (y algo de comida) de la cafetería de la usuaria, un **anticafé**.
«Anticafé» es el tipo de local; el nombre de la app es Órbita.

- **Quién la usa:** los baristas, en tablets Android montadas en la barra, en horizontal (unos 1280×800). Con prisa, a
  veces con las manos mojadas, a 60–90 cm de la pantalla y con luz variable. Desde la v11 también sirve en celular,
  tablet vertical y ordenador.
- **Para qué:** encontrar una bebida en menos de 3 segundos y prepararla con las cantidades exactas del vaso pedido, para
  que el sabor sea siempre el mismo.
- **Quién la encarga:** la usuaria, dueña o encargada del local. Ella decide qué datos son ciertos y aprueba cada
  publicación y cada cambio en la base real.
- **De dónde salen las recetas:** del menú real del local, el PDF `docs/fuentes/menu-anticafe-recetario.pdf` (hojas del
  18/08/2026). **El PDF manda.** Lo que no dice, no se inventa.
- **Dónde está publicada:** <https://recetario.orbita-anticafe.workers.dev> (versión **v11**, la misma que este
  repositorio).

Hoy tiene **65 recetas** en la base: **55 visibles** del menú, más el chocolate syrup (incompleto, oculto) y 9 recetas de
ejemplo del principio, ocultas.

| Sección | Visibles |
|---|---|
| Espresso | 18 |
| Cold brew | 6 |
| Chai | 6 |
| Matcha y tés (incluye chocolate) | 8 |
| Limonadas | 1 |
| Coctelería | 11 |
| Extras | 2 |
| Comida | 3 |

---

## 2. Cómo se usa la app

### Catálogo (pantalla de inicio, `/`)

- A la izquierda, el **riel de secciones** con cuántas recetas tiene cada una. En celular es un botón «Todas ⌄» que abre
  una hoja; en tablet vertical, fichas de sección.
- Arriba, el **buscador** («Buscar receta») y los filtros **Caliente** y **Frío**. La búsqueda no distingue acentos ni
  mayúsculas y busca también en los insumos («vainilla» encuentra los lattes de vainilla).
- Las recetas salen **agrupadas por sección**, en el orden del menú, con el título de la sección fijo al desplazar. Cada
  tarjeta lleva la foto o, si no hay una que sirva, el dibujo de su vaso. Comida y extras van sin dibujo.
- El **+** de arriba a la derecha abre el formulario para añadir una receta.
- Sin resultados, ofrece quitar filtros o borrar la búsqueda.

### Ficha de una receta (`/receta/<slug>`)

- **Caliente / Frío**: caliente y frío son dos recetas distintas. Si existe la pareja, el control salta a la otra.
- **Tomar aquí / Para llevar**: lo decide el vaso. En cada servicio se ve el vaso con su forma y las cantidades al lado,
  grandes. Con dos vasos del mismo servicio (coctelería de 16 y 32 oz), se elige el vaso.
- **«Falta»**: todas las bebidas enseñan el apartado «Para llevar» (12 oz las calientes salvo el flat white, 16 oz las
  frías, y también 32 oz la limonada). Mientras nadie haya puesto esas cantidades, la ficha dice **«Falta»** y el botón
  **«Poner cantidades»** abre el formulario en ese vaso. Nunca enseña las de tomar aquí en su lugar.
- **Espresso**: siempre «1 shot sencillo» o «1 shot doble». Nunca ml ni g.
- **Alternativas**: si se usa uno de varios insumos (p. ej. «Elige jarabe»), se ven todos unidos por un corchete.
- **Pregunta al cliente**: lo que hay que consultar (insumos con nota «preguntar» u «ofrecer», pasos que empiezan por
  «Preguntar») va aparte, arriba a la derecha.
- **Alérgenos**: «Contiene leche» si se sabe; si la lista está vacía, «Alérgenos sin revisar». Nunca «Sin alérgenos».
- Abajo: **Editar** y **Eliminar**. Mientras la ficha está abierta, la pantalla no se apaga (Wake Lock).

Hay dos tipos de ficha (los elige `soloInsumos()` en `web/lib/insumos.ts`):

- **De solo insumos**: la de todo el menú real. Vaso y cantidades grandes; sin parámetros técnicos ni pasos inventados.
- **Completa**: con montaje numerado, parámetros (ratio, dosis, temperatura…) y pasos. Hoy solo la usan recetas de
  ejemplo ocultas (V60, Chemex…).

### Añadir y editar recetas (`/nueva`, `/editar?receta=<slug>`)

1. **Código del equipo.** La primera vez, cada tablet pide el código. Ver recetas no lo necesita; escribir, sí. Se pone
   una vez: lo que queda guardado es la sesión, no el código.
2. **El formulario es la propia ficha.** El vaso grande está siempre a la vista. Se escribe el nombre, se elige la sección
   y si es caliente o fría; con eso se **propone el vaso** solo.
3. **Despensa** (a la derecha, o en una hoja en celular): se toca un insumo y **cae en el vaso** con una animación de
   chorro. Si no existe, se crea con un nombre y qué es (leche, jarabe, agua…), que le da el color.
4. **Cantidad**: con − / + (de 5 en 5; de 1 en 1 por debajo de 10), con un teclado propio de cifras, con las
   «cantidades usuales» del recetario, o sin cifra («Alargar», «Pizca», «½», «Sin medida»). El espresso, solo Sencillo
   o Doble.
5. **Vasos**: uno de tomar aquí y los de para llevar que se quieran (en el **estante** de abajo). Un vaso para llevar
   nuevo empieza **vacío**, con un botón para copiar las cantidades de otro: nunca se copian solas.
6. **Más detalles** (plegado): foto, adorno (garnish), hielo, pasos, notas y alérgenos.
7. **Guardar**: aparece al momento en todas las tablets (Supabase Realtime) y se llega a la ficha.

Lo que el formulario cuida solo:

- **Borrador**: salir a medias no pierde nada; queda en la tablet (uno para la receta nueva y uno por receta editada).
- **Sin internet**: se puede rellenar; al guardar avisa y el borrador queda.
- **Dos tablets a la vez**: si otra cambió la receta mientras tanto, avisa en vez de pisarla.
- **Nombre repetido** (mismo nombre y temperatura): avisa y ofrece editar la que existe.
- **Más de lo que cabe**: si lo medido pasa de la capacidad del vaso, avisa pero deja guardar.
- **Lo que no enseña** (notas de insumos, alternativas, variantes, parámetros…) se conserva al editar.

**Eliminar** pone la receta como oculta (`activa = false`) y deja **deshacer durante 10 s**. Nunca se borra la fila:
volver a mostrarla más tarde se hace en el panel de Supabase.

### Sin conexión

La app sigue funcionando con la última copia guardada y muestra la franja «Sin conexión · mostrando recetas guardadas a
las HH:MM». Al volver la red, recarga sola. Detalle en la [sección 10](#10-sin-conexión-y-actualizaciones).

---

## 3. Cómo está hecha

```
     Tablets, celulares, ordenadores (navegador o app instalada, PWA)
     ┌─────────────────────────────────────────────────────────────┐
     │  App web estática (Next.js exportado a HTML/JS, carpeta out/) │
     │  · Service worker (offline)  · copia de recetas en localStorage│
     │  · cliente que LEE (anónimo)  · cliente que ESCRIBE (equipo)   │
     └──────────────┬──────────────────────────────┬────────────────┘
                    │ HTTPS                        │ select / Realtime / insert / update / fotos
        ┌───────────▼───────────┐       ┌──────────▼─────────────────────────────┐
        │ Cloudflare Workers    │       │ Supabase (plan gratis)                   │
        │ sirve los archivos    │       │ · Postgres: tabla public.recetas         │
        │ estáticos de out/     │       │ · RLS: anon lee; encargados escriben     │
        │ (sin código servidor) │       │ · Realtime: avisa de cada cambio         │
        └───────────────────────┘       │ · Storage: bucket fotos-recetas          │
                                        │ · Auth: usuario equipo@recetario.orbita  │
                                        └──────────────────────────────────────────┘
```

| Pieza | Tecnología | Dónde |
|---|---|---|
| Front | Next.js 16.5 (App Router, `output: "export"`), React 19, TypeScript, Tailwind v4 | `web/` |
| Datos | Supabase: Postgres + RLS + Realtime + Storage + Auth | `supabase/` |
| Contrato de datos | Tipos y funciones de referencia compartidos por front y base | `shared/` |
| Publicación | Cloudflare Workers, solo archivos estáticos (`web/wrangler.jsonc`) | — |
| Diseño | Figma `IA4V3rL5uczgNrKl1pREwU`, tokens y medidas en el repositorio | `design/` |

**Por qué así:**

- **Archivos estáticos**: no hay servidor propio que mantener. Las recetas no van en el build: llegan de Supabase, así que
  cambiar una receta **no** necesita publicar de nuevo.
- **Cloudflare y no Vercel**: el plan gratuito de Vercel es solo para uso no comercial.
- **Una tabla con JSONB** en vez de varias tablas: una receta se lee, se edita y se sincroniza entera (un `UPDATE` = un
  aviso de Realtime). La integridad se recupera con `CHECK` en la base. Detalle en `supabase/README.md`.
- **Dos clientes de Supabase**: el que lee es anónimo y sin sesión; el que escribe guarda la sesión del equipo. Si la
  sesión caduca, la barra sigue viendo recetas.

### Cómo viajan los datos

**Al abrir la app** (`web/lib/estado.tsx`, `web/lib/recetas.ts`):

1. Pinta al instante la copia guardada en la tablet (`localStorage`, clave `orbita:recetas:v2`).
2. Pide `select * from recetas order by orden` y guarda la respuesta como nueva copia.
3. Se suscribe a Realtime: cada `INSERT`, `UPDATE` o `DELETE` llega a todas las tablets sin recargar. Un aviso más viejo
   que lo que ya hay se descarta.
4. Si la red falla, sigue con la copia y reintenta cada 15 s.
5. Avisa al service worker de todas las fichas y fotos para que se puedan abrir sin red aunque nunca se hayan visitado.

Sin variables de entorno de Supabase, la app usa el seed empaquetado (`shared/seed/recetas.json`): sirve para desarrollar.

**Al guardar** (`web/lib/guardar.ts`):

1. Comprueba nombre repetido y si de verdad hay cambios (abrir y guardar sin tocar nada no escribe).
2. Comprueba la sesión del equipo; si no vale, vuelve a pedir el código.
3. Si hay foto nueva, la reduce a 1200 px, la sube al bucket con un nombre único y usa su URL pública.
4. **Editar**: `update … where id = … and actualizada_en = <la que se vio al abrir>`. Si no cambia ninguna fila, otra
   tablet llegó antes y se pregunta qué hacer («Ver la otra» / «Guardar la mía»).
5. **Crear**: `insert` con un `slug` libre y el `orden` al final. Si la respuesta se perdió y se repite, no duplica.
6. Todo pasa antes por `alinearVasos()` (`shared/vasos.ts`), que deja vasos y cantidades coherentes.

---

## 4. Qué hay en cada carpeta

```
OrbitaAppRecetas/
├─ README.md            Entrada rápida
├─ AGENTS.md            Reglas para una IA que trabaje aquí (CLAUDE.md la importa)
├─ docs/                Briefs, decisiones, contrato de datos, esta guía y el historial
│  └─ fuentes/          El PDF del menú real (la fuente de verdad de las recetas)
├─ shared/              Contrato de datos, compartido por web/ y supabase/
│  ├─ tipos.ts          Receta, Ingrediente…, cantidadPara(), medidaPara(), parametrosPara()
│  ├─ vasos.ts          Los 9 vasos, proponerVasos(), medidaEnVaso(), alinearVasos(), shots
│  ├─ database.types.ts Tipo Database para createClient<Database>()
│  └─ seed/recetas.json Las 65 recetas: fuente del seed (no de la base real)
├─ supabase/            Todo lo de la nube
│  ├─ migrations/       10 migraciones SQL, en orden de fecha
│  ├─ seed.sql          GENERADO desde shared/seed/recetas.json (no se edita a mano)
│  ├─ scripts/          validar-seed.ts, generar-seed.ts, probar-pglite.mjs y fixtures
│  └─ README.md         Modelo de datos, seguridad y pasos para crear el proyecto
├─ web/                 La app
│  ├─ app/              Rutas: / (catálogo), /receta/[slug], /nueva, /editar, not-found, manifest
│  ├─ components/       Catálogo, Ficha, vasos, formulario/, diálogos, hojas, avisos
│  ├─ lib/              Lógica sin interfaz: datos, caché, formulario, guardar, geometría de vasos
│  ├─ public/           sw.js (offline), _headers, iconos/, fotos/
│  ├─ pruebas/          npm test: 62 pruebas contra las migraciones reales en PGlite
│  ├─ scripts/          fotos.sh (copia y reduce fotos), iconos.mjs (genera iconos)
│  ├─ README.md         Detalle técnico del front
│  └─ AGENTS.md         Aviso de Next.js para agentes (lo regenera `next dev`)
├─ design/              Diseño por versiones: raíz = v1, v2/, v3/, v4/ (README, capturas, tokens)
├─ .claude/launch.json  Servidores para el panel de vista previa (3210 dev, 3211 build)
└─ respaldos/           NO está en git: copias de versiones anteriores de web/ y volcados de la base real
```

**Importante si clonas el repositorio:** no vienen `respaldos/` ni ningún `.env.local` (llevan claves y datos de la base
real; los excluye `.gitignore`). Pídelos a la usuaria si los necesitas, o crea tu propio `.env.local`
([sección 7](#7-ponerla-en-marcha)).

### Archivos clave del front

| Archivo | Qué hace |
|---|---|
| `web/lib/recetas.ts` | Fuentes de datos (seed o Supabase), cliente que lee, suscripción a Realtime |
| `web/lib/estado.tsx` | Contexto de recetas y filtros; arranque copia → red; reintentos |
| `web/lib/cache.ts` | Copia de las recetas en `localStorage` |
| `web/lib/equipo.ts` | Código del equipo y cliente que escribe (con tiempo límite por petición) |
| `web/lib/formulario.ts` | Todo el formulario sin interfaz: cada gesto es una función pura. Aquí se decide qué se guarda |
| `web/lib/guardar.ts` | Crear, editar, ocultar y subir fotos; nunca lanza, devuelve qué pasó |
| `web/lib/borrador.ts` | Borradores en la tablet |
| `web/lib/forma.ts` | Geometría de los 9 vasos (lee `design/v3/vasos.json`) y `vasosPorCompletar()` («Falta») |
| `web/lib/motor.ts` | Animación del vaso (chorro, onda, cambio de vaso), fuera de React |
| `web/lib/insumos.ts`, `capas.ts` | Qué capas, guías y medidas se dibujan; colores por insumo |
| `web/lib/despensa.ts` | Insumos que ofrece el formulario y sus cantidades usuales (solo de recetas visibles) |
| `web/lib/disposicion.ts` | Qué disposición toca según la ventana (celular, vertical, horizontal, baja, barra) |
| `web/lib/parejas.ts` | Empareja «Latte» con «Latte frío» por el nombre |
| `web/components/Ficha.tsx` | La ficha; elige entre solo insumos y completa |
| `web/components/formulario/Formulario.tsx` | El formulario a 1240 o más; `Adaptable.tsx` por debajo |
| `web/app/globals.css` | Tokens del diseño en `@theme` de Tailwind y los cortes `cel:`, `vertical:`, `horizontal:`, `baja:`, `chica:`, `ancha:` |

Los imports usan alias: `@/` (web), `@shared/` y `@design/` (en `web/tsconfig.json`). No hay copia de los tipos en
`web/`: se importan de `shared/`.

---

## 5. Los datos: una receta por dentro

El tipo completo está en [`shared/tipos.ts`](../shared/tipos.ts); cada cambio, fechado, en
[`contrato-datos.md`](contrato-datos.md). Lo esencial:

| Campo | Qué es |
|---|---|
| `slug` | Dirección: `/receta/latte-vainilla-frio`. Único, minúsculas y guiones |
| `nombre`, `categoria`, `temperatura` | Caliente y frío son **dos recetas**. `temperatura` es `null` en comida y extras |
| `vasos` | Ids de los vasos en que se sirve (de aquí y para llevar), en el orden del catálogo. `[]` = sin vaso |
| `ingredientes` | En **orden de servido** (el primero es lo primero que entra al vaso) |
| `ingredientes[].cantidades_por_vaso` | Cifra en cada vaso; `null` = en ese vaso no va |
| `ingredientes[].tipo_capa`, `variante` | Qué color tiene en el dibujo (leche, jarabe, espresso, licor, fruta, concentrado de chai/matcha/cacao/jamaica…) |
| `ingredientes[].medida` | Las palabras del menú cuando no hay cifra: «alargar», «pizca», «½» |
| `ingredientes[].opcion` | Insumos seguidos con el mismo valor son alternativas: se usa uno |
| `pasos`, `parametros` | `[]` y `{}` si el menú no los da (el menú real casi nunca los da) |
| `hielo_g`, `garnish`, `notas`, `alergenos` | Vacío = **sin dato**, no «no lleva» |
| `foto_url` | URL del bucket o ruta `/fotos/<slug>.jpg`; `""` = sin foto |
| `activa` | `false` = oculta. La API la devuelve igual (para que Realtime avise) y el front la filtra |
| `orden` | Posición en el catálogo |
| `actualizada_en` | La pone la base en cada cambio; sirve para detectar dos tablets a la vez |
| `servicio`, `vaso`, `tamanos_disponibles`, `rendimiento_base_oz`, `cantidades_por_tamano` | **Antiguos.** Se conservan porque los leían versiones anteriores; hoy manda `vasos` |

### Los tres estados de una cantidad en un vaso

En el formulario (`web/lib/formulario.ts`) no se pueden confundir:

- **Sin rellenar**: todavía nadie la puso. **No se puede guardar.**
- **No lleva**: en ese vaso no va ese insumo. Se guarda como `null`.
- **Sin cifra**: «alargar», «pizca» o solo el nombre. Vale para todos los vasos.

### Los vasos (`shared/vasos.ts`)

| id | Nombre | Servicio | Capacidad |
|---|---|---|---|
| `taza_espresso` | Taza de espresso | aquí | sin dato |
| `taza_5` | Taza de 5 oz | aquí | 5 oz |
| `taza_6_7` | Taza de 6-7 oz | aquí | 7 oz |
| `taza_8` | Taza de 8 oz | aquí | 8 oz |
| `vaso_largo` | Vaso largo | aquí | sin dato |
| `vaso_corto` | Vaso corto | aquí | sin dato |
| `llevar_12` | Vaso de 12 oz | llevar | 12 oz |
| `llevar_16` | Vaso de 16 oz | llevar | 16 oz |
| `llevar_32` | Vaso de 32 oz | llevar | 32 oz |

Para qué se usa cada uno: [`brief-anadir-recetas.md`](brief-anadir-recetas.md). La coctelería va siempre en los vasos
para llevar de 16 y 32 oz. Las formas dibujadas son **orientativas** (nadie ha comparado aún con los vasos reales).

### Secciones (`categoria`)

`espresso`, `cold_brew`, `chai`, `matcha_tes`, `limonadas`, `cocteleria`, `extras`, `comida`. Las antiguas `filtrado`,
`frio` y `sin_cafe` solo las usan recetas de ejemplo ocultas. Pink y dirty lemonade siguen en coctelería porque llevan
alcohol.

---

## 6. Reglas que no se rompen

Decididas por la usuaria o por el diseño aprobado. Si una tarea parece pedir lo contrario, pregunta antes.

1. **No inventar datos.** Si el menú no da una cantidad, un paso, un parámetro o un vaso, queda vacío o con las palabras
   del menú. Las dudas se anotan ([sección 13](#13-pendiente-y-dudas-abiertas)), no se resuelven por cuenta propia.
2. **Vacío es «sin dato».** La app nunca dice «Sin hielo», «Sin garnish» ni «Sin alérgenos». Con la lista de alérgenos
   vacía dice «Alérgenos sin revisar».
3. **Espresso solo en shots**: «1 shot sencillo» (1) o «1 shot doble» (2). Nunca ml ni g: la calibración cambia cada día.
   La base rechaza el espresso en ml.
4. **Para llevar ≠ tomar aquí.** Las cantidades para llevar son otras y aún no las hay. Donde falten, «Falta». Nunca se
   calculan ni se copian solas las de tomar aquí.
5. **La leche vegetal no va en el recetario.** Cualquier bebida con leche la admite y es un costo extra: no hay filtro,
   dato ni aviso de leches alternativas.
6. **Nunca se borra una receta**: se oculta (`activa = false`). La API no permite `delete`.
7. **La tablet de la barra no cambia.** Desde 1240 px de ancho, la app se ve igual que la v10, píxel a píxel. Lo
   adaptable solo cambia la disposición por debajo (y añade columnas por encima de 1280).
8. **El color dice categoría o insumo**, nada más, y nunca va solo: la categoría siempre está escrita.
9. **El código del equipo no se escribe en ningún sitio**: ni en el chat, ni en un archivo, ni se inventa. Lo crea la
   usuaria en el panel de Supabase.
10. **Nadie publica ni toca la base real sin el sí de la usuaria.** Eso incluye aplicar migraciones y volver a cargar el
    seed (que **borraría** lo que el equipo ha editado en la app).

---

## 7. Ponerla en marcha

### Requisitos

- Node 20 o superior para la app; **Node 24** para `npm test`; **Node 22.18 o superior** para los scripts `.ts` de
  `supabase/scripts/` (los ejecuta directamente).
- Para publicar: cuenta de Cloudflare (`npx wrangler login`).
- Para la base: el proyecto de Supabase `orbita-recetario` (acceso de la usuaria) o uno propio.

### Correrla en local

```bash
cd web
npm install
npm run dev
```

Abre <http://localhost:3000>. **Sin `.env.local`** usa las recetas del seed: no toca ninguna base.

**Con la base real**, crea `web/.env.local` (Supabase → Project Settings → API):

```
NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<clave anon o publishable>
```

Son públicas por diseño (van dentro de la app); la seguridad la ponen las políticas RLS. **Nunca** pongas la clave
`service_role` / *secret* en el front. Las `NEXT_PUBLIC_*` quedan dentro del build: después de cambiarlas, vuelve a
compilar.

**Para probar el formulario sin tocar la base real**, hay un Supabase de mentira con las migraciones de verdad:

```bash
cd web
node --import ./pruebas/alias.mjs pruebas/servidor.mjs 3199
```

```bash
cd web
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:3199 NEXT_PUBLIC_SUPABASE_ANON_KEY=falsa npm run dev
```

Su código del equipo es `codigo-de-prueba-1` (solo existe en ese servidor de prueba). Si compilas con esas variables,
vuelve a compilar sin ellas antes de publicar.

### Comandos

| Dónde | Comando | Para qué |
|---|---|---|
| `web/` | `npm run dev` | Desarrollo en <http://localhost:3000> (sin service worker) |
| `web/` | `npm run build` | Exporta la app a `out/` |
| `web/` | `npm start` | Sirve `out/` en <http://localhost:3211> con el simulador de Cloudflare (con offline) |
| `web/` | `npm test` | 62 pruebas de qué se guarda y qué no |
| `web/` | `npm run lint` | ESLint |
| `web/` | `sh scripts/fotos.sh` | Copia las fotos de `design/fotos/` reducidas a `public/fotos/` |
| `web/` | `node scripts/iconos.mjs` | Genera los iconos de la PWA |
| `web/` | `npm run build && npx wrangler deploy` | **Publica** (solo con el sí de la usuaria) |
| `supabase/scripts/` | `npm install`, luego `npm run validar` | Valida `shared/seed/recetas.json` contra el contrato |
| `supabase/scripts/` | `npm run seed` / `npm run seed:check` | Regenera `supabase/seed.sql` / comprueba que esté al día |
| `supabase/scripts/` | `npm run probar` | Migraciones + seed + RLS en PGlite, sin Docker |

En la app de escritorio de Claude, `.claude/launch.json` define dos vistas previas: `orbita-web` (desarrollo, puerto
3210) y `orbita-publicada` (build, puerto 3211).

### Crear la base desde cero

Está explicado paso a paso en [`supabase/README.md`](../supabase/README.md): crear el proyecto gratis, aplicar las
migraciones (`npx supabase@3 db push --remote` o pegándolas en orden en el SQL Editor), cargar el seed **solo en una base
vacía**, crear el usuario del equipo y conectarlo al front.

### Instalarla en una tablet

Abrir la URL publicada en Chrome, esperar a que cargue el catálogo entero una vez con conexión y, en el menú ⋮,
**Instalar app**. Recomendado: tiempo de pantalla largo, **Fijar aplicación** y brillo alto. Detalle en
[`web/README.md`](../web/README.md#instalarla-en-una-tablet-android).

---

## 8. Tareas frecuentes, paso a paso

### Cambiar una receta o añadir una nueva

**Desde la app**, con el código del equipo: **Editar** en la ficha o **+** en el catálogo. No hace falta programar ni
publicar. Es la forma normal desde el 2026-12-13.

### Cambiar datos de muchas recetas a la vez

1. Escribe una **migración nueva** en `supabase/migrations/` con fecha en el nombre
   (como `20261213130100_datos_vasos_y_shots.sql`). Que no pise lo que el equipo ya cambió desde la app.
2. Refleja el mismo cambio en `shared/seed/recetas.json` y regenera `supabase/seed.sql` (`npm run seed`), para que una base
   nueva quede igual.
3. Pruébala: `npm run probar` en `supabase/scripts/` y `npm test` en `web/`.
4. Antes de aplicarla a la base real: copia de seguridad (volcado en `respaldos/`) y el sí de la usuaria.

**No** vuelvas a cargar el seed en la base real: sobrescribe las recetas y borraría lo editado en la app.

### Cambiar el contrato de datos (un campo nuevo, un valor nuevo)

1. `shared/tipos.ts` (o `shared/vasos.ts`) y `shared/database.types.ts`.
2. Migración que amplíe la base de forma **aditiva**: las tablets con la versión anterior deben seguir funcionando.
3. Validación en `supabase/scripts/validar-seed.ts` si aplica, seed regenerado y pruebas.
4. Anótalo con fecha en [`contrato-datos.md`](contrato-datos.md).

### Añadir un vaso

1. Una línea en `VASOS` (`shared/vasos.ts`), en el sitio en que deba salir.
2. Su forma en `design/v3/vasos.mjs`, y `node design/v3/vasos.mjs` para regenerar `design/v3/vasos.json` (la app la
   importa tal cual).
3. Migración con `create or replace function public.vasos_admitidos()` y la lista **completa** de ids.
4. Aplica la migración **antes** de publicar la app. No quites ids que alguna receta use.

### Publicar una versión nueva de la app

1. `npm run lint`, `npm test` y `npm run build` sin errores. Comprueba en la vista previa la tablet a 1280×800.
2. Haz una copia de la `web/` publicada en `respaldos/web-vN-<fecha>/`.
3. Sube `VERSION` en `web/public/sw.js` (hoy `orbita-v11`): así las tablets descartan la caché anterior.
4. Con el sí de la usuaria: `npm run build && npx wrangler deploy` desde `web/`.

Las recetas no necesitan nada de esto: llegan por Realtime. Una receta **creada** después de publicar no tiene página
propia en el build; la pinta `app/not-found.tsx` con los datos sincronizados.

### Cambiar el código del equipo o cortar el acceso

- **Cambiar**: Supabase → Authentication → Users → el usuario `equipo@recetario.orbita` → nueva contraseña. Una tablet
  que ya había entrado puede seguir dentro.
- **Cortar ya** (tablet perdida, código filtrado): quitar al equipo de `public.encargados` (SQL en
  [`supabase/README.md`](../supabase/README.md#4--crear-el-código-del-equipo)). Deja de poder guardar al momento en todas
  las tablets; ver sigue funcionando.

### Volver a mostrar una receta eliminada

En el panel de Supabase, Table Editor → `recetas` → poner `activa` a `true`. Si es una de las de ejemplo, la base puede
rechazarla hasta corregirla (no cumplen las reglas de shots y tamaños).

### Fotos

Las sube el equipo desde el formulario (Más detalles → Foto). Las del seed (`/fotos/<slug>.jpg`) salen de
`design/fotos/` con `sh scripts/fotos.sh`. Las de ejemplo con vaso de plástico no se usan en «tomar aquí»
(`sirveFoto()`); las que sube el equipo se muestran siempre.

---

## 9. Seguridad

| Quién | Cómo entra | Recetas | Fotos |
|---|---|---|---|
| Cualquier tablet o navegador | clave anónima (rol `anon`) | leer todas | ver por URL pública |
| Usuario autenticado que no es encargado | sesión | leer | — |
| **Encargado** (fila en `public.encargados`), p. ej. el equipo | sesión con el código | crear, editar, ocultar | subir |

- RLS en `recetas`, `encargados` y el bucket. Además, a `anon` se le quitan los privilegios de escritura: aunque se borrara
  una política por error, la clave anónima no podría escribir.
- Nadie borra recetas por la API. `public.encargados` solo se edita desde el panel.
- El registro de usuarios nuevos está **desactivado** en Supabase: los usuarios se crean a mano.
- El correo del equipo es fijo y público; por eso el código debe tener al menos 10 caracteres con letras y números.

---

## 10. Sin conexión y actualizaciones

- **Recetas**: copia en `localStorage` con la hora. Al arrancar se pinta la copia y luego se pide la lista.
- **Páginas y fotos**: el service worker (`web/public/sw.js`) guarda los estáticos (primero caché), las páginas (primero
  red, si falla la copia) y las fotos. La app le pasa la lista de todas las fichas y fotos para guardarlas por adelantado.
- **Peticiones colgadas**: con wifi pero sin internet, cada petición se corta a los 15 s (60 s las fotos).
- **Al guardar sin red**: se avisa y el borrador queda en la tablet.
- **Versión nueva de la app**: al cambiar `VERSION` en `sw.js`, el service worker nuevo borra las cachés viejas.
- **Cloudflare**: `public/_headers` impide guardar `sw.js` en caché y deja los estáticos con hash un año.

---

## 11. Diseño

Archivo de Figma: <https://www.figma.com/design/IA4V3rL5uczgNrKl1pREwU>. Cada versión tiene su carpeta con medidas,
capturas y lo que se decidió. **Manda la más reciente; donde la app y Figma difieren en medidas de la v2, manda la app.**

| Versión | Carpeta | Qué trae | Estado |
|---|---|---|---|
| v1 | `design/` (raíz) | Primer diseño: tablet 1280×800, Archivo, paleta clara, diagrama del vaso | Sustituida |
| v2 | `design/v2/` | Refinamiento tras la revisión ([`revision-diseno-v2.md`](revision-diseno-v2.md)), **Hanken Grotesk**, **colores oscuros** y el **menú real** (pantallas 15–27) | Aprobada, en la app |
| v3 | `design/v3/` | Añadir y editar recetas: los 9 vasos (`vasos.json`), formulario, movimiento (`movimiento.html`) | En la app |
| v4 | `design/v4/` | Adaptable: celular, tablet vertical, ordenador | En la app (v11) |

Lo esencial:

- **Colores oscuros** desde el 2026-12-12. Los tokens dicen el papel, no el color: `porcelana` es el fondo, `superficie`
  lo de encima, `tostado` el texto. Están en `web/app/globals.css`, que vacía la paleta de Tailwind: una clase como
  `bg-red-500` no compila.
- **Letra**: Hanken Grotesk (por cómo se distinguen las cifras a distancia), cifras tabulares.
- **Áreas táctiles**: 56 dp en la barra, 48 en celular.
- **Movimiento**: servir la bebida (chorro, capa que sube, onda) y cambiar de vaso. Con `prefers-reduced-motion`, nada de
  eso.
- **Cortes de pantalla** (v4): celular < 600; media vertical, horizontal y horizontal baja entre 600 y 1239; barra desde
  1240.

---

## 12. Pruebas

- **`npm test`** (en `web/`): 62 pruebas, todas en verde el 2026-12-17. Usan las **migraciones reales** aplicadas a un
  Postgres en memoria (PGlite) y un Supabase de mentira (`web/pruebas/servidor.mjs`). Nada sale del ordenador. Cubren:
  abrir y guardar sin cambios, que editar no pierda lo oculto, coctelería de 16 y 32 oz, para llevar y «Falta», shots,
  permisos, dos tablets a la vez, nombre repetido, crear, editar, ocultar, sin red, sesión caducada y fotos.
- **`npm run probar`** (en `supabase/scripts/`): migraciones, seed y RLS sobre PGlite, también sobre una base con los
  datos de fechas anteriores (`fixtures/`).
- **`npm run lint`**: limpio el 2026-12-17.
- **A mano, en la vista previa**: la tablet a 1280×800 debe quedar igual que la v10; y los tamaños de referencia de la v4
  (360×740, 390×844, 844×390, 800×1280, 1024×768, 1440×900, 1920×1080).

**No comprobado todavía en aparatos reales:** un celular Android (zonas seguras, teclado, giro) y la velocidad de las
animaciones en la tablet. La entrega de Realtime en el navegador y la subida de fotos a Storage no tienen prueba
automática: las pruebas usan un Supabase de mentira.

---

## 13. Pendiente y dudas abiertas

### Lo que falta para que el recetario esté completo

- **Cantidades para llevar**: faltan todas. Las pondrá el equipo desde la app («Poner cantidades»).
- **Vasos reales**: comparar las nueve formas dibujadas con fotos de los vasos del local, y saber la capacidad de la taza
  de espresso, el vaso largo y el vaso corto.
- **Alérgenos**: solo se marcó lo evidente por el nombre. Alguien tiene que revisarlos de verdad. La lista de seis
  alérgenos que ofrece el formulario es una propuesta del diseño, sin confirmar.
- **Fotos reales**: pocas bebidas tienen una foto que sirva.
- **Carajillo**: sin vaso hasta saber si es de 12 o 16 oz.

### Dudas del menú para la usuaria

Lista completa y numerada en [`menu-anticafe.md`](menu-anticafe.md#dudas-para-la-usuaria-no-resolver-por-cuenta-propia).
Las principales: cuánto espresso lleva el cortado; si el matcha es polvo puro o mezcla; qué es el «ginger tonic» y a qué
corresponde cada ½; las unidades de la mezcalita maracuyá; cuánto hielo llevan las frías; si fig y cítricos se pesan de
verdad; el chocolate syrup incompleto; y si el flat white y el chocolate caliente se miden antes de texturizar (llenan la
taza justa).

### Decisiones de diseño por validar con baristas

- Hay dos «Frío»: la sección antigua y el filtro de temperatura.
- Una tablet olvidada en «Para llevar», ¿debería volver sola a «Tomar aquí»?
- «Matcha y tés» incluye chocolate: puede costar encontrarlo.
- La «pregunta al cliente» se reconoce por el texto de la nota; un campo propio en los datos sería más seguro.

---

## 14. Cómo se trabaja en este proyecto

El proyecto se ha hecho con varias sesiones de IA coordinadas, cada una con su carpeta, y la usuaria decide:

| Papel | Carpeta | Entrega |
|---|---|---|
| Diseño | `design/` | Pantallas en Figma, capturas y medidas en `design/vN/README.md` |
| Datos | `supabase/`, `shared/` | Contrato, migraciones, seed y validación |
| Front | `web/` | La app |
| Coordinación | `docs/` | Briefs, revisión, publicar y aplicar migraciones con el sí de la usuaria |

Cómo se ha trabajado, y conviene seguir así:

1. Cada encargo nuevo empieza con un **brief** en `docs/` (qué pidió la usuaria, con sus palabras, y las reglas).
2. Diseño lo dibuja en Figma y lo documenta en `design/vN/`. Datos amplía el contrato de forma aditiva. Front lo construye.
3. Antes de publicar: pruebas, comparación de capturas y **copia en `respaldos/`** de la versión anterior y de la base.
4. Lo que es un supuesto se dice como supuesto; lo que no se sabe, se pregunta.
5. Los documentos se escriben en español, con frases cortas y sin jerga cuando no hace falta.

Reglas para una IA que continúe el trabajo: [`AGENTS.md`](../AGENTS.md).

---

## 15. Glosario

| Término | Significado |
|---|---|
| **Anticafé** | El tipo de local de la usuaria. El menú en PDF es para tomar ahí |
| **Barra** | La tablet de trabajo en horizontal; también la disposición desde 1240 px |
| **Borrador** | Receta a medias guardada en la tablet (`localStorage`) |
| **Código del equipo** | Contraseña del usuario compartido `equipo@recetario.orbita`; permite escribir |
| **Contrato de datos** | `shared/tipos.ts` y `shared/vasos.ts`: la forma de una receta que comparten base y app |
| **Despensa** | Panel del formulario con los insumos que se pueden echar al vaso |
| **Encargado** | Usuario de Supabase que está en `public.encargados`: puede escribir |
| **Estante** | Fila de vasos del formulario para elegir en qué se sirve |
| **Falta** | Lo que dice la ficha donde aún no hay cantidades para un vaso |
| **Ficha** | La pantalla de una receta |
| **Insumo** | Ingrediente de una receta |
| **Oculta** | Receta con `activa = false`: no se ve en ninguna tablet, pero sigue en la base |
| **Pareja** | La misma bebida en la otra temperatura (latte / latte frío) |
| **PWA** | App web instalable desde Chrome, que funciona a pantalla completa y sin conexión |
| **Realtime** | Servicio de Supabase que avisa a todas las tablets de cada cambio |
| **RLS** | *Row Level Security*: reglas de la base que dicen quién lee y quién escribe |
| **Respaldo** | Copia en `respaldos/` (fuera de git) de una versión o de la base |
| **Seed** | Las 65 recetas iniciales (`shared/seed/recetas.json` → `supabase/seed.sql`). Solo para bases vacías |
| **Servicio** | Tomar aquí o para llevar. Lo decide el vaso |
| **Shot** | Unidad del espresso: 1 = sencillo, 2 = doble |
| **Slug** | Parte de la dirección de una receta: `latte-vainilla-frio` |
| **Tomar aquí / Para llevar** | Los dos servicios, con cantidades distintas |
| **vN** | Versión de la app publicada (`VERSION` en `sw.js`) o del diseño (`design/vN/`). No coinciden: la app va por la v11 y el diseño por la v4 |

---

## 16. Mapa de documentos

| Documento | Para qué leerlo |
|---|---|
| [`../README.md`](../README.md) | Entrada rápida |
| [`historial.md`](historial.md) | Qué se ha hecho, fecha por fecha, y en qué estado está todo |
| [`../AGENTS.md`](../AGENTS.md) | Reglas para una IA |
| [`menu-anticafe.md`](menu-anticafe.md) | Cómo se pasó el menú real y las dudas para la usuaria |
| [`contrato-datos.md`](contrato-datos.md) | Cada cambio del contrato de datos, con fecha |
| [`brief-diseno.md`](brief-diseno.md) | El brief original del diseño y sus cambios |
| [`revision-diseno-v2.md`](revision-diseno-v2.md) | La auditoría que dio pie a la v2 |
| [`brief-anadir-recetas.md`](brief-anadir-recetas.md) | El encargo de añadir y editar recetas: vasos, shots, código, formulario |
| [`brief-adaptable.md`](brief-adaptable.md) | El encargo de que se adapte a cualquier pantalla |
| [`../supabase/README.md`](../supabase/README.md) | Base de datos: modelo, seguridad, crear el proyecto, código del equipo |
| [`../web/README.md`](../web/README.md) | Front: correr, conectar, publicar, instalar, estructura y decisiones |
| [`../design/v2/README.md`](../design/v2/README.md), [`v3`](../design/v3/README.md), [`v4`](../design/v4/README.md) | Medidas y decisiones de cada versión del diseño |
