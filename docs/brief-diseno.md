# Órbita · Recetario de barra — Brief de diseño

Documento compartido por las tres sesiones (diseño, datos, front). Si algo cambia, lo actualiza
solo la sesión de diseño y lo anota al final en "Cambios".

## Qué es

Una app para tablets Android (en horizontal, ~1280×800 dp, montadas en la barra) con todas las
recetas de bebidas de la cafetería Órbita. La usan baristas con prisa, a veces con las manos
mojadas, a ~60–90 cm de la pantalla y con luz variable.

**Trabajo principal:** encontrar una bebida en menos de 3 segundos y seguirla mientras se prepara,
con cantidades exactas para el tamaño pedido, para que el sabor sea siempre el mismo.

## Paleta

El color de categoría es **información**, no decoración: aparece en filtros, borde de tarjeta y en
el diagrama del vaso. Nada más lleva color.

| Token            | Hex       | Uso |
|------------------|-----------|-----|
| `porcelana`      | `#ECEFEC` | Fondo de la app (gris frío de taza de porcelana, no crema) |
| `superficie`     | `#FFFFFF` | Tarjetas, paneles de la ficha |
| `tostado`        | `#2A1C15` | Texto principal (marrón de tueste oscuro) |
| `acero`          | `#646B69` | Texto secundario, iconos, bordes (acero de la máquina) |
| `linea`          | `#D5DAD7` | Bordes y separadores |
| `cat-espresso`   | `#B8701F` | Categoría espresso (crema) |
| `cat-filtrado`   | `#9A3A30` | Categoría filtrado (cereza de café) |
| `cat-frio`       | `#2C72A0` | Categoría frío (hielo) |
| `cat-sin-cafe`   | `#5F7F32` | Categoría sin café (matcha) |

Cada color de categoría tiene un tinte claro (≈12 % sobre `superficie`) para fondos de chip
seleccionado. Todos los textos deben pasar WCAG AA sobre su fondo.

## Tipografía

Una sola familia: **Archivo** (Google Fonts, variable con eje de ancho `wdth` 62–125 y peso).
El ancho es el recurso expresivo, como la tinta estampada en sacos de café.

| Rol                         | Ajuste                                         | Tamaño (dp) |
|-----------------------------|------------------------------------------------|-------------|
| Nombre de bebida en ficha   | Archivo wdth 125, peso 800                      | 44 / 48 lh  |
| Títulos de sección          | Archivo wdth 112, peso 700                      | 24 / 30     |
| Nombre en tarjeta           | Archivo wdth 112, peso 700                      | 22 / 26     |
| Cantidades (ml, g, s, °C)   | Archivo wdth 100, peso 700, `tabular-nums`      | 32 / 36     |
| Cuerpo y pasos              | Archivo wdth 100, peso 450                      | 19 / 28     |
| Secundario / unidades       | Archivo wdth 100, peso 500, color `acero`       | 16 / 22     |

Reglas: nada en mayúsculas sostenidas, sin etiquetas decorativas encima de los títulos, frase en
minúscula ("Montaje", no "MONTAJE"). Los números siempre tabulares para que las columnas cuadren.

## Pantallas y layout

Alineación a la izquierda en todo. Áreas táctiles de 56 dp como mínimo (64 dp en los controles de
tamaño y categoría). Márgenes de 32 dp, cuadrícula de 12 columnas con gutter de 24 dp.

### 1. Inicio / catálogo

