# Contrato de datos

El tipo de referencia está en [`shared/tipos.ts`](../shared/tipos.ts). Parte de la estructura que
pidió el cliente y añade lo necesario para la ficha de barra.

| Campo pedido            | En el contrato                                                         |
|-------------------------|------------------------------------------------------------------------|
| `nombre: string`        | `nombre` (+ `slug` para URLs)                                          |
| `categoria: string`     | `categoria`: secciones del menú (ver 2026-12-12)             |
| `rendimiento: string`   | `rendimiento` (texto) + `rendimiento_base_oz` (número para escalar)    |
| `ingredientes[]`        | `ingredientes[]` en orden de servido, con `escala` y `tipo_capa`       |
| `pasos: string[]`       | `pasos`                                                                |
| `foto_url: string`      | `foto_url`                                                             |
| Parámetros técnicos     | `parametros` (ratio, dosis, extracción, temperaturas, molienda)        |
| Vaso, hielo, garnish    | `vaso`, `hielo_g`, `garnish`                                           |

## Escalado 12 oz → 16 oz

- `proporcional`: leche, agua, hielo, jarabes. `cantidad × 16 / 12`.
- `por_tamano`: espresso (doble en 8/12, triple en 16), concentrados con medida fija por tamaño.
- `fija`: garnish, pizca de especias.

La función `cantidadPara()` en `shared/tipos.ts` es la lógica de referencia.

## Datos de ejemplo

La sesión de datos publica `shared/seed/recetas.json` (array de `Receta`) lo antes posible para
que el front trabaje con datos reales mientras se monta Supabase.

## Cambios al contrato

_(La sesión de datos anota aquí cada cambio, con fecha.)_

### 2026-12-11 · sesión de datos

1. **`Tamano = 4 | 8 | 12 | 16`** (antes `8 | 12 | 16`). El 4 oz es el formato corto: espresso doble,
   macchiato y cortado no caben con honestidad en "8 oz". El selector de tamaño muestra solo
   `tamanos_disponibles`, que puede tener un único valor. Se exporta `TAMANOS`.
2. **`hielo_g`, `garnish`, `notas` pasan a `X | null` y siempre presentes** (antes `?: X`). Es lo que
   devuelve Postgres para una columna vacía; así la API mapea a `Receta` sin transformar.
3. **`leches_alternativas` y `alergenos` siempre presentes** (`[]` si no aplican; antes opcionales).
4. **Nuevo `ParametrosTecnicos.agua_g`**: agua total vertida (filtrados, cold brew). En filtrados,
   `ingredientes` describe lo que acaba en la taza ("Café filtrado V60 · 280 ml") y la receta de
   extracción (dosis, agua, ratio, tiempo, temperatura, molienda) va en `parametros`.
5. **`foto_url`** admite la URL pública del bucket `fotos-recetas` o una ruta relativa servida por el
   front (`/fotos/<slug>.jpg`, la que usa el seed). `""` = receta sin foto todavía.
6. **`activa`**: la API devuelve también las inactivas (para que Realtime avise cuando una se
   desactiva); el front las filtra.
7. **`actualizada_en`** la pone la base de datos (trigger) en cada cambio; no hace falta enviarla.
8. Nuevo `shared/database.types.ts` con el tipo `Database` para `createClient<Database>()`.

Reglas que ahora valida la base de datos (y `supabase/scripts/validar-seed.ts`): `escala: "por_tamano"`
exige `cantidades_por_tamano` con una cantidad para cada tamaño disponible; `cantidad` > 0; unidades,
capas y escalas dentro de sus listas; al menos un ingrediente y un paso.

### 2026-12-11 (tarde) · sesión de datos: ajustes tras comparar con el Figma

Aprobados por la usuaria. Migración `20261211170000_parametros_por_tamano_y_variante.sql`.

