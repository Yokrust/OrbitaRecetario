# Órbita · Añadir y editar recetas (diseño v3)

Pedido y reglas: `docs/brief-anadir-recetas.md`. Mismos colores, letra y componentes que la v2 oscura
(`design/v2/tokens.json`); aquí solo está lo nuevo. Todo en dp a 1280×800.

- Figma: https://www.figma.com/design/IA4V3rL5uczgNrKl1pREwU, página **Añadir recetas v3**. Flujo «Añadir una receta».
- Vasos en números: [vasos.json](vasos.json) (lo genera [vasos.mjs](vasos.mjs)).
- Movimiento en código: [movimiento.html](movimiento.html). Se abre en el navegador; con `#quieto`, movimiento reducido.

## La idea

**El formulario es la propia ficha.** El vaso grande, sus guías y sus cantidades salen donde el barista ya los ve; a la
derecha se abre la despensa. Se toca un insumo, cae en el vaso y la capa sube. Al guardar, la despensa se aparta y lo que
queda es la ficha. Lo único llamativo es servir la bebida; lo demás no se mueve ni compite.

No hay pasos ni pantallas: todo se puede tocar en cualquier orden.

## Pantallas

| | Node id | Captura |
|---|---|---|
| 28 Catálogo con el + | `70:1787` | [28](capturas/28-catalogo-con-mas.png) |
| 29 Código del equipo | `70:3779` | [29](capturas/29-codigo-del-equipo.png) |
| 30 Borrador encontrado | `70:3904` | [30](capturas/30-borrador-encontrado.png) |
| 31 Formulario vacío | `68:93` | [31](capturas/31-formulario-vacio.png) |
| 32 A medio hacer, espresso doble | `68:230` | [32](capturas/32-a-medio-hacer.png) |
| 33 Ajustando una cantidad | `68:386` | [33](capturas/33-ajustando-cantidad.png) |
| 34 Escribiendo la cifra | `68:564` | [34](capturas/34-escribiendo-la-cifra.png) |
| 35 Buscando, con el teclado de Android | `68:734` | [35](capturas/35-buscando-teclado-android.png) |
| 36 Insumo nuevo | `69:405` | [36](capturas/36-insumo-nuevo.png) |
| 37 Vaso para llevar, sin cantidades | `69:549` | [37](capturas/37-vaso-para-llevar-vacio.png) |
| 38 Más detalles | `68:1166` | [38](capturas/38-mas-detalles.png) |
| 39 Falta algo al guardar | `68:1299` | [39](capturas/39-falta-algo.png) |
| 40 Sin internet al guardar | `68:1464` | [40](capturas/40-sin-internet.png) |
| 41 Editar una existente | `68:1614` | [41](capturas/41-editar-existente.png) |
| 42 Comida, sin vaso | `69:700` | [42](capturas/42-comida-sin-vaso.png) |
| 43 Límite: ocho insumos y nombre largo | `69:821` | [43](capturas/43-limite-ocho-insumos.png) |
| 44 Más de lo que cabe | `70:3396` | [44](capturas/44-mas-de-lo-que-cabe.png) |
| 45 Elegir la sección | `69:1233` | [45](capturas/45-elegir-seccion.png) |
| 46 Ficha con Tomar aquí / Para llevar | `71:953` | [46](capturas/46-ficha-aqui-y-llevar.png) |
| 47 Ficha de coctelería, 32 oz | `70:3623` | [47](capturas/47-ficha-cocteleria-32oz.png) |
| 48 Guardada | `70:3683` | [48](capturas/48-guardada.png) |
| 49 Nombre repetido | `70:4003` | [49](capturas/49-nombre-repetido.png) |
| 50 Cambió en otra tablet | `71:996` | [50](capturas/50-cambio-en-otra-tablet.png) |
| Los nueve vasos · Componentes | `71:1382` · `65:4` | [vasos](capturas/vasos.png) · [componentes](capturas/componentes.png) |

«Latte avellana frío», «Flat white avellana» y la mezcalita larga son ejemplos inventados para el diseño. No van al menú.

## Vasos

Formas **orientativas**: nadie ha visto todavía los vasos reales. Se distinguen por la silueta, sin leer el nombre:

