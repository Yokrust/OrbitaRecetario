# Órbita · Adaptable a cualquier pantalla (diseño v4)

Pedido y reglas: `docs/brief-adaptable.md`. Mismos colores, letra, vasos y movimiento que la v10 publicada. Solo cambia la
disposición. Medidas en px CSS.

- Figma: https://www.figma.com/design/IA4V3rL5uczgNrKl1pREwU, página **Adaptable v4**.
- Vasos: `design/v3/vasos.json`. Movimiento: `design/v3/README.md`. Formulario a 1280×800: `design/v3/`.

## La regla que manda

**Desde 1240 de ancho no cambia nada de la v10.** Lo de abajo solo se aplica por debajo de 1240, salvo lo que la sección
«Ordenador» añade por encima de 1280 (más columnas en el catálogo y una despensa más ancha). A 1280×800, píxel a píxel, la v10.

## Cortes

| Disposición | Cuándo | Referencias |
|---|---|---|
| **Celular** | ancho < 600 | 360×740, 390×844 |
| **Media vertical** | 600 ≤ ancho < 1240 y alto > ancho | 800×1280 |
| **Media horizontal** | 600 ≤ ancho < 1240 y alto ≤ ancho | 1024×768 |
| **Media horizontal baja** | lo mismo, con alto < 560 | 844×390 |
| **Barra** | ancho ≥ 1240 | 1280×800 (v10), 1440×900, 1920×1080 |

Se decide por el tamaño de la ventana (`width` y `height` en media queries o `matchMedia`), no por el tipo de aparato. Al
girar, se recoloca sin recargar y conserva lo escrito, el insumo elegido y la posición.

- Márgenes laterales: 16 en celular, 24 en media horizontal baja y 32 en las demás.
- Controles de 48 de alto por debajo de 1240 y de 56 en la barra. En los de dos posiciones, el toque es la mitad del control
  completo (48 o más), aunque el fondo resaltado mida 40.
- Letra: la de la v10. Solo hay dos estilos nuevos:
  - `v4/Nombre compacto`, 28/32, peso 500, −1,5 %: nombre de la bebida en celular y en media horizontal baja.
  - `v4/Pequeño`, 14/18: solo el nombre corto de los vasos del estante en celular. Es el mínimo.
- Zonas seguras: `env(safe-area-inset-*)` se suma a los márgenes. En celular, la barra inferior fija (despensa, ajuste,
  avisos) añade el `bottom`; en horizontal, la muesca se suma al margen de ese lado.
- `manifest`: `orientation: "any"`.

## Cómo pasa cada zona

| Zona | Celular | Media vertical | Media horizontal | Media horizontal baja | Barra |
|---|---|---|---|---|---|
| **Secciones** | Botón «Todas 56 ⌄» que abre una hoja desde abajo (filas de 52, estado de las recetas al final) | Fichas de sección en filas, bajo el buscador (2 filas a 800) | Riel de 216 a la izquierda | Botón «Todas 56 ⌄» que abre una hoja lateral de 320, a la izquierda | Riel de 216 (v10) |
| **Tarjetas** | 2 columnas, hueco 12 | 3 columnas, hueco 24 | 3 columnas de 232 a 1024 | 4 columnas, hueco 12 | Columnas de 232 a 272; caben las que quepan (4 a 1280 y a 1440, 6 a 1920) |
| **Vaso y guías** (ficha) | Vaso a la izquierda, 50 % del ancho; cantidades de 40 a la derecha; filas de 84 (104 si algún nombre pasa de 16 letras) | Vaso de hasta 380 de ancho; cantidades de 56 como la barra; filas de 112 | Columna de 688 como la barra, a la derecha de una lateral de 240 | Vaso de 200 de ancho, a la derecha de una lateral de 248; cantidades de 40, filas de 72, sin salir de la pantalla | v10 |
| **Despensa** (formulario) | Barra fija abajo, «Añadir insumo» (48). Abre una hoja que llega hasta y 64 | Panel a todo el ancho bajo el estante: ajuste (352) a la izquierda e insumos (2 columnas) a la derecha | Columna derecha de 400 | Columna derecha de 360, que se desplaza | Columna derecha desde x 848; 3 columnas de insumos si mide 560 o más |
| **Ajuste** | Hoja inferior al elegir una fila; con el teclado propio crece hasta tapar el estante | Dentro de la despensa | Arriba de la despensa | Arriba de la despensa | v10 |
| **Estante** | Dos filas, «Tomar aquí» (6) y «Para llevar» (3); huecos de (ancho − 52) / 6 × 76 | Una fila de 9, huecos de 80×96, paso 84 | Una fila bajo el vaso | Botón «Vaso corto ⌄» junto al título: abre el estante en un panel | v10, anclado abajo si la ventana es más alta |
| **Editar y Eliminar** | Al final de la ficha, en una fila de dos botones de 48 a medias | Abajo a la izquierda, 118 y 130 × 56 | Al final de la lateral | Al final de la lateral (se desplaza) | v10 |
| **Faltan cantidades** | Bajo «Cantidades para llevar», antes del vaso, a todo el ancho | A todo el ancho, en una franja con el botón a la derecha | En la columna derecha | En la lateral, bajo el vaso | Columna derecha (v10) |
| **Avisos** | Abajo, a todo el ancho menos 16 por lado, sobre la zona segura; «Deshacer» de 116×48 | Abajo a la derecha, 360 | Abajo a la derecha, 360 | Abajo a la derecha, 360 | v10 |
| **Diálogos** | Arriba, en y 40, ancho − 32: el teclado no los tapa | Centrados, 560 | Centrados, 560 | Arriba, en y 16 | v10 |

