# Órbita · Recetario de barra — diseño

Archivo de Figma: **https://www.figma.com/design/IA4V3rL5uczgNrKl1pREwU**

Para abrir un nodo concreto: `https://www.figma.com/design/IA4V3rL5uczgNrKl1pREwU/?node-id=<id con guion>`
(por ejemplo `node-id=13-378` para el nodo `13:378`).

Prototipo: página **Pantallas**, flujo «Recetario de barra» (empieza en `01 Catálogo · Todas`).

## Páginas del archivo

| Página       | Id    | Contenido |
|--------------|-------|-----------|
| Fundamentos  | `0:1` | Hoja de fundamentos (`15:2`): color con contrastes, escala tipográfica, espaciado, radios, áreas táctiles |
| Componentes  | `2:2` | Todos los componentes, cada uno en su sección |
| Pantallas    | `2:3` | Las 9 pantallas a 1280×800 y el prototipo |
| Fotos        | `2:4` | Las 16 fotos generadas (fuente de las imágenes) |

## Pantallas (1280×800)

| # | Pantalla | Node id | Captura |
|---|----------|---------|---------|
| 01 | Catálogo · Todas (16 bebidas, la cuadrícula se desplaza) | `10:2` | [capturas/01-catalogo-todas.png](capturas/01-catalogo-todas.png) |
| 02 | Catálogo · Frío (riel en Frío) | `10:151` | [capturas/02-catalogo-frio.png](capturas/02-catalogo-frio.png) |
| 03 | Búsqueda sin resultados («horchata» + filtro Caliente) | `10:226` | [capturas/03-busqueda-sin-resultados.png](capturas/03-busqueda-sin-resultados.png) |
| 04 | Ficha · Latte vainilla frío · 12 oz | `13:378` | [capturas/04-ficha-latte-vainilla-frio-12oz.png](capturas/04-ficha-latte-vainilla-frio-12oz.png) |
| 05 | Ficha · Latte vainilla frío · 16 oz | `13:609` | [capturas/05-ficha-latte-vainilla-frio-16oz.png](capturas/05-ficha-latte-vainilla-frio-16oz.png) |
| 06 | Ficha · V60 (filtrado: ratio, molienda, temperatura de agua) | `14:752` | [capturas/06-ficha-v60.png](capturas/06-ficha-v60.png) |
| 07 | Ficha · Chai latte (sin café) | `14:961` | [capturas/07-ficha-chai-latte.png](capturas/07-ficha-chai-latte.png) |
| 08 | Sin conexión (catálogo + franja) | `11:198` | [capturas/08-sin-conexion.png](capturas/08-sin-conexion.png) |
| 09 | Cargando (esqueletos) | `11:267` | [capturas/09-cargando.png](capturas/09-cargando.png) |

También: [capturas/00-fundamentos.png](capturas/00-fundamentos.png).

### Prototipo

- Tarjeta → ficha: Latte vainilla frío (desde 01, 02 y 08) → 04; V60 y Chai latte (desde 01 y 08) → 06 y 07.
- Volver (en todas las fichas) → atrás.
- Tamaño: en 04, «16 oz» → 05; en 05, «12 oz» → 04. Smart Animate 240 ms ease-out: es la única animación de la app y muestra cómo crecen el vaso y las capas.
- Riel: «Frío» en 01 → 02; «Todas» en 02 → 01.
- Búsqueda en 01 → 03; «Quitar filtros» y «Borrar búsqueda» en 03 → 01.
- 09 Cargando pasa sola a 01 a los 1,2 s.

## Componentes

Cada componente lleva una descripción de uso en Figma.