| id | Qué lo distingue |
|---|---|
| `taza_espresso` | Pequeña, con plato |
| `taza_5` | Baja y abierta, con plato ancho |
| `taza_6_7` | Panza redonda y pie, sin plato |
| `taza_8` | Paredes rectas y asa cuadrada |
| `vaso_largo` | Alto y estrecho, base gruesa |
| `vaso_corto` | Bajo y ancho, base gruesa |
| `llevar_12` | Tapa de beber y funda |
| `llevar_16` | Tapa de domo y popote |
| `llevar_32` | El más alto, con escalón, tapa plana y popote |

En `vasos.json`, `x = 0` es el centro e `y = 0` la boca; `y` crece hacia abajo.

- `contorno`, `asa`, `plato`, `pie`, `funda`, `tapa`, `popote`: trazo `acero` de 2, `vector-effect: non-scaling-stroke`,
  sin relleno. La `tapa` se rellena de `superficie`. En pequeño, solo la primera línea de `asa`.
- `interior_d`: recorte de las capas (`clipPath`). `interior.alto`: hasta dónde llegan.
- `perfil`: medio ancho en 49 alturas iguales, para pasar de un vaso a otro y saber dónde empieza cada guía.
- `caja`: lo que ocupa con asa, plato y tapa. `escala`: factor para formulario, ficha, catálogo y estante.
- **Tapa y popote** se dibujan en ficha, catálogo y estante. En el formulario el vaso está abierto, y la tapa cae al guardar.

### Cómo se llena

Alturas en unidades del vaso, antes de `escala`. `I = interior.alto`.

1. Con `oz`: `alto = ml × 0,92 I / (oz × 30)`. Sin `oz`: `alto = ml × 0,84 I / llena_dibujo`.
   `llena_dibujo` **no es la capacidad**: solo regula el dibujo y no se muestra nunca.
2. Un shot sencillo cuenta 20 ml y el doble, 40, solo para dibujar.
3. Mínimo por capa: 36 dp en el tamaño del formulario, o `0,9 I / número de capas` si no caben.
4. Si la suma pasa de `0,96 I`, ceden las capas que superan el mínimo.
5. Agua o hielo sin cifra completan hasta `0,92 I`. Lo que va en piezas o sobres no lleva capa.
6. El catálogo y el estante son **el mismo dibujo reducido**: no se vuelven a aplicar los mínimos.

## El formulario

| Zona | x · y | Tamaño | Nota |
|---|---|---|---|
| Salir | 32 · 16 | 56×56 | Guarda el borrador y vuelve. No pregunta |
| Nombre | 104 · 16 | 712×56 | `nombre` 36/40; desde 34 letras, `medida` 28/44. Línea de 1 debajo; 2 con foco |
| Sección | 104 · 84 | ancho del texto ×56 | Lista de 7 filas de 64 |
| Caliente / Frío | tras la sección + 16 | 208×56 | Cada mitad, 104×56 de toque |
| Nombre del vaso | 504 · 156 | | «Quitar vaso» a la derecha si hay más de uno; toque de 56 |
| Vaso grande | centro x 244 | apoya en y 636 | `escala.formulario` |
| Filas | 492 · 192 a 644 | 324×56 | Cantidad en x 12; nombre en x 128. Paso entre filas, de 56 a 72 |
| Guías | hasta x 488 | 1 | Codo entre 458 y 474 |
| Estante | 32 · 660 | 784×128 | Nueve huecos de 80×96, paso 84. Para llevar empieza en x 568 |
| Despensa | 848 · 0 | 432×800 | `porcelana`, margen 24 |
| Insumos / Detalles · Guardar | 872 · 16 | 216×56 · 152×56 | Siempre a la vista |
| Ajuste | 872 · 88 | 384×228 | Solo con un insumo elegido |
| Buscador | 872 · 332 | 384×56 | Sin ajuste sube a y 88 |
| Insumos | bajo el buscador + 16 | 186×64 | Dos columnas, hueco 12. Se desplaza |

**Armar.** Tocar un insumo lo echa arriba del todo, lo elige y abre su ajuste. Entra **sin cantidad** («¿Cuánto?», capa al
30 %): la app no propone una cifra como si fuera cierta. Debajo salen hasta tres **cantidades usuales** de ese insumo en el
recetario, con la misma temperatura, y con un toque queda puesta. Si ya está en el vaso, tocarlo lo elige.