### Ficha en celular (de arriba abajo)

1. Volver (48) y Caliente / Frío (184×48), en y 32.
2. Nombre (`v4/Nombre compacto`, a todo el ancho; 41 letras caben en dos líneas a 360) y, debajo, categoría y alérgenos.
3. Tomar aquí / Para llevar, a todo el ancho, 48.
4. «Cantidades para tomar aquí» o «para llevar». Si faltan, la tarjeta, que lleva a «Poner cantidades».
5. **El vaso con sus cantidades.** Es lo primero que se ve al abrir con hasta cuatro insumos, sin desplazar.
6. Vaso, foto (proporción 1,6:1), Preparación y notas, Editar y Eliminar.

### Formulario en celular

- Arriba, fijos: Salir (48), «Bebida / Detalles» y Guardar (104×48).
- Desplazable: nombre, sección (a todo el ancho), Caliente / Frío (a todo el ancho), vaso con sus filas, estante.
- Filas de **dos líneas**: cantidad (`medida` 28) arriba y nombre (16, peso 500) debajo, 64 de alto (82 si algún nombre pasa
  de 16 letras). Nunca se pisan.
- Abajo, fija: «Añadir insumo». Al tocarla se abre la despensa a pantalla casi completa con el buscador enfocado. Al tocar un
  insumo, la hoja se cierra, el contenido se desplaza hasta el vaso y **cae el chorro** (el momento de la v3). Después queda
  abierta la hoja del ajuste.
- Elegir una fila abre el ajuste y desplaza la fila hasta quedar por encima de la hoja.
- El teclado propio de cifras va dentro de la hoja del ajuste, con teclas de 48.

### Teclado de Android

- Celular vertical: tapa desde y 404 a 360×740 y desde y 464 a 390×844.
- Nombre: está arriba y no se mueve (pantalla 66).
- Buscador de insumos: la hoja sube hasta y 64, con el buscador en y 140 y cuatro resultados y «Crear» visibles (pantalla 59).
- Código del equipo: diálogo arriba (pantalla 61).
- En horizontal (844×390) solo quedan unos 160 de alto: el campo enfocado se coloca arriba y la despensa se desplaza hasta él.
- Las cifras nunca abren el teclado del sistema.

### Ordenador

- Por encima de 1240, la disposición de la barra. Lo único que crece con la ventana:
  - el número de columnas del catálogo;
  - la tercera columna de la ficha;
  - la despensa del formulario.
- Ancho máximo del contenido de ficha y formulario: 1600, centrado. Las cantidades no se alejan del vaso porque la columna
  del vaso mide siempre 688.
- Si el alto es menor de 760, la ficha se desplaza en vertical; el formulario mantiene el estante pegado abajo.
- Ratón: `:hover` con el fondo de `pulsado` al 60 %. Foco visible como en la v10.
- Teclado:
  - Escape cierra hojas, diálogos y el teclado propio.
  - Enter en el buscador echa el primer resultado, o crea el insumo si no hay ninguno.
  - Con una fila elegida, ↑ y ↓ cambian de fila y + y − ajustan la cantidad.
  - Las cifras se pueden escribir directamente.

## Pantallas

