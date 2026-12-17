# Que la app se adapte a cualquier pantalla

Fecha: 2026-12-14. Pedido de la usuaria: «Hazla también para que se pueda usar en celular y en diferentes dispositivos,
que se adapte».

## Cómo está hoy (v10, publicada)

Diseñada para la tablet Android de la barra en horizontal (1280×800). Capturas del 2026-12-14:

- **Celular vertical (390×844):** el catálogo se corta por la derecha (el documento mide 528 de ancho) y las tarjetas
  quedan diminutas y montadas. La ficha mide 720 de ancho: hay que desplazarse de lado. El formulario se ve entero pero
  reducido al 46 %, con letra de unos 7 px en el lado del vaso.
- **Celular horizontal (844×390):** la ficha mide 1152 de alto; el formulario queda reducido y apretado.
- **Tablet vertical (800×1280):** funciona, pero desaprovecha el espacio: riel ancho, vaso pequeño y mucho hueco.
- **Ordenador (1440×900):** se ve como la tablet, con huecos.
- El manifiesto fija `orientation: "landscape"`: instalada en un celular, la app no gira.

## Qué se pide

Toda la app usable y cómoda en celular (vertical y horizontal), tablet vertical y ordenador: catálogo, ficha (Tomar aquí /
Para llevar, vasos, «Falta»), código del equipo, formulario completo (añadir, editar, eliminar, foto, borrador, avisos) y
sin conexión. Ninguna función se queda fuera en el celular.

## Reglas

1. **La tablet en horizontal no cambia.** Desde 1240 de ancho (`barra`) todo queda como en la v10, píxel a píxel. Es la
   pantalla de trabajo de la barra.
2. Tamaños de referencia: 360×740 y 390×844 (celular), 844×390 (celular horizontal), 800×1280 (tablet vertical),
   1024×768, 1440×900 y 1920×1080 (ordenador).
3. Nada se desplaza de lado. Nada se reduce con `zoom` para caber: se recoloca.
4. En el celular las cantidades siguen siendo lo más grande y legible de la ficha, con el vaso a la vista. Letra mínima 14,
   y objetivos táctiles de 48 o más (56 en la barra).
5. Teclado de Android abierto (tapa cerca de la mitad en vertical): el nombre, el buscador de insumos y el código siguen
   visibles. Las cifras usan el teclado propio.
6. Muescas y barras del sistema: respetar `env(safe-area-inset-*)`.
7. En ordenador: ratón y teclado (estados de hover y foco, Escape, Enter), y un ancho máximo razonable para que las
   cantidades no queden lejos del vaso.
8. Mismos colores, letra, vasos y movimiento. Lo nuevo es la disposición.
9. Instalada, que gire en celular y tablet (`orientation` deja de ser `landscape`).

## Reparto

1. **Diseño** (`design/`): pantallas de celular, celular horizontal, tablet vertical y ordenador en Figma, con medidas y
   comportamiento en `design/v4/README.md`.
2. **Front** (`web/`): adaptarlo siguiendo eso, sin cambiar la vista de la barra. Probarlo en todos los tamaños.
3. **Coordinación:** revisar y publicar con el sí de la usuaria.

Nadie publica ni toca la base real.