- **− / +**: de 5 en 5 (de 1 en 1 por debajo de 10, y en piezas). Manteniendo pulsado, repite cada 80 ms tras 400.
- **Escribir**: se toca la cifra y la despensa se cambia por un teclado propio de 120×84. El de Android no se abre.
  Unidades: ml, g, piezas y «Más» (sobres, latas, rodajas, dientes, gotas, oz).
- **Sin cifra**: Alargar, Pizca, ½ o Sin medida, en el sitio de las usuales.
- **Espresso**: solo Sencillo, Doble y Sin medida. Nunca ml ni g. En la ficha: «1 shot sencillo», «1 shot doble».
- **Orden**: las flechas mueven la capa una posición. Arrastrar la fila es un extra, nunca el único modo.
- **Quitar**: sin preguntar; aviso con «Deshacer» durante 6 s.

**Insumo nuevo.** Desde el buscador, «Crear «coco»». Se toca qué es y cae en el vaso: no hay botón de aceptar.

**Vasos.** Al decir Caliente o Frío se propone el del brief, si nadie ha elegido otro. Tocar otro de **tomar aquí** lo
cambia y conserva las cantidades, porque solo puede haber uno. Tocar uno de **para llevar** lo añade con las suyas vacías y
un botón para copiar. Los que están en la receta van en `tostado`; el que se ve lleva fondo, y los demás, una raya debajo.
Con un vaso para llevar, en la fila de usuales aparece «No lleva».

**Detalles.** Foto, adorno, hielo, pasos, notas y lo que lleva. Al editar una existente, al final va **«Ocultar del menú»**
(384×56, secundario; no está dibujado). Pregunta antes: «¿Ocultar Latte frío? Deja de verse en todas las tablets. No se borra.»

**Comida y extras.** Sin temperatura, vaso ni estante: filas de 64 a todo el ancho y muestras de color neutras.

**Teclado de Android.** Tapa desde y 400. El nombre (16–72), el buscador (88–144) con cuatro insumos y «Crear», y el diálogo
del código (44–356) quedan por encima. Los campos de Detalles se desplazan hasta y 88 al tocarlos.

## En la ficha y el catálogo

- **+** de 56×56 a la derecha de Frío, en `tostado`. El buscador cede 68. Nombre accesible: «Añadir receta».
- **Tomar aquí / Para llevar**: 240×64, en x 32 · y 124, solo si hay vasos de los dos. El título lo repite.
- **Vaso**: etiqueta y nombre. Si hay varios del mismo servicio, huecos de 80×96 como los del estante.
- **Editar**: 118×56 en x 32 · y 712, borde de 1. Abajo a la izquierda, lejos de las cantidades.

## Textos exactos

| Dónde | Texto |
|---|---|
| Código | Código del equipo · Se pone una sola vez en esta tablet. Para ver las recetas no hace falta. · Mostrar · Cancelar · Entrar |
| Código mal | Ese código no es. Revísalo y vuelve a intentarlo. |
| Código sin red | Hace falta internet para entrar la primera vez. |
| Borrador | Tienes una bebida a medias · 3 insumos. Guardada en esta tablet hoy a las 17:20. · Empezar de cero · Seguir con ella |
| Vacío | Nombre de la bebida · Elige la sección · Toca un insumo y cae en el vaso. · El vaso se propone solo al decir si es caliente o fría. |
| Buscador | Buscar o crear insumo · Crear «coco» |
| Insumo nuevo | Insumo nuevo · ¿Qué es? Al tocarlo, cae en el vaso. |
| Vaso nuevo | Faltan las cantidades del vaso de 16 oz · Toca cada insumo para poner la suya, o parte de las de tomar aquí y corrígelas. · Copiar las del vaso corto |
| Falta algo | Faltan el nombre y la sección del menú. / Falta decir si es caliente o fría. / Falta el vaso. / Falta al menos un insumo. |
| Faltan cantidades | Faltan 3 cantidades del vaso de 16 oz. Ponlas o quita ese vaso. |
| No cabe | Pasa de lo que cabe en la taza (150 ml). Puedes guardarla igual. |
| Guardando | Guardando… (en el botón, que no cambia de ancho) |
| Sin internet | Sin internet, no se ha guardado · Nada se pierde: la bebida queda en esta tablet. Toca Guardar cuando vuelva la conexión. |
| Guardada | Guardada. Ya está en todas las tablets. (4 s) |
| Repetido | Ya hay un Latte frío · Puedes editar esa receta o volver y ponerle otro nombre a esta. · Cambiar el nombre · Editar la que existe |
| Otra tablet | Otra tablet cambió esta receta · Se guardó un cambio a las 17:32, mientras la editabas. Si guardas la tuya, la sustituye. · Guardar la mía · Ver la otra |
| Detalles | Foto: Tomar foto, Elegir archivo · Adorno · Hielo · Pasos: Añadir un paso · Notas · Lleva · La ficha seguirá diciendo «lista sin revisar». |

