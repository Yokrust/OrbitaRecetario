# Añadir y editar recetas desde la app

Fecha: 2026-12-13. Reglas comunes para las sesiones de diseño, datos y front. Lo marcado con **(usuaria)** lo dijo
quien encarga la app; el resto son decisiones de la coordinación y se pueden discutir con ella.

## Qué se pide (usuaria)

- Un botón **+** arriba a la derecha del catálogo para añadir recetas.
- Se eligen los vasos, el de tomar aquí y el de para llevar, y se agregan las cantidades. **La ilustración del vaso se
  va actualizando** mientras se hace.
- Personalizable, fácil, rápido, intuitivo y **entretenido**. Que no haga falta programar para añadir una bebida.
- El mismo formulario sirve para **editar** las recetas que ya existen y para **ocultarlas** (nunca borrarlas).
- Para escribir hace falta un **código del equipo**, que se pone una vez en cada tablet. Ver no lo necesita.

## Vasos (usuaria)

Catálogo cerrado en `shared/vasos.ts`. «Por ahora» son estos, así que añadir otro debe ser añadir una línea (y el valor
en la validación de la base).

| id | Nombre visible | Servicio | Capacidad | Para qué |
|---|---|---|---|---|
| `taza_espresso` | Taza de espresso | aquí | sin dato | espresso, cortado |
| `taza_5` | Taza de 5 oz | aquí | 5 oz | flat white, V60 / Orea, infusiones |
| `taza_6_7` | Taza de 6-7 oz | aquí | 7 oz | chai, matcha, lattes, dirty chai, chocolate y moka, calientes |
| `taza_8` | Taza de 8 oz | aquí | 8 oz | cappuccino, americano caliente |
| `vaso_largo` | Vaso largo | aquí | sin dato | limonadas, jamaica, jamaica brew, ginger tonic, limonada espresso |
| `vaso_corto` | Vaso corto | aquí | sin dato | lattes fríos, cold brew, cold brew latte, malcriado, moka, chocolate, strawberry brew, chai, dirty chai y matcha, fríos |
| `llevar_12` | Vaso de 12 oz | llevar | 12 oz | todas las calientes, menos el flat white |
| `llevar_16` | Vaso de 16 oz | llevar | 16 oz | todas las frías |
| `llevar_32` | Vaso de 32 oz | llevar | 32 oz | solo limonadas, menos la limonada espresso; y coctelería |

La **coctelería** se sirve siempre en los vasos para llevar de 16 y 32 oz: en esas recetas no hay «tomar aquí / para
llevar», solo el tamaño.

Las reglas de la última columna deciden qué vaso se **propone** primero, no prohíben elegir otro. No se inventa la
capacidad de los que no la tienen: el dibujo se llena en proporción, sin escala ni cifra en pantalla.

### Vaso de cada receta actual (para tomar aquí)

- `taza_8`: americano, cappuccino.
- `taza_5`: flat-white, infusion-caliente, v60 (sigue oculta).
- `taza_6_7`: latte, latte-caramelo, latte-vainilla, latte-irish-cream, latte-cinnamon-hazelnut, mocha, chai-latte,
  dirty-chai, matcha-latte, chocolate-caliente, earl-grey (este último es **supuesto**: lleva 180 ml de leche).
- `taza_espresso`: espresso, cortado.
- `vaso_largo`: limonada, jamaica-brew, ginger-tonic.
- `vaso_corto`: el resto de las frías. La usuaria confirmó ahí americano-frio, infusion-fria y chai-tonic.
- Coctelería: `llevar_16` o `llevar_16` + `llevar_32`, según los tamaños que ya tienen. **Carajillo no se toca**: sigue
  en duda (12 o 16 oz).
- Extras, comida y demás ocultas: sin vaso.
- El americano y el americano frío dejan de ofrecer 12 / 16 oz: sus cantidades eran para tomar aquí.

Las cantidades **para llevar** siguen sin conocerse. No se rellenan: las pondrá el equipo con Editar.

## Shots (usuaria)

El espresso **nunca** se muestra ni se pide en ml o g, porque la calibración cambia cada día. Solo hay dos valores:
**1 shot sencillo** y **1 shot doble**.

- En datos: `unidad: "shot"`, `cantidad: 1` (sencillo) o `2` (doble). No «2 shots» en pantalla.
- Americano y americano frío pasan de 40 ml a shot doble, y desaparece la nota «doble espresso».
- El cortado sigue sin medida de espresso: es una duda abierta.
- El volumen con que se dibuja el shot es solo del dibujo y no aparece en ningún texto ni suma.

## Datos

Una fila por bebida y temperatura, como ahora. Todo es **aditivo**: las tablets con la versión publicada (v7) tienen que
seguir funcionando con la base ya migrada.