```
┌──────────┬───────────────────────────────────────────────────────────┐
│ Órbita   │ [ Buscar bebida…                    ]  [Caliente][Frío]   │
│          ├───────────────────────────────────────────────────────────┤
│ Todas    │ ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐               │
│▌Espresso │ │  foto  │ │  foto  │ │  foto  │ │  foto  │               │
│ Filtrado │ │  4:5   │ │        │ │        │ │        │               │
│ Frío     │ ├────────┤ ├────────┤ ├────────┤ ├────────┤               │
│ Sin café │ │Latte   │ │Flat    │ │Cold    │ │Chai    │               │
│          │ │8·12·16 │ │white 8 │ │brew 16 │ │latte   │               │
│          │ └────────┘ └────────┘ └────────┘ └────────┘               │
└──────────┴───────────────────────────────────────────────────────────┘
```
- Riel izquierdo de categorías (vertical, 64 dp por fila, barra de color de la categoría activa).
- Búsqueda arriba, filtros rápidos (temperatura, tipo de leche) como chips grandes.
- Cuadrícula de 4 columnas; la foto domina (4:5), debajo nombre y tamaños disponibles.
- La tarjeta lleva un filo de 4 dp con el color de su categoría. Sin sombras genéricas: borde `linea`.

### 2. Ficha de bebida (la pantalla importante)

```
┌──────────────────────────────────────────────────────────────────────┐
│ ‹ Volver     Latte vainilla                 [ 8 oz ][12 oz][16 oz ]  │
├───────────────────┬───────────────────────────┬──────────────────────┤
│                   │ Montaje                   │ Parámetros           │
│   FOTO GRANDE     │  ┌─────┐ 4  Doble espresso│ Ratio      1:2       │
│   del resultado   │  │▓▓▓▓▓│    36 g          │ Dosis      18 g      │
│                   │  │░░░░░│ 3  Leche entera  │ Extracción 28 s      │
│ Vaso: 16 oz PET   │  │░░░░░│    180 ml        │ Texturizado 62 °C    │
│ Hielo: 150 g      │  │·:·:·│ 2  Hielo  150 g  │──────────────────────│
│ Garnish: —        │  │█████│ 1  Jarabe 20 ml  │ Pasos                │
│                   │  └─────┘                  │ 1. …  2. …  3. …     │
└───────────────────┴───────────────────────────┴──────────────────────┘
```
- **Elemento memorable: el diagrama del vaso.** Un corte lateral del vaso con las capas apiladas
  de abajo arriba en el orden real de servido, cada capa con el alto proporcional a su volumen y
  tintada según el insumo (jarabe, hielo, leche, espresso, agua, espuma). A su lado, la lista
  numerada de insumos en orden de servido (aquí la numeración sí es una secuencia real), con la
  cantidad grande y la unidad en `acero`.
- Selector de tamaño (8/12/16 oz) fijo arriba a la derecha. Al cambiarlo, las cantidades se
  reescalan y las capas del vaso se redimensionan: **es la única animación de la app** (≈240 ms,
  ease-out; desactivada con `prefers-reduced-motion`).
- Columna izquierda: foto grande del resultado montado + tipo de vaso, hielo y garnish.
- Columna derecha: parámetros técnicos (ratio, dosis, rendimiento, tiempo de extracción,
  temperatura de agua o de texturizado, molienda) y los pasos.
- La pantalla se mantiene encendida mientras la ficha está abierta (Wake Lock).

### 3. Estados

- Sin resultados de búsqueda: "No hay bebidas con «xyz». Prueba con otro nombre o quita los
  filtros." + botón "Quitar filtros".
- Sin conexión: la app sigue con la última copia guardada y muestra una franja discreta
  "Sin conexión · mostrando recetas guardadas a las 14:05".
- Cargando: esqueletos con la forma de las tarjetas, sin spinners.

## Principios

1. Se lee a un brazo de distancia: números grandes, contraste alto, nada pequeño que importe.
2. Los números van primero: cantidad antes que nombre del insumo cuando se escanea.
3. El color solo dice la categoría y el insumo; todo lo demás es neutro.
4. Un toque para cada cosa importante: categoría, tamaño, volver.
5. Cero decoración: sin degradados, sin sombras suaves en todo, sin iconos de relleno.

## Decisiones descartadas (y por qué)

- Modo oscuro por defecto: brillo y huellas en la barra, y es la estética genérica de "app oscura
  con acento". Se puede añadir más adelante como opción.
