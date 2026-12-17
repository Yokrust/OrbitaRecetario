# Órbita · Recetario de barra — diseño v2

Refinamiento de la v1 a partir de `docs/revision-diseno-v2.md`. **Aprobada por la usuaria el 2026-12-12**; el front ya la
llevó a `web/`. **El menú real (pantallas 15 a 27) también está aprobado por la usuaria**; en la app falta aplicarlo: empieza por
[Menú real](#menú-real); donde contradice al resto del documento, manda. La v1 queda descrita en `design/README.md` y `design/tokens.json`.

Archivo: https://www.figma.com/design/IA4V3rL5uczgNrKl1pREwU, páginas **Fundamentos v2** (`31:2`),
**Componentes v2** (`31:3`) y **Pantallas v2** (`31:4`). Prototipo: flujo «Recetario v2».
Variables en «Color v2» y «Dimensiones v2»; estilos de texto con prefijo `v2/`.

## Colores oscuros

La usuaria pidió el 2026-12-12 pasar el diseño a colores oscuros. Solo cambia el color: medidas, letra y pantallas son las
mismas. En Figma, «Color v2» tiene dos modos, **Oscuro** (el vigente) y **Claro**. Lo claro se conserva en
[capturas/claro](capturas/claro) con sus tokens.

- **Fondo gris verdoso, no marrón.** Así los cafés se separan del fondo por tono, además de por luz.
- **Los nombres dicen el papel, no el color**: `porcelana` es el fondo y `tostado`, el texto.
- **Las bebidas oscuras se aclaran.** El espresso pasa de `#4B2B1A` a `#84502F`; con el original casi no se veía (2,5:1
  ahora, y lo cierra el contorno del vaso).
- **Los números de las capas tienen color propio** (`numero-claro`, `numero-oscuro`). Antes usaban los del texto y el fondo,
  que al invertirse quedaban ilegibles.
- **`control`**: en oscuro, «Volver» y «Pregunta al cliente» van más claros que el fondo, para que destaquen.
- **`velo-foto`**: todas las fotos llevan encima un 20 % del color de fondo. Sus fondos claros deslumbraban.

Contraste del texto: 14:1 el principal y 7:1 el secundario. Mínimo en las 28 pantallas, 5,5:1; en los componentes, 4,5:1
(el texto secundario sobre un control pulsado). Los números sobre las capas, 4,5:1 o más. Líneas de categoría sobre el
fondo, 5,8:1 o más. Las cifras de contraste del resto del documento son de la paleta clara.

## Menú real

Mismo estilo y misma letra. Contrastado con `shared/tipos.ts` y `shared/seed/recetas.json` del 2026-12-12 (55 recetas
visibles). Prototipo: flujo «Menú real», desde `47:981`.

| Pantalla | Node id | Captura |
|---|---|---|
| 15 Catálogo · Todas | `47:981` | [15](capturas/15-menu-todas.png) · [entera](capturas/15-menu-todas-completo.png) (`52:2377`) |
| 16 Latte caliente | `49:1393` | [16](capturas/16-menu-latte-caliente.png) |
| 17 Latte frío | `49:1438` | [17](capturas/17-menu-latte-frio.png) |
| 18 Cold brew latte syrup (a elegir) | `49:1480` | [18](capturas/18-menu-cold-brew-latte-syrup.png) |
| 19 Gin tonic raspberry, 16 oz | `49:1535` | [19](capturas/19-menu-gin-tonic-raspberry-16oz.png) |
| 20 Gin tonic raspberry, 32 oz | `49:1593` | [20](capturas/20-menu-gin-tonic-raspberry-32oz.png) |
| 21 Carajillo (pregunta al cliente) | `49:1651` | [21](capturas/21-menu-carajillo.png) |
| 22 Chapata pesto y salami | `49:1876` | [22](capturas/22-menu-chapata.png) |
| 23 Para llevar, sin recetas | `49:1947` | [23](capturas/23-menu-para-llevar-vacio.png) |
| 24 Latte para llevar, sin cantidades | `49:1920` | [24](capturas/24-menu-latte-para-llevar-vacio.png) |
| 25 Earl Grey (sobres y pizca) | `49:1714` | [25](capturas/25-menu-earl-grey.png) |
| 26 Ginger tonic (½ y café a elegir) | `49:1772` | [26](capturas/26-menu-ginger-tonic.png) |
| 27 Gin tonic toronja, 16 oz (rodaja) | `49:1823` | [27](capturas/27-menu-gin-tonic-toronja-16oz.png) |

| Componente nuevo | Node id | Variantes |
|---|---|---|
| Fila del riel · menú | `45:175` | 8 filas × Reposo, Pulsado, Foco, Seleccionado |
| Sección | `45:198` | 7 categorías |
| Servicio | `45:230` | Aquí, Para llevar × Reposo, Pulsado, Foco |
| Temperatura | `45:262` | Caliente, Frío |
| Insumo grande · Alternativa | `45:278` · `45:279` | Número, Palabra, Sin medida |
| Ingrediente | `45:284` | Con y sin medida |
| Receta sin dibujo | `46:35` | Reposo, Pulsado, Foco |
| Pieza | `46:46` | Sobre, Rodaja |

### Qué se decidió

1. **Categorías.** Siete colores, solo en la línea de 2 dp y en el tinte, con la categoría siempre escrita. Contraste de
   la línea sobre porcelana: 4,08:1 o más. El más cercano a una capa es Chai con la jamaica, que no coinciden en ninguna
   bebida.
2. **Aquí o para llevar.** Un control de dos posiciones en la columna izquierda, en catálogo y ficha. Además, el título
   de las cantidades lo repite: «Cantidades para tomar aquí». Sin recetas para llevar, contadores a 0, sin búsqueda ni
   filtros, y un botón para volver. En la ficha se avisa de que no valen las de tomar aquí.
3. **Caliente y frío.** Son dos recetas y dos tarjetas seguidas. Se distinguen por el nombre, por el dibujo (taza con asa
   o vaso) y por la línea de debajo. En la ficha, el control Caliente/Frío salta a la otra; sin pareja, la temperatura se
   escribe junto a la categoría. La línea de la tarjeta no repite «Frío» si ya está en el nombre.
4. **Ficha de solo insumos.** Sin parámetros ni pasos, el vaso y las cantidades crecen (56 dp) y ocupan su sitio. Ningún
   título sin contenido ni hueco de foto. Se quitan los números de orden, porque el menú no dice cómo se sirve.
5. **Sin cifra.** Las palabras del menú van donde iría la cifra («Alargar», «½», «Pizca»). Sin medida, se dice: «Sin
   medida». Las alternativas se ven todas a la vez, bajo «Elige jarabe», unidas por un corchete: no hay que tocar nada.
6. **Coctelería.** Se muestran solo los tamaños que existen. El vaso de 32 oz tiene el doble de área. Lo que hay que
   consultar va en «Pregunta al cliente», arriba a la derecha.
7. **Comida y extras.** Lista de ingredientes a todo el ancho, sin vaso, temperatura ni tamaño. En el catálogo, tarjeta de
   texto con el número de ingredientes.
8. **Alérgenos.** «Contiene leche» si hay. Con la lista vacía, «Alérgenos sin revisar»; nunca «Sin alérgenos».
9. **Catálogo.** Cada categoría aparece una vez, empieza en fila propia y su título queda fijo al desplazar.

### Qué sustituye de la v2

- El rótulo por tramo y su repetición (puntos 4 de la auditoría y 2 de «Para el front»): ahora hay una sección por categoría.
- Los tamaños no disponibles: ya no se pintan apagados (puntos 6 y 9).
- El número de orden en las capas y «De abajo arriba, en orden de servido»: solo si la receta tiene orden confirmado.
- «Sin alérgenos», «Sin hielo» y «Sin garnish»: vacío significa sin dato, así que no se escribe nada (alérgenos, punto 8).
- El filtro «Leche vegetal» y el dato «Leches alternativas» de la ficha: los quitó la usuaria el 2026-12-12 de toda la v2.
  Cualquier bebida con leche admite leche vegetal; es un costo extra y no interesa en el recetario. En la barra quedan el
  buscador, Caliente y Frío, hasta el margen derecho.
- Las fotos en vaso de plástico: en «Aquí» sugieren para llevar. Se usan solo las de taza (cappuccino, flat white, latte,
  latte vainilla, chai latte, matcha latte y chocolate caliente); el resto lleva dibujo.

### Para el front, cuando se encargue

1. **Pareja caliente/frío**: el contrato no las enlaza. Se emparejan por nombre, quitando « frío», « fría» y « caliente»
   («Infusión caliente» con «Infusión fría»). Comprobado con el seed: salen 11 parejas, todas correctas.
2. **Forma del vaso** por `temperatura`, no por `vaso`, que casi siempre llega vacío.
3. **Pregunta al cliente**: insumos con `nota` «preguntar» u «ofrecer», y pasos que empiezan por «Preguntar». Esos insumos
   salen de la lista. Un campo propio sería más seguro que leer la nota; está pendiente en datos.
4. **Mayúscula inicial** al pintar `medida`: el dato viene en minúscula.
5. **Cantidades con media**: «1½», no «1,5».
6. **Stoli pepino** (seis insumos) necesita 16 dp entre filas en vez de 24.
7. **Qué llena el vaso**: agua y hielo sin cifra («alargar», «½» o nada) son capas y completan el vaso hasta el 90 %. Un
   «otro» sin cifra (tajín, pepino, canela) va solo en la lista.
8. **«Otro» en gramos** también lleva capa: es el caso del concentrado de Cítricos.
9. **Infusiones**: llevan taza o vaso con agua, y el sobre dibujado dentro. Solo comida y extras van sin vaso.
10. **Buscador**: «Buscar receta», porque ya hay comida.
11. **Medidas**: `tokens.json → layout.fichaSoloInsumos` y `diagrama.soloInsumos`.

### Comprobado en el menú real

- Contraste mínimo del texto, 4,71:1. Letra más pequeña, 16. Áreas táctiles de 56 dp o más. Sin textos solapados ni fuera
  de la pantalla en las 13.
- 55 recetas en 7 secciones, ninguna partida; 8 completas al abrir.
- Las 55 fichas caben sin desplazar. Es una estimación de altura del texto: dibujadas hay 9 recetas.
- Prototipo probado en el navegador: abrir el latte, pasar a frío, 16 a 32 oz, para llevar (catálogo y ficha) y volver.

### Abierto en el menú real

- **Del menú**: cuánto espresso lleva el cortado; si el carajillo es de 12 o 16 oz; qué es «ginger tonic» y a qué
  corresponde cada ½; las unidades de la mezcalita maracuyá. Las cuatro salen como «Por confirmar» en Notas.
- **Vasos y orden de servido**: con ellos, el dibujo dejaría de ser orientativo y volverían los números.
- **«Alérgenos sin revisar»**: es una interpretación de «no se afirma nada». La alternativa es no poner nada.
- **«Contiene leche» puede quedarse corto**: el contrato avisa de que la lista solo recoge lo evidente. La ficha no lo dice;
  hace falta que alguien revise los alérgenos de verdad.
- **Tablet olvidada en «Para llevar»**: falta decidir si vuelve sola a «Aquí».
- «Matcha y tés» incluye chocolate y limonada. Puede costar encontrarlos.
- Fotos reales: hoy 7 de las 50 bebidas tienen una que sirve.
- En el prototipo, «Para llevar» desde el latte frío lleva al latte caliente: solo hay una pantalla de ese estado.

## Tipografía: Hanken Grotesk

Es la que mejor separa las cifras a distancia: al desenfocarlas, la diferencia entre 6 y 0 es 0,41, frente a 0,18 en
Archivo y en Sofia Sans, y la de 8 y 6 dobla a ambas. Sus cifras son tabulares de serie y bastan tres pesos: 400 para
leer, 500 para nombrar y 600 para cantidades y títulos de sección.

Comparación en Figma: `40:642` · [captura](capturas/comparacion-tipografica.png). Medida: diferencia de píxeles entre
dos cifras a 32 px con 2,2 px de desenfoque; sirve para comparar fuentes, no es una prueba con personas.

| Pareja | Archivo | Hanken Grotesk | Sofia Sans |
|---|---|---|---|
| 1 y 7 | 0,67 | **0,76** | 0,66 |
| 3 y 8 | 0,18 | 0,20 | **0,23** |
| 6 y 0 | 0,18 | **0,41** | 0,18 |
| 8 y 6 | 0,12 | **0,29** | 0,14 |
| 5 y 6 | 0,16 | **0,30** | 0,21 |

## Pantallas (1280×800)

| Pantalla | Node id | Captura |
|---|---|---|
| 01 Catálogo · Todas | `35:2` | [01](capturas/01-catalogo-todas.png) |
| 02 Catálogo · Frío | `38:370` | [02](capturas/02-catalogo-frio.png) |
| 03 Búsqueda sin resultados | `38:428` | [03](capturas/03-busqueda-sin-resultados.png) |
| 04 Ficha · Latte vainilla frío · 12 oz | `37:162` | [04](capturas/04-ficha-latte-vainilla-frio-12oz.png) |
| 05 Ficha · Latte vainilla frío · 16 oz | `37:294` | [05](capturas/05-ficha-latte-vainilla-frio-16oz.png) |
| 06 Ficha · V60 | `37:429` | [06](capturas/06-ficha-v60.png) |
| 07 Ficha · Chai latte | `37:535` | [07](capturas/07-ficha-chai-latte.png) |
| 08 Sin conexión | `38:538` | [08](capturas/08-sin-conexion.png) |
| 09 Cargando | `38:662` | [09](capturas/09-cargando.png) |
| 10 Catálogo · Espresso, carta completa (con bebidas sin foto) | `43:642` | [10](capturas/10-catalogo-espresso-completo.png) |
| 11 Ficha · Espresso macchiato (4 oz y sin foto) | `43:756` | [11](capturas/11-ficha-macchiato-4oz-sin-foto.png) |
| 12 Ficha · V60 sin conexión | `43:860` | [12](capturas/12-ficha-v60-sin-conexion.png) |
| 13 Ficha · Cappuccino · 8 oz (taza baja con cuatro insumos) | `44:835` | [13](capturas/13-ficha-cappuccino-8oz.png) |
| 14 Ficha · Limonada de hibisco · 12 oz (seis insumos) | `44:969` | [14](capturas/14-ficha-limonada-hibisco-12oz.png) |
| Hoja de fundamentos | `40:651` | [00](capturas/00-fundamentos.png) |

## Componentes ([captura](capturas/componentes.png))

| Componente | Node id | Variantes |
|---|---|---|
| Botón | `33:41` | Secundario, Primario, Neutro × Reposo, Pulsado, Foco |
| Filtro | `33:55` | Seleccionado sí/no × Reposo, Pulsado, Foco |
| Tamaño | `33:67` | Disponible, Pulsado, Foco, Seleccionado, No disponible |
| Selector de tamaño | `33:90` | 8, 12 y 16 oz |
| Fila del riel | `33:172` | 5 categorías × Reposo, Pulsado, Foco, Seleccionado |
| Búsqueda | `33:192` | Vacío, Foco, Con texto |
| Bebida | `34:38` | Reposo, Pulsado, Foco |
| Rótulo de categoría | `34:52` | 4 categorías |
| Insumo | `34:53` | Con y sin nota |
| Parámetro | `34:70` | Número, Texto |
| Paso · Dato | `34:71` · `34:75` | |
| Vaso | `34:101` | PET 12 y 16 oz; cerámica 4, 8, 12 y 16 oz; vidrio 4 oz |
| Franja de conexión | `34:113` | Sin conexión, Conexión recuperada |
| Esqueleto | `34:127` | Bebida, Rótulo, Fila del riel |
| Iconos | `33:7` buscar, `33:10` volver, `33:13` cerrar, `33:16` listo, `33:21` sin conexión | 24 dp, trazo 2 |

## Los 16 puntos de la auditoría

| # | Qué se hizo |
|---|---|
| 1 Todo en negrita | Tres niveles: cantidades (40, 600), nombre (36, 500) y el resto (400–500). Títulos de sección de 24 a 19 |
| 2 Categoría solo por color | Siempre escrita: rótulo sobre cada grupo del catálogo y texto en la ficha |
| 3 Cuatro bebidas visibles | Ocho completas. Foto 1:1 y tamaños justo bajo el nombre, sin hueco reservado |
| 4 «Todas» sin orden | Agrupadas por categoría en el orden del riel. Una línea abarca cada grupo y el rótulo se repite si sigue en otra fila |
| 5 Parámetros desalineados | Etiqueta encima y valor debajo, en cuatro columnas fijas. Las etiquetas comparten una línea base y los valores y unidades otra, también los de texto |
| 6 Encabezado pegado | 36 dp bajo el selector. Cabe porque se quita el panel y la columna de pasos se ensancha |
| 7 Señal triple en el montaje | Queda el número en la capa, que dice el orden. Una guía de 1 dp une cada capa con su insumo; sin círculo ni barra |
| 8 Selector ruidoso | Lo que se puede pulsar tiene forma de botón; lo que no se ofrece es solo texto en acero |
| 9 Filo de color | Eliminado, junto con la caja de la tarjeta |
| 10 Grosores | Dos: 1 y 2 dp |
| 11 Puntos medios | Eliminados de la interfaz: «8, 12 y 16 oz», «Frío» y «Contiene leche» separados. Queda uno en la nota del V60, que viene en los datos |
| 12 Búsqueda y chips | Mismo alto (56), radio (12) y borde (1) |
| 13 Cuadrados del riel | Eliminados |
| 14 Sin resultados | Ofrece las bebidas que cumplen el filtro activo, por categoría |
| 15 Marca | Interletraje −2 %, peso 600 y alineación óptica con el riel |
| 16 Estados | Pulsado y foco en botones, filtros, tamaños, riel y bebidas; foco y con texto en la búsqueda; seleccionado y no disponible donde aplican |

## Comprobado

- 8 bebidas completas al abrir (la última acaba a 748 dp) y también sin conexión (788).
- 7 pasos del V60 a 19/28, hasta 737 dp de 776.
- Contraste mínimo 4,52:1 (contador de «Filtrado» seleccionado en el riel). En las 9 pantallas dibujadas, 4,65:1.
- Áreas táctiles: 56 dp o más. Texto más pequeño: 16.
- Las 21 recetas del seed, medidas con esta fuente y estas columnas, caben sin desplazar en todas menos una: la
  limonada de hibisco (6 insumos) necesita 8 dp entre filas en vez de 16. Es una estimación de altura del texto, no
  pantallas dibujadas; se comprobó en el tamaño inicial de cada receta.

## Para el front

1. **Fuente**: `Hanken_Grotesk` con `next/font/google`, en lugar de Archivo. Desaparece el eje de ancho.
2. **Catálogo**: ordenar por categoría (orden del riel) y por `orden`; partir en filas de 4 y pintar un rótulo por tramo
   de la misma categoría. Tamaños con `Intl.ListFormat("es")`.
3. **Ficha**: sin panel; columnas 224, 448 y 464 con 40 de separación, y contenido desde 124 dp.
4. **Parámetros**: dos filas con sentido. Primero lo que se pesa (Dosis, Agua vertida, Rendimiento, Ratio); después cómo
   se extrae (Agua, Extracción o Tiempo total, Infusión, Molienda, Texturizado). Un valor largo, como
   «1:8 (concentrado)», va como texto y ocupa dos columnas.
5. **Vaso**: medidas y reparto de guías en `tokens.json → diagrama`. El asa va a la izquierda y la boca queda fija: el
   vaso crece hacia abajo. Las guías deben animarse con las capas en los mismos 240 ms.
6. **Selector**: las tres posiciones son fijas; los tamaños no ofrecidos llevan `aria-disabled`.
7. **Foco**: `outline: 2px solid` tostado con `outline-offset: 2px`.
8. **Textos**: espacio duro entre número y unidad, y `text-wrap: pretty` en pasos y notas.
9. **Bebidas de 4 oz**: el selector muestra solo «4 oz», en la posición de la derecha. La taza de espresso y el vaso de
   vidrio tienen su propia geometría (`tokens.json → diagrama`). El cortado es «Vaso de vidrio», no PET.
10. **Sin foto**: en el catálogo, el vaso de la receta sobre blanco; en la ficha no se deja hueco, porque el vaso ya
    está en el montaje. Vale también para una foto que no carga.
11. **Franja sin conexión en la ficha**: desplaza el contenido 32 dp. El V60 termina a 769 de 776.
12. **Espuma**: borde interior de 1 dp, porque sobre blanco no se ve.
13. **«Otro» líquido**: si se mide en ml u oz lleva capa (`--capa-otro`) y número, como los demás. Así la limonada numera
    del 1 al 5 sin saltos.
14. **Taza centrada**: en cerámica, si la lista es más de 96 dp más alta que la taza, la taza se centra respecto a ella y
    las guías se abren hacia arriba y hacia abajo. PET y vidrio no cambian: la boca sigue fija.
15. **Topes de la lista**: no sube de 56 dp ni baja del final de la columna, contando la nota. Mandan sobre la mediana.
16. **Vidrio de 12 oz** (espresso tonic): como el PET, con 10 dp de aire en el fondo.

## Sin resolver

- **Hibisco**: resuelto. El contrato ya tiene la variante `jamaica` y su color es `#A23A56`.
- El cold brew de 16 oz sin conexión necesita desplazar 31 dp para leer la última línea de su nota. Se acepta.
- La foto del espresso tonic muestra un vaso de plástico y la receta pide vidrio.

- **Datos**: la nota del V60 trae un punto medio («20 g de café · 320 g de agua»), y el espresso, una flecha.
- Hay dos «Frío», la categoría y el filtro de temperatura. Se mantiene; falta verlo con baristas.
- En Figma, la transición de 12 a 16 oz funde las guías con codo y los cubos de hielo en vez de moverlos.