| | Node id | Captura |
|---|---|---|
| 51 Celular · Catálogo | `76:1957` | [51](capturas/51-celular-catalogo.png) |
| 52 Celular · Ficha, tomar aquí | `76:2026` | [52](capturas/52-celular-ficha-aqui.png) |
| 53 Celular · Ficha, para llevar con «Falta» | `76:2124` | [53](capturas/53-celular-ficha-llevar-falta.png) |
| 54 Celular · Ficha de comida | `76:2176` | [54](capturas/54-celular-ficha-comida.png) |
| 55 Celular · Formulario vacío | `77:2092` | [55](capturas/55-celular-formulario-vacio.png) |
| 56 Celular · A medio hacer | `77:2179` | [56](capturas/56-celular-a-medio-hacer.png) |
| 57 Celular · Ajustando una cantidad | `77:2279` | [57](capturas/57-celular-ajustando.png) |
| 58 Celular · Escribiendo la cifra | `77:2412` | [58](capturas/58-celular-escribiendo-cifra.png) |
| 59 Celular · Buscando insumo, teclado de Android | `77:2578` | [59](capturas/59-celular-teclado-android.png) |
| 60 Celular · Detalles (con Eliminar receta) | `77:2719` | [60](capturas/60-celular-detalles.png) |
| 61 Celular · Código del equipo | `77:1404` | [61](capturas/61-celular-codigo.png) |
| 62 Celular · Aviso de eliminada | `77:1513` | [62](capturas/62-celular-aviso.png) |
| 63 Celular · Secciones | `77:1588` | [63](capturas/63-celular-secciones.png) |
| 64 360 · Ocho insumos y nombre largo (entera) | `77:3105` | [64](capturas/64-360-ocho-insumos-formulario.png) |
| 65 360 · Ficha de ocho insumos (entera) | `78:1056` | [65](capturas/65-360-ocho-insumos-ficha.png) |
| 66 360 · Escribiendo el nombre, teclado de Android | `77:2934` | [66](capturas/66-360-nombre-con-teclado.png) |
| 67 Celular horizontal · Catálogo | `78:66` | [67](capturas/67-horizontal-catalogo.png) |
| 68 Celular horizontal · Ficha, para llevar | `78:250` | [68](capturas/68-horizontal-ficha-llevar.png) |
| 69 Celular horizontal · Formulario | `78:169` | [69](capturas/69-horizontal-formulario.png) |
| 70 Tablet vertical · Catálogo | `78:293` | [70](capturas/70-tablet-vertical-catalogo.png) |
| 71 Tablet vertical · Ficha, para llevar | `78:630` | [71](capturas/71-tablet-vertical-ficha-llevar.png) |
| 72 Tablet vertical · Formulario | `78:464` | [72](capturas/72-tablet-vertical-formulario.png) |
| 73 Ordenador · Catálogo | `78:681` | [73](capturas/73-ordenador-catalogo.png) |
| 74 Ordenador · Ficha, para llevar | `78:825` | [74](capturas/74-ordenador-ficha-llevar.png) |
| 75 Ordenador · Formulario | `78:876` | [75](capturas/75-ordenador-formulario.png) |

Las «enteras» muestran todo lo que se alcanza desplazando; la pantalla real es la de arriba de 360×740.
1024×768 (media horizontal) no está dibujada: sigue la tabla de zonas.

## Comprobado

- 25 pantallas: contraste mínimo del texto 5,8:1; letra mínima 14 (solo el estante de celular); nada se sale de lado.
- En celular, todo lo que se toca mide 48 o más.
- 360 de ancho con un nombre de 41 letras, ocho insumos y el teclado de Android abierto: el nombre y el buscador siguen a la
  vista, y las filas no se pisan.
- No está comprobado en aparatos reales: ni las zonas seguras ni la velocidad de las hojas.

## Decisiones que no estaban en el brief

1. Los cortes van por tamaño de ventana, con cuatro disposiciones por debajo de 1240.
2. En celular, las secciones van en una hoja y no en una fila que se desplace de lado, que el brief no permite.
3. En celular, sección y temperatura ocupan una fila cada una: a 360, «Coctelería» chocaba con la flecha.
4. Las filas del formulario en celular tienen dos líneas, para no reducir la cantidad.
5. «Faltan las cantidades» va antes del vaso en celular: si va después, queda fuera de la pantalla.
6. En la tarjeta de celular, Editar y Eliminar son del mismo tamaño: Eliminar siempre pide confirmación.
7. Hover del 60 % y atajos de teclado en ordenador.
8. «Limonadas» usa el color que puso el front (`#D6D94A`), ahora también en Figma (`categoria/menu-limonadas`).

## Abierto

- Probar en un celular Android real: zonas seguras, teclado y giro.
- 1024×768 solo está descrita.