- Serif de display (tipo Fraunces) sobre crema: es el cliché de "cafetería artesanal" y se lee peor
  a distancia en una tablet.
- Tarjetas idénticas con sombra para todo: la ficha usa columnas y bordes, no cajas flotantes.

## Cambios

_(La sesión de diseño anota aquí cualquier ajuste respecto a este brief.)_

**2026-12-11 · Diseño en Figma** (detalle en `design/README.md` y `design/tokens.json`)

Color
- Los colores de categoría **no llevan texto nunca**: `cat-espresso` (3,9:1 sobre superficie) y `cat-sin-cafe`
  (4,0:1 sobre porcelana) no pasan AA como texto. Van solo en barras, filos, muestras y en el vaso (≥3:1 para
  gráficos). Los nombres de categoría siempre en `tostado`.
- Tintes de categoría fijados al 12 %: espresso `#F6EEE4`, filtrado `#F3E7E6`, frío `#E6EEF4`, sin café `#ECF0E6`.
- Token nuevo `borde-control` `#828986` para el borde de controles (3,6:1 sobre superficie, 3,1:1 sobre porcelana):
  `linea` (1,4:1) no basta para que un control se vea.
- Colores de capa: jarabe `#C8892E`, hielo `#E3F0F6`, leche `#EEE6D8`, espuma `#FAF7F1`, espresso `#4B2B1A`,
  café filtrado `#8A4A2B`, agua `#BFDCEB`, concentrado `#B8864F`, más dos variantes de concentrado (matcha
  `#7C9A3D`, cacao `#5A3524`), porque un matcha marrón engaña. El contrato no distingue el tipo de concentrado:
  de momento se elige por el nombre del ingrediente (ver nota para datos abajo).

Tipografía
- Estilos añadidos: **Marca** (wdth 125 · 800 · 28/32), **Control** (wdth 100 · 600 · 20/24, para riel, chips,
  botones y búsqueda) y **Cuerpo/Fuerte** (wdth 100 · 700 · 19/28, valores como «PET 12 oz», números de paso y de capa).
- El selector de tamaño usa Sección/Título (24, wdth 112) para que «12 oz» se lea a distancia.
- `tabular-nums` se aplica en código: la API de Figma no deja fijar rasgos OpenType.

Layout
- Catálogo: riel de 228 dp y contenido con márgenes de 32 → tarjetas de **229 dp** (foto 229×286, 4:5) en 4 columnas.
  Caben una fila y media; la cuadrícula se desplaza.
- Ficha: las columnas pasan de 3/5/4 a **256 / 540 / resto (≈420) dp** dentro de un único panel con separadores.
  El vaso y la lista de insumos no cabían en 5 columnas. Encabezado de 88 dp; la meta bajo el nombre muestra
  categoría y alérgenos («Frío · Contiene leche»).
- La lista de insumos sigue el boceto: de arriba abajo 4→1, en espejo del vaso, con la muestra de color de cada
  capa junto al número.

Diagrama del vaso
- Una variante por tamaño (PET 12/16, cerámica 8/12/16) con **la misma escala px/ml por tipo de vaso** (PET 0,698,
  cerámica 0,552). Así, al pasar de 12 a 16 oz, el vaso crece y las capas también.
- Alto mínimo visual de capa: 24 dp, para que el número se lea (el jarabe real mide menos).
- El diagrama es esquemático: el hielo se dibuja como su propia capa (≈1,08 ml/g) aunque en el vaso real la leche
  rodea el hielo.
- Garnish y «otro» (p. ej. café molido en un V60) aparecen en la lista pero no en el vaso. En el V60, la única
  capa del vaso es el café filtrado resultante (≈ 320 ml).

Estados y componentes
- Tamaño no disponible: estado propio en el selector (porcelana, acero, borde discontinuo y tachado).
- Esqueletos estáticos, sin brillo animado, para mantener una sola animación.
- La franja sin conexión es neutra (fondo `linea`, texto tostado, 48 dp), sin color de alerta.
- Sin resultados: además de «Quitar filtros», un botón «Borrar búsqueda» y una línea con el filtro activo.
- El botón de borrar dentro de la búsqueda mide 56 dp.