Guardar siempre se puede tocar. Si falta algo, los campos se marcan con `falta`, el aviso sale junto a la temperatura y el
foco va al primero. «Faltan cantidades» nunca se guarda como «no lleva»: son cosas distintas.

## Movimiento

Fotogramas: [movimiento-fotogramas.jpg](capturas/movimiento-fotogramas.jpg). Nada bloquea el toque: todo se puede interrumpir.

| Qué | Cómo | ms · curva |
|---|---|---|
| Cae un líquido | Chorro de 14 de ancho, del color del insumo, desde y 112 hasta la superficie | 180 · t² |
| Sube la capa | De 0 a su altura; el chorro se corta en los últimos 90 | 320 · 1−(1−t)³ |
| Onda | La superficie oscila 7 dp y se apaga, en cinco medias ondas | 520 · amortiguada |
| Cae hielo o una pieza | Tres cubos de 24, con 50 entre ellos, que giran y entran | 260 · t² |
| Cambia la cantidad | La capa va a su nueva altura desde donde esté | 160 · 1−(1−t)³ |
| Cambia el vaso | El contorno pasa de un `perfil` al otro con la bebida dentro; asa, plato y funda entran en la segunda mitad | 320 · 1−(1−t)³ |
| Guardar, para llevar | La tapa baja 90 dp y asienta con un rebote del 6 % | 240 · t², más 120 |
| Guardar, todos | La despensa sale por la derecha, el estante se va y el vaso ocupa su sitio de ficha | 240 · 160 · 360 · `cubic-bezier(0,0,.2,1)` |
| Aviso | Sube 16 dp | 200 · la misma |

- La animación de la tapa empieza **cuando el servidor confirma**, no al tocar.
- Cada capa reserva su sitio al tocar el insumo, aunque tarde en llegar: dos toques seguidos no cambian el orden.
- Una sola animación de alturas a la vez; la nueva sale de donde iba la anterior.
- **Movimiento reducido**: sin chorro, onda, caída ni paso de vaso. La capa aparece a su altura con un fundido de 120; lo
  demás es inmediato.

## Color nuevo

`falta` (`--falta`): `#FFB4A3`, 9,6:1 sobre `superficie`. Solo en bordes de 2, icono y texto de lo que falta. Nunca va solo.

## Comprobado

- 23 pantallas: contraste mínimo del texto, 5,8:1. Letra más pequeña, 16. Sin textos solapados ni fuera. Controles de 56 o más.
- Ocho insumos caben sin desplazar, con filas de 56, y un nombre de 41 letras en una línea.
- Movimiento probado fotograma a fotograma con reloj controlado: caída, cambio de vaso, tapa, dos insumos seguidos,
  doce toques de + y movimiento reducido. **Falta verlo en la tablet**, a velocidad real y con sus fps.

## Decisiones que no estaban en el brief

1. Todo en una pantalla, con la despensa a la derecha, en vez de los seis pasos en orden.
2. Los insumos entran sin cantidad; las usuales del recetario son botones, no valores por defecto.
3. Teclado propio para las cifras.
4. Cambiar de vaso de tomar aquí conserva las cantidades; añadir uno para llevar, no.
5. Salir no pregunta: el borrador se guarda solo.
6. En «Otra tablet cambió esta receta», el botón destacado es «Ver la otra», para no pisar un cambio sin querer.

## Abierto

- **Comparar las nueve formas con los vasos reales.** Con una foto de cada uno basta; se cambian los números de `vasos.mjs`.
- Capacidad de la taza de espresso, el vaso largo y el corto: al saberla, se rellena `oz` y desaparece `llena_dibujo`.
- «Lleva» ofrece seis alérgenos frecuentes. La lista es propuesta mía: que la confirme quien encarga la app.