1. **Nuevo `Receta.parametros_por_tamano`** (`ParametrosPorTamano`): lo que cambia en `parametros` en
   cada tamaño distinto del base, p. ej. `{"16": {"dosis_g": 27, "rendimiento_g": 54}}`. Se lee con
   **`parametrosPara(receta, tamano)`**, que fusiona esos cambios sobre `parametros`. La API y el seed lo
   traen siempre (`{}` si nada cambia); en el tipo es opcional porque las copias guardadas en las tablets
   antes de este cambio no lo tienen. Claves: tamaños disponibles, nunca el base. En el seed lo llevan las
   cinco bebidas con triple en 16 oz: latte, americano, mocha, iced latte de avena y latte vainilla frío.
   - `dosis_g` es café **molido** y `rendimiento_g`, espresso **líquido**: con ratio 1:2, el triple son
     27 g → 54 g. El Figma rotula «Dosis» los gramos de líquido (36 / 54 g · shots).
2. **`pasos` sin cantidades** (g, ml, l, oz, shots, piezas, gotas): no se reescalan, así que nombran el
   insumo y la cifra queda en `ingredientes` o `parametros`. Tiempos, °C y cm sí pueden ir. Los vertidos
   de V60 y Chemex se expresan como fracción del agua total. `validar-seed.ts` lo rechaza en el seed; la
   base de datos no, para no bloquear a la encargada al editar.
3. **Nuevo `Ingrediente.variante`** (`VarianteConcentrado = "chai" | "matcha" | "cacao"`), opcional y solo
   con `tipo_capa: "concentrado"`. Colores en `design/tokens.json → capa.concentrado`: `chai` = color base,
   `matcha` y `cacao` = sus `variantes`. Sin `variante` (infusión de hibisco) = color base.

### 2026-12-12 · sesión de datos: menú real del anticafé

Fuente: `docs/menu-anticafe.md` y su PDF. Migración `20261212170000_menu_anticafe.sql`. El seed pasa a tener 65
recetas: 56 del menú (55 visibles; chocolate syrup oculta) y las 9 de ejemplo que no están en él, ocultas.

1. **`Receta.servicio`**: `"aqui" | "llevar"`. Una receta por servicio. Todo el menú es `aqui`.
2. **`categoria`**: se añaden `cold_brew`, `chai`, `matcha_tes`, `cocteleria`, `extras` y `comida`. `filtrado`, `frio` y
   `sin_cafe` quedan solo para las ocultas.
3. **Recetas sin tamaño**: `rendimiento_base_oz: null`, `tamanos_disponibles: []`, `rendimiento: ""`. Todos sus insumos
   son `escala: "fija"`. `Tamano` admite 32.
4. **`temperatura`** puede ser `null` (comida y extras). **`vaso`** puede ser `""` y **`pasos`**, `[]`.
5. **Insumos sin cifra**: `cantidad: null` y `unidad: null`, siempre juntos, con **`medida`** opcional («pizca», «alargar»,
   «½»). Sin `medida`, el menú solo nombra el insumo («Agua natural»).
6. **`Ingrediente.opcion`**: los insumos seguidos con el mismo valor son alternativas y se usa uno. Valores en el seed:
   `jarabe` (cold brew latte syrup), `café` (ginger tonic), `agua` (limonada).
7. **Unidades nuevas**: `sobre`, `lata`, `rodaja`, `diente`.
8. **Funciones de referencia**: `cantidadPara()` y `parametrosPara()` aceptan `null` como tamaño, y `cantidadPara()` puede
   devolver `null`. Nueva **`medidaPara(ing, base, tamano)`**: `{ cantidad, unidad, texto: null }` o
   `{ cantidad: null, unidad: null, texto }`, con `texto: ""` si el menú solo nombra el insumo.
9. **Vacío significa «sin dato», no «no lleva»**, en `hielo_g`, `garnish`, `vaso`, `leches_alternativas` y `alergenos`. La
   app no puede decir «Sin hielo», «Sin garnish» ni «Sin alérgenos». Aunque `alergenos` traiga algo, la lista no está
   completa: solo recoge lo evidente por el nombre del insumo.
10. Las reglas fijas de «Escalado 12 oz → 16 oz» ya no son obligatorias: manda la cifra del menú (el americano lleva lo
    mismo en 12 y en 16 oz).

