# Revisión de diseño y encargo de la v2

2026-12-12. Auditoría de las capturas de `design/capturas/` (tablet Android, 1280×800).
A la clienta le gusta cómo se ve. Pide que se sienta **más profesional, limpio y detallado, con buen
estilo y buena selección tipográfica**. Es un refinamiento, no otro concepto.

**Valoración: buena base, le falta acabado.** Los fallos están en la jerarquía, la alineación y el exceso
de señales compitiendo, no en la idea.

## Qué se conserva

- Paleta porcelana, tostado y acero, con el color reservado a categoría e insumo.
- El diagrama del vaso con las capas en orden de servido.
- La ficha de tres zonas (resultado, montaje, parámetros y pasos) y el riel de categorías.
- Las fotos, con su encuadre común. Los números grandes. Las áreas táctiles de 56–64 dp.

## Prioridad alta

1. **Todo va en negrita.** Nombre 800, cantidades 700, títulos 700, controles 600 y datos 700. Si todo
   pesa, nada destaca. *(Tipografía, jerarquía: ajustar peso, tamaño y color según la importancia.)*
   → Tres niveles por pantalla. En la ficha, primero las cantidades, luego el nombre de la bebida y
   después el resto, en pesos 400–500. Los títulos de sección bajan de tamaño y de peso.

2. **La categoría solo se distingue por color en las tarjetas.** Naranja, rojo y verde se confunden con
   daltonismo. *(Color inclusivo: no depender solo del color.)*
   → Escribir la categoría o agrupar por secciones con su título.

3. **Solo se ven cuatro bebidas completas al abrir.** El trabajo principal es encontrar una en menos de 3 s.
   *(Layout: lo esencial, fácil de encontrar.)*
   → Dos filas completas, ocho bebidas, a 1280×800: foto más baja (cerca de 1:1) y sin el hueco de unos
   26 dp que hoy queda entre el nombre y los tamaños. Los nombres de dos líneas tienen que seguir cabiendo.

4. **«Todas» mezcla categorías sin un orden visible.**
   → Agrupar por categoría, en el mismo orden del riel.

5. **Parámetros apretados y desalineados.** Los números casi tocan su línea, y «Fina» queda unos 5 dp más
   arriba que «93 °C» en la misma fila. *(Layout: alinear para facilitar el escaneo.)*
   → Una sola línea base por fila para etiqueta, número y unidad, y aire constante sobre la línea.

6. **Encabezado de la ficha pegado al panel.** Quedan unos 8 dp bajo el selector y la categoría, frente a
   24–32 en el resto.
   → Recuperar aire sin perder pasos: los 7 del V60 tienen que seguir cabiendo.

## Prioridad media

7. **El montaje repite la misma señal tres veces:** número en la capa, número en círculo y barra de color.
   → Dejar las necesarias y conectar cada capa con su insumo, por ejemplo alineándolos o con una línea
   guía fina. Es el sitio donde gastar el detalle.
8. **El selector de tamaño hace ruido:** tachado, borde discontinuo, relleno gris y esquinas distintas.
   → Un control sereno. El tamaño no disponible se entiende sin tachones ni discontinuas.
9. **Filo de color sobre esquinas redondeadas** en cada tarjeta: se deforma en las puntas y parece plantilla.
   → Resolver la categoría de otra forma (ver 2).
10. **Grosores sin sistema:** contorno del vaso de unos 4 dp, controles de 1,5 y separadores de 1.
    → Definir dos o tres grosores y usarlos igual en vaso, iconos y controles.
11. **Puntos medios por todas partes:** «12 · 16 oz», «Frío · Contiene leche» y notas que empiezan con «·».
    → Separar con espacio, orden o línea nueva.
12. **Búsqueda de 64 dp junto a chips de 56:** no comparten altura ni radio. → Unificar la fila.
13. **Los cuadrados de color del riel parecen la leyenda de una gráfica**, y el de «Todas» no significa nada.

## Prioridad baja

14. El estado sin resultados deja media pantalla vacía: puede ofrecer bebidas parecidas o las categorías.
15. La marca «Órbita» es texto sin ajustar. Basta con cuidar espaciado y proporción; no hace falta un logo.
16. Estados de pulsado, foco y seleccionado dibujados para todos los controles.

## Tipografía

Archivo muy ancha y en peso 800 da carácter, pero también es lo que hace que la interfaz grite.
La elección se decide **viéndola en la ficha real**, no en una hoja de muestra:

- Componer la ficha del latte vainilla frío (12 oz) y un trozo del catálogo con tres candidatas:
  - **A.** Archivo afinada: ancho cercano a 100–108, pesos 400–650, interletraje ajustado en grande.
  - **B.** Instrument Sans o Hanken Grotesk: más neutra y fina de detalle.
  - **C.** Una propuesta propia de la sesión de diseño, con un motivo ligado a la barra.
- Máximo dos familias. Con licencia abierta, disponible en Google Fonts (el front usa `next/font`) y en Figma.
- Tiene que tener cifras tabulares reales, tildes y ñ, y distinguir bien 1/7, 3/8 y 6/0 a 60–90 cm.
- Evitar los clichés de cafetería (serif de alto contraste sobre crema, letra manuscrita) y la
  monoespaciada para datos.
- Elegir una, explicar por qué en dos frases y dejar las tres comparadas en el archivo.

Mínimos que no bajan: cantidades 32, pasos 19/28, texto secundario 16. Contraste AA en todo el texto.

## Reglas de acabado

- Todo sobre una retícula de 4 dp. Espaciado solo de la escala de tokens.
- Menos cajas: separar con espacio antes que con bordes. Radios según el tamaño del elemento.
- Alineación óptica de iconos, números y unidades. Espacio fino y constante entre número y unidad.
- Sin degradados, sin sombras suaves repartidas, sin mayúsculas sostenidas, sin adornos que no informen.
