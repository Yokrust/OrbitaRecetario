# Pasar el menú real a la app

Fuente: `docs/fuentes/menu-anticafe-recetario.pdf` (hojas del 18/08/2026). **El PDF manda.** Sustituye a las
recetas de ejemplo, que inventamos nosotros.

## Decisiones de la usuaria (2026-12-12)

- La cafetería es un **anticafé**: las bebidas del PDF son **para tomar ahí**. También vende **para llevar, con
  otras cantidades**, que todavía no tenemos.
- La marca de la app sigue siendo **Órbita**. «Anticafé» es el tipo de local, no el nombre.
- Bebidas sin tamaño en el menú: **sin tamaño**. Cantidades exactas, sin escalar.
- Las 9 recetas de ejemplo que no están en el menú se **ocultan** (`activa: false`), no se borran.
- «Cold brew latte Syrup»: se **elige un** jarabe de los tres.

## Regla principal

No inventar nada. Si el menú no da una cantidad, un paso, un parámetro o un tamaño, queda vacío o con las
palabras del menú («alargar con tónica»). En las recetas de ejemplo que se corrigen (latte, mocha, chai…) se
quitan también los parámetros, pasos, notas y leches alternativas inventados.

## Cambios al contrato

| Necesidad | Propuesta |
|---|---|
| Para tomar aquí o para llevar | `servicio: "aqui" \| "llevar"`. Todo el PDF es `aqui`. Una receta por servicio. |
| Secciones del menú | Categorías nuevas: `cold_brew`, `chai`, `matcha_tes`, `cocteleria`, `extras`, `comida`. Se conservan `filtrado`, `frio` y `sin_cafe` para las ocultas. |
| Sin tamaño | `rendimiento_base_oz: null`, `tamanos_disponibles: []`, `rendimiento: ""` |
| Cócteles de 32 oz | `Tamano` admite 32 |
| Comida y extras | `temperatura: null`, `vaso: ""` |
| Sin cifra | `cantidad: null` con `medida` de texto («pizca», «alargar», «½ del vaso») |
| Unidades nuevas | `sobre`, `lata`, `rodaja`, `diente` |
| Elegir uno de varios | `opcion?: string`: los insumos con el mismo valor son alternativas |
| Sin pasos | `pasos` puede ir vacío |

Caliente y frío son recetas separadas, con `temperatura`. Los nombres finales los decide la sesión de datos.

## Recetas: 56

- **Espresso (18):** americano ×2, espresso, cortado, cappuccino, flat white, latte ×2, latte caramelo ×2, latte
  vainilla ×2, latte Irish cream ×2, latte cinnamon-hazelnut, moka ×2, malcriado. (×2 = caliente y frío)
- **Cold brew (6):** cold brew, cold brew latte, cold brew latte syrup, ginger tonic, jamaica brew, strawberry brew.
- **Chai (6):** chai latte ×2, chai fresa, chai tonic, dirty chai ×2.
- **Matcha, tés, chocolate y limonada (9):** matcha latte ×2, matcha fresa, Earl Grey, infusión caliente, infusión
  fría, chocolate ×2, limonada (mineral o natural).
- **Coctelería (11):** carajillo, espresso martini, gin tonic raspberry, gin tonic toronja, pink lemonade, dirty
  lemonade, Stoli pepino, mezcalita jamaica, mezcalita maracuyá, fig, cítricos.
- **Extras (3):** cold foam, chocolate syrup, mayo chiltepín.
- **Comida (3):** chapata pesto y salami, jamón y queso, greens n mayo.

## Correcciones al transcribir

- «Capuccino» → **Cappuccino**.
- Espresso y cortado están en la columna «Frío», pero se sirven calientes → `caliente`.
- Cortado: en la bebida van **40 ml** de leche. Los 100 ml son lo que se texturiza, y van en la nota.
- Shot doble = 2 shots (40 ml según el americano). Shot sencillo = 1 shot, sin convertir a ml en la ficha.
- Latte vainilla / Irish cream → dos recetas con las mismas cantidades, para poder buscarlas por nombre.
- Limonada como base (pink, dirty y Stoli): desglosar 1 limón + 45 ml de concentrado + agua mineral. Pink y dirty
  llevan 1 limón más: 2 limones y 45 ml en 16 oz; 3 limones y 90 ml en 32 oz.
- Cócteles con 16 y 32 oz: usar `por_tamano` con las cifras del menú (pink lemonade: fresa 30 y 50 ml, no el doble).
- «15 g fresa al fondo» va primero. En lo demás se respeta el orden del menú.

## Dudas para la usuaria (no resolver por cuenta propia)

1. **Cóctel sin nombre** (2 pumps de jarabe simple, 30 ml de tequila): receta cortada en la foto. No se carga.
2. **Cortado:** el menú no dice cuánto espresso lleva.
3. **Matcha:** 15–16 g por vaso es mucho si es polvo puro. ¿Es una mezcla endulzada o ya preparada?
4. **Carajillo:** está en la columna de 16 oz, pero dice «Bebida de 12 oz».
5. **Chocolate syrup:** solo dice 40 g de cocoa. Falta el resto: se carga oculta.
6. **Ginger tonic:** «½ agua tónica, ½ ginger tonic». ¿El segundo es ginger ale?
7. **Mezcalita maracuyá:** 60, 15 y 30 sin unidad. Se supone ml.
8. **Americano:** dice 12 y 16 oz con una sola cantidad. Se usa la misma en los dos.
9. **Orden de servido:** el menú no lo indica.
10. **Cantidades para llevar:** faltan todas.

Añadidas por la sesión de datos al cargar el menú (2026-12-12):

11. **Hielo:** solo lo menciona el americano frío, y sin cantidad. ¿Cuánto llevan las demás bebidas frías?
12. **Ginger tonic, los ½:** ¿medio vaso o media lata? El strawberry brew se mide en latas. Se muestra «½».
13. **Temperatura de los cócteles:** el menú no la da. Se marcaron todos como fríos, también el carajillo.
14. **Cítricos:** «45 g concentrado», ¿de limón? Se muestra «Concentrado».
15. **Fig y Cítricos en gramos**, licor incluido, cuando los demás cócteles van en ml. ¿Se pesan de verdad?
16. **Fresa:** en ml en chai fresa y pink lemonade, y en g en matcha fresa y strawberry brew. ¿Es el mismo producto?
17. **Carajillo:** «15 ml syrup», ¿jarabe simple?
18. **Comida:** jamón y queso y greens n mayo no dicen qué pan llevan.
19. **Alérgenos por confirmar:** la avellana del cinnamon-hazelnut y el pesto (frutos secos), y el pan (gluten).
20. **Foto del chai latte:** lleva canela encima, y la receta del menú no.

Añadidas al poner los vasos (2026-12-13). La 8 queda resuelta: los americanos van en taza de 8 oz y vaso corto, sin tamaños.

21. **V60 (oculto):** se le asignó la taza de 5 oz, pero su receta de ejemplo da 280 ml, casi el doble de lo que cabe.
22. **Earl Grey:** la taza de 6-7 oz es un supuesto.
23. **Flat white y chocolate caliente:** la leche (y el chocolate) ya llenan su taza, 150 de 150 ml y 210 de 210. ¿Se miden
    antes de texturizar y no se sirven enteros, o la taza es más grande?
24. **Capacidad** de la taza de espresso, el vaso largo y el vaso corto: sin dato.

## Alérgenos

El menú no los trae. Solo se marca lo evidente por el nombre del insumo (leche, crema, queso, mayonesa). Una lista
vacía significa **«sin revisar»**: la app no puede decir «Sin alérgenos».