| Componente | Node id | Variantes / propiedades |
|------------|---------|-------------------------|
| Tarjeta de bebida | `7:270` | Categoría = Espresso · Filtrado · Frío · Sin café. Texto: Nombre, Tamaños. Foto = relleno de imagen de la capa «Foto» |
| Chip de filtro | `6:236` | Estado = Inactivo · Activo. Texto: Etiqueta |
| Fila del riel | `6:318` | Categoría (Todas, Espresso, Filtrado, Frío, Sin café) × Estado (Inactivo, Activo). Texto: Cantidad |
| Segmento de tamaño | `6:244` | Estado = Inactivo · Activo · No disponible. Texto: Tamaño |
| Selector de tamaño | `6:266` | Seleccionado = 8 oz · 12 oz · 16 oz (3 segmentos) |
| Fila de insumo | `7:404` | Capa = Jarabe, Hielo, Leche, Espuma, Espresso, Café filtrado, Agua, Concentrado, Concentrado matcha, Concentrado cacao, Garnish, Otro. Texto: Número, Cantidad, Unidad, Nombre, Nota; booleano: Mostrar nota |
| Fila de parámetro | `7:414` | Tipo (Número, Texto) × Ancho (Media, Entera). Texto: Etiqueta, Valor, Unidad, Valor de texto (solo en Tipo = Texto); booleano: Mostrar unidad |
| Diagrama del vaso | `5:607` | Tipo × Tamaño: Frío PET 12 (`5:93`) y 16 oz (`5:197`); Caliente cerámica 8 (`5:301`), 12 (`5:403`) y 16 oz (`5:505`) |
| Capa del vaso | `4:127` | Tipo = las 10 capas (igual que en Fila de insumo, sin Garnish ni Otro). Texto: Número |
| Franja de conexión | `7:426` | Estado = Sin conexión · Conexión recuperada. Texto: Mensaje |
| Esqueleto de carga | `7:444` | Tipo = Tarjeta · Fila de insumo · Fila del riel |
| Botón | `6:328` | Tipo = Secundario (Volver, con chevron) · Primario. Texto: Etiqueta; booleano: Mostrar icono |
| Campo de búsqueda | `6:343` | Estado = Vacío · Con texto (con botón de borrar de 56 dp) |
| Paso | `8:250` | Texto: Número, Texto |
| Dato de servicio | `8:253` | Texto: Etiqueta, Valor |
| Iconos | `4:8` buscar · `4:11` volver · `4:16` sin conexión · `4:19` cerrar · `4:22` check | Trazo de 24 dp |

## Fundamentos

- Variables: colección **Color** (modo «Claro», 26 variables: base, categoría + tinte, capas del vaso) y colección **Dimensiones** (espacio, radio, táctil, filo). Todas tienen alcance (scope) y code syntax WEB `var(--…)`, igual que en `tokens.json`.
- Estilos de texto (Archivo variable, ejes `wdth`/`wght`): Ficha/Nombre, Marca, Sección/Título, Tarjeta/Nombre, Cantidad, Cantidad/Compacta, Control, Cuerpo/Fuerte, Cuerpo, Secundario.
- Tokens para el front: [tokens.json](tokens.json) (colores, tipografía, espaciado, radios, layout, escala del diagrama y animación).

## Para el front (lo que no se ve en las capturas)

- **Números tabulares**: `font-variant-numeric: tabular-nums` en todas las cantidades (la API de Figma no permite fijarlo).
- **Diagrama del vaso**: alto de capa = volumen (ml) × px/ml del tipo de vaso (PET 0,698; cerámica 0,552), mínimo 24 dp. Si la suma pasa del 97 % del interior, se reducen en proporción las capas que superan los 24 dp. Capa 1 (ingrediente 0) abajo. Garnish y «otro» no se dibujan en el vaso. Los valores están en `tokens.json → diagrama`.
- **Lista de insumos**: va de arriba abajo en orden inverso al servido (4, 3, 2, 1), igual que el vaso, y cada fila lleva la muestra de color de su capa.
- **Parámetros**: en dos columnas, filas de 35 dp y 20 dp entre columnas; etiqueta a 16 y número a 32/34. Las medidas
  salen de la app (`web/components/Ficha.tsx`) y están en `tokens.json → layout.ficha`. «Dosis» es el café molido y
  «Rendimiento» el líquido extraído; los valores vienen de `shared/seed/recetas.json` para cada tamaño.
- **Pasos**: sin cantidades; las cantidades solo están en los insumos, que son los que se reescalan.
- **Tamaño no disponible**: segmento con fondo porcelana, texto acero tachado y borde discontinuo; además `aria-disabled`.
- **Fotos**: las 16 fotos generadas están en [fotos/](fotos/) (1024×1280, 4:5), nombradas por `slug`. Las generó la IA de Figma; no tienen derechos de terceros.
- **Concentrado**: chai, matcha y chocolate comparten `tipo_capa = "concentrado"`, pero se dibujan en tres colores (`tokens.json → capa.concentrado.variantes`).

## Contenido de las fichas

Las pantallas 04–07 llevan el contenido real de `shared/seed/recetas.json` (`latte-vainilla-frio` en 12 y 16 oz, `v60` y
`chai-latte`). Las cantidades de 16 oz y los altos de las capas están calculados con el código de la app
(`cantidadPara()` y `web/lib/capas.ts`). Si cambia una de esas recetas, hay que actualizar su ficha.

## Bebidas de la muestra (16)

Espresso: Flat white, Cappuccino, Latte, Latte de vainilla · Filtrado: V60, Chemex, Prensa francesa, Aeropress ·
Frío: Latte vainilla frío, Cold brew, Espresso tonic, Americano frío · Sin café: Chai latte, Matcha latte,
Chocolate caliente, Matcha latte frío.