Contenido
- Los **pasos no llevan cantidades** («Vierte el jarabe en el fondo del vaso»): los pasos son texto libre y no se
  reescalan con el tamaño. Las cantidades viven solo en los insumos.
- Fotos generadas con la IA de Figma (16 bebidas, mismo encuadre y fondo); están en `design/fotos/`.

Pendiente o para otras sesiones
- **Datos**: hace falta poder distinguir el concentrado de chai, matcha o chocolate (p. ej. un campo opcional
  `tono_capa` en `Ingrediente`). Hasta entonces, el front decide por el nombre del ingrediente.
- Hay dos «Frío»: la categoría del riel y el chip de temperatura. Se mantiene como pide el brief, pero conviene
  validarlo con baristas; una alternativa es rotular el chip «Con hielo».

### 2026-12-12 · tono del cacao
- Capa de cacao: de `#5A3524` a `#9A6658`. En el mocha va pegada al espresso (`#4B2B1A`) y parecían una sola capa
  (contraste entre ambas de 1,2:1; ahora 2,7:1). El número blanco sobre la capa cumple AA (4,8:1).
  Cambiado en `web/` y en `design/tokens.json`; también en la variable
  `capa/concentrado-cacao` del archivo de Figma y en su hoja de Fundamentos.

### 2026-12-12 · Figma al día con la app
Aquí manda la app; medidas tomadas de `web/components/Ficha.tsx` a 1280×800.
- **Parámetros en dos columnas** en las cuatro fichas: etiquetas a 16/22, números a 32/34 tabulares, filas de 35 dp y
  20 dp entre columnas. En una sola columna, los pasos de las recetas reales no cabían. En filtrados el orden es Dosis y
  Agua vertida, Ratio y Rendimiento, Agua y Tiempo total, y Molienda al final. Los pasos siguen en 19/28, con 6 dp
  entre ellos (antes 10).
- **Dosis y rendimiento** separados: Dosis es el café molido (latte de vainilla frío: 18 g en 12 oz, 27 g en 16 oz) y
  Rendimiento el líquido extraído (36 y 54 g). Todos los valores de Parámetros salen de `shared/seed/recetas.json`.
- Encabezado de la ficha de **92 dp** (sustituye a los 88 anotados el 2026-12-11) y margen inferior del panel de
  **16 dp** (antes 32).
- Estilo de texto nuevo, **Cantidad/Compacta** (32/34), y variantes Media y Entera en Fila de parámetro.

### 2026-12-12 · Contenido real en las fichas del Figma
- Las cuatro fichas (latte vainilla frío en 12 y 16 oz, V60 y chai latte) llevan el contenido de
  `shared/seed/recetas.json`: nombre, insumos con sus notas, pasos, notas y datos junto a la foto. Ya no hay cifras de
  ejemplo ni contradicciones entre Parámetros, insumos y pasos.
- V60: un solo insumo (280 ml de café filtrado) y 7 pasos, que caben a 1280×800 en 19/28. Se quita el dato «Café»,
  que no existe en la receta.
- Capas del vaso recalculadas con la regla de la app: volumen × px/ml, mínimo 24 dp; si no caben en el vaso, se
  reducen en proporción las que pasan de 24 (ocurre en el latte, en los dos tamaños).
- El nombre pasa a «Latte vainilla frío» en fichas, catálogo, sin conexión y Fundamentos. En el catálogo se corrigen
  los tamaños de Matcha latte (12 · 16 oz), Chemex (16 oz) y Chocolate caliente (8 · 12 · 16 oz).
- En el catálogo, «Espresso tónico» pasa a «Espresso tonic» y «AeroPress» a «Aeropress», como en las recetas. La tarjeta
  de muestra del componente dice también «Latte vainilla frío».