- `Receta.vasos: VasoId[]` (`text[]`, por defecto `{}`): todos los vasos en que se sirve, de aquí y para llevar.
- `Ingrediente.cantidades_por_vaso?: Partial<Record<VasoId, number | null>>`: si existe, trae una clave por **cada** vaso
  de `vasos`, en la misma `unidad`; `null` = en ese vaso no lleva ese insumo. Si no existe, la cantidad es la misma en
  todos. `cantidad` conserva la del primer vaso.
- Recetas nuevas: `tamanos_disponibles: []`, `rendimiento_base_oz: null`, `rendimiento: ""`, `escala: "fija"`.
- `cantidadPara` / `medidaPara` de referencia por vaso en `shared/`.
- En la coctelería con 16 y 32 oz se añade `cantidades_por_vaso` a partir de `cantidades_por_tamano`, sin quitar lo
  antiguo, porque lo usa la v7. Editar una receta no puede dejar los dos en desacuerdo.
- `servicio` queda en `aqui` y deja de decidir nada: el servicio lo da el vaso.

## Código del equipo

- Es la contraseña de **un** usuario de Supabase Auth con correo fijo, `equipo@recetario.orbita`, dado de alta en
  `encargados`. El formulario solo pide el código; el correo va fijo en el front. Se reutiliza la seguridad que ya hay.
- Lo crea la usuaria en el panel. **Nadie lo pide por chat, lo escribe en un archivo ni lo inventa.**
- Como la dirección es pública: al menos 10 caracteres, con letras y números. Nada de PIN de 4 dígitos.
- El cliente que **escribe** guarda la sesión; el que **lee** sigue siendo anónimo y separado, para que una sesión
  caducada nunca deje a la barra sin recetas.
- Ninguna clave secreta en `web/`.

## El formulario

Pantalla completa, tablet en horizontal (1280×800), a un brazo de distancia y con las manos mojadas. El **vaso grande es
el protagonista** y está siempre a la vista.

1. **Qué es**: nombre, sección del menú, caliente o frío. Con eso ya se propone el vaso.
2. **En qué se sirve**: los vasos dibujados con su forma real, no una lista. Uno para tomar aquí y, si se quiere, los de
   para llevar. Al elegir, el vaso grande cambia de forma.
3. **Qué lleva**: se toca un insumo y **cae en el vaso**. Primero los que ya usa el recetario, con buscador; si no está,
   se crea con un nombre y qué es (leche, jarabe, agua…), que le da el color. La cantidad se ajusta con − / + grandes, se
   puede escribir, y la capa sube y baja al momento. Espresso: solo Sencillo / Doble. Se admite sin cifra («alargar»,
   «pizca»). Se puede reordenar (también sin arrastrar), cambiar y quitar.
4. **Por vaso**: los insumos se escriben una vez y se cambia de vaso para poner sus cantidades. Las de un vaso nuevo
   empiezan **vacías**, con un botón para copiar las del otro: nunca se copian solas, porque para llevar son distintas.
5. **Más detalles**, opcional y plegado: foto (cámara o archivo), garnish, hielo, pasos, notas, alérgenos.
6. **Guardar**: aparece al instante en todas las tablets y se llega a la ficha nueva.

Reglas:

- Obligatorio solo nombre, sección, temperatura (si es bebida), un vaso (si es bebida) y un insumo. Los errores dicen qué falta y
  dónde. En comida y extras no hay temperatura, vaso ni dibujo.
- Si lo medido en ml pasa de la capacidad conocida, se avisa sin bloquear (la leche se puede medir antes de texturizar).
- Salir a medias no pierde nada: borrador en la tablet, con opción de descartarlo.
- Guardar necesita internet. Sin red se puede rellenar; al guardar se dice qué pasa y el borrador queda.
- Si otra tablet cambió la receta mientras se editaba, se avisa en vez de pisarla (comparar `actualizada_en`).
- Nombre repetido con la misma temperatura: avisar y ofrecer editar la existente.
- Al editar no se pierde nada de lo que el formulario no enseña (`opcion`, `nota`, `variante`, parámetros…).
- Alérgenos: se sigue diciendo «sin revisar»; nunca «sin alérgenos».
- `prefers-reduced-motion` respetado; objetivos táctiles de al menos 56 dp.

## En la ficha

- Muestra el vaso con su nombre y su forma real.
- Si la receta tiene vasos de los dos servicios, selector **Tomar aquí / Para llevar**; si solo tiene de uno, no aparece.
- Con varios vasos en un servicio (16 y 32 oz), selector de vaso.
- Botón **Editar**, discreto.

## Reparto

| Sesión | Carpeta | Entrega |
|---|---|---|
| Diseño | `design/` | Pantallas en Figma, capturas y medidas en `design/v3/README.md` |
| Datos | `supabase/`, `shared/` | `shared/vasos.ts`, tipos, migración, seed y pruebas |
| Front | `web/` | Formulario, vasos nuevos, ficha, código del equipo |

Nadie aplica migraciones a la base real ni publica: lo hace la coordinación, con el sí de la usuaria.