### 2026-12-12 (más tarde) · capas `licor` y `fruta`, variante `jamaica`

Aprobado por la usuaria. Migración `20261212180000_capas_licor_fruta_jamaica.sql`; solo cambia el color con que se
dibujan los insumos, no las cantidades.

1. **`TipoCapa`** añade **`licor`** (gin, vodka, tequila, mezcal, Licor 43, Controy y Stoli pepino) y **`fruta`** (fresa,
   berries, maracuyá, higo, naranja y toronja). La naranja de adorno del carajillo y la del espresso martini siguen en `garnish`.
2. **`VarianteConcentrado`** añade **`jamaica`**: la jamaica pasa de `otro` a `concentrado` con esa variante, igual que la
   infusión de hibisco de la limonada oculta.
3. Siguen en `otro`: limón y sus concentrados (también el «Concentrado» de Cítricos), canela, tajín, pepino y los sobres de
   té. Extras y comida van enteros en `otro`, porque no llevan vaso.
4. `fruta` puede venir en piezas («1 rodaja»): sin ml ni g no se dibuja capa.

### 2026-12-13 · sesión de datos: vasos, shots y edición desde la app

Reglas en `docs/brief-anadir-recetas.md`. Migraciones `20261213130000_vasos_y_edicion.sql` (esquema y permisos) y
`20261213130100_datos_vasos_y_shots.sql` (datos de las recetas que ya hay, sin volver a cargar el seed).

1. **`shared/vasos.ts`**, nuevo: `VASOS` (id, nombre, servicio, `capacidad_oz` o null), `VasoId`, `vasoPorId()`,
   `capacidadMl()` (30 ml por onza), `ordenarVasos()`, `vasosPorServicio()` y `proponerVasos({categoria, temperatura, nombre})`.
2. **`Receta.vasos: VasoId[]`**: siempre en el orden de `VASOS`, así el primero es de tomar aquí si lo hay. `[]` = comida,
   extras, ocultas y carajillo. Una copia guardada en la tablet antes de hoy no trae el campo.
3. **`Ingrediente.cantidades_por_vaso`**: una clave por cada vaso; `null` = en ese no va. `cantidad` es la del primero. Si en
   el primero no va, `cantidad` es `null` **y `unidad` se conserva**: es la única excepción a «los dos null a la vez».
4. **Leer:** `medidaEnVaso(ing, vaso)` devuelve la `Medida`, o `null` si en ese vaso no va. También `vaEnVaso()` y
   `cantidadEnVaso()`. `medidaPara()` por tamaño se queda para las recetas sin vasos.
5. **Guardar:** `alinearVasos(receta)` ordena los vasos, iguala `cantidad` y pone al día los tamaños antiguos que lee la v7.
   La base rechaza la receta si no cuadran.
6. **Espresso** solo en shots: 1 = sencillo, 2 = doble (`SHOTS`, `textoShot()`), también por vaso. Sin cifra vale (cortado).
7. **Americano y americano frío**: shot doble y sin tamaño.
8. **`servicio`** queda en `aqui` y ya no decide nada.
9. **Permisos:** crear, editar y ocultar, solo encargados. Nadie borra recetas por la API. `actualizada_en` la pone la base
   también al crear.
10. Las ocultas de ejemplo no cumplen todavía las reglas de shots (espresso macchiato, espresso tonic, iced latte de avena)
    ni la de tamaños (V60): la base no deja volver a mostrarlas sin corregirlas.

### 2026-12-13 (noche) · sección `limonadas` y Eliminar

Pedido por la usuaria. Migraciones `20261213200000_categoria_limonadas.sql` y `20261213200100_datos_limonadas.sql`.

1. **`categoria`** añade **`limonadas`**, entre `matcha_tes` y `cocteleria`. La limonada pasa a ella. Pink y dirty lemonade
   siguen en `cocteleria` porque llevan alcohol. `proponerVasos()` trata toda la sección como limonadas.
2. **«Eliminar»** en la app pone `activa = false`: la receta sale de todas las tablets, pero la fila queda en la base y se
   puede recuperar. La API sigue sin permitir `delete`.
