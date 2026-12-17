# Órbita · Base de datos del recetario (Supabase)

Aquí está todo lo de la nube: esquema, seguridad, sincronización en tiempo real, fotos y datos de
ejemplo. El contrato que comparten base de datos y front está en
[`shared/tipos.ts`](../shared/tipos.ts) (cambios anotados en
[`docs/contrato-datos.md`](../docs/contrato-datos.md)).

```
supabase/
├── config.toml                      configuración para el entorno local (Supabase CLI)
├── migrations/
│   ├── 20261211150000_esquema_recetas.sql      tabla, restricciones, índices, trigger, búsqueda
│   ├── 20261211150100_seguridad_encargados.sql RLS, tabla de encargados
│   ├── 20261211150200_realtime_y_fotos.sql     Realtime y bucket fotos-recetas
│   ├── 20261211170000_parametros_por_tamano_y_variante.sql
│   ├── 20261212170000_menu_anticafe.sql        categorías del menú, servicio, sin tamaño, sin cifra
│   ├── 20261212180000_capas_licor_fruta_jamaica.sql
│   ├── 20261213130000_vasos_y_edicion.sql      vasos, cantidades por vaso, permisos para editar desde la app
│   ├── 20261213130100_datos_vasos_y_shots.sql  pone vaso a las recetas que ya hay y el espresso en shots
│   ├── 20261213200000_categoria_limonadas.sql  sección limonadas (solo añade el valor)
│   └── 20261213200100_datos_limonadas.sql      pasa la limonada a su sección
├── seed.sql                         GENERADO desde shared/seed/recetas.json (no editar a mano)
└── scripts/
    ├── validar-seed.ts              valida el JSON contra el contrato
    ├── probar-pglite.mjs            prueba migraciones + seed + RLS sin Docker
    ├── fixtures/                    recetas de antes de cada cambio, para probar las migraciones sobre una base con datos
    └── generar-seed.ts              valida y escribe seed.sql (--check: comprueba que esté al día)
shared/
├── tipos.ts                         contrato: Receta, cantidadPara(), parametrosPara()…
├── vasos.ts                         catálogo de vasos, propuesta y cantidades por vaso
├── database.types.ts                tipo Database para createClient<Database>()
└── seed/recetas.json                56 recetas del menú + 9 de ejemplo ocultas (fuente de verdad del seed)
```

## Modelo de datos

**Una tabla `public.recetas`, una fila por bebida.** Ingredientes y parámetros técnicos son
columnas `jsonb`; pasos, tamaños, leches y alérgenos son arrays de Postgres.

Por qué JSONB y no tablas relacionales (`ingredientes`, `pasos`, `parametros`…):

- **La API devuelve un `Receta` tal cual.** `select *` sobre `recetas` produce exactamente la forma de
  `shared/tipos.ts`, sin joins ni reensamblar arrays en el front. Se comprobó campo a campo: cada fila
  convertida a JSON es idéntica a su objeto en `recetas.json` (salvo `actualizada_en`).
- **Una receta se lee, se edita y se sincroniza entera.** Nadie consulta "todas las recetas con 30 ml
  de jarabe"; la barra abre una ficha. Con JSONB, editar una receta es *un* `UPDATE` → *un* evento
  Realtime con la receta completa. Con tablas hijas, cambiar el orden de servido serían varios
  borrados e inserciones, varios eventos sueltos y un estado intermedio visible en las tablets.
- **El orden de servido es el orden del array**, sin columna `posicion` que mantener.
- **El volumen es mínimo** (decenas de recetas): no hay ganancia de rendimiento en normalizar.

Lo que se pierde con JSONB (integridad dentro del documento) se recupera con `CHECK`:
`ingredientes_validos()` y `parametros_validos()` comprueban tipos, listas cerradas (unidad, capa,
escala), cantidades > 0, al menos un ingrediente, y que un insumo `por_tamano` traiga cantidad para
cada tamaño disponible.

| Columna | Tipo | Restricción |
|---|---|---|
| `id` | `uuid` | PK, `gen_random_uuid()` |
| `slug` | `text` | único, `^[a-z0-9]+(-[a-z0-9]+)*$` |
| `categoria` | enum `categoria_receta` | `espresso` · `cold_brew` · `chai` · `matcha_tes` · `limonadas` · `cocteleria` · `extras` · `comida` (y `filtrado` · `frio` · `sin_cafe`, solo en las ocultas) |
| `servicio` | enum `servicio_receta` | queda en `aqui`; ya no decide nada: el servicio lo da cada vaso |
| `temperatura` | enum `temperatura_receta` | `caliente` · `frio`; `null` en comida y extras |
| `rendimiento_base_oz` | `smallint` | debe estar en `tamanos_disponibles`; `null` = sin tamaño |
| `vasos` | `text[]` | ids de `shared/vasos.ts`, sin repetir; `{}` = sin vaso |
| `tamanos_disponibles` | `smallint[]` | solo 4/8/12/16/32; `{}` si no tiene tamaño |
| `ingredientes` | `jsonb` | `Ingrediente[]` no vacío, en orden de servido; `cantidades_por_vaso` con una clave por vaso; espresso solo en 1 o 2 shots |
| `pasos` | `text[]` | sin textos vacíos; `{}` si el menú no da pasos |
| `parametros` | `jsonb` | `ParametrosTecnicos`, para el tamaño base |
| `parametros_por_tamano` | `jsonb` | cambios por tamaño disponible no base; `{}` si no hay |
| `hielo_g`, `garnish`, `notas` | `integer` / `text` | `null` = sin dato |
| `leches_alternativas`, `alergenos` | `text[]` | `{}` por defecto |
| `foto_url` | `text` | URL pública o ruta relativa; `''` = sin foto |
| `activa`, `orden` | `boolean`, `integer` | |
| `actualizada_en` | `timestamptz` | la pone un trigger al crear y en cada cambio |

**Índices:** GIN trigram sobre `f_unaccent(lower(nombre))` (búsqueda sin acentos, subcadena y
erratas), `(categoria, orden)` para el riel de categorías y `(orden)` para «Todas».

**Búsqueda:** `supabase.rpc("buscar_recetas", { q: "capuchino" })` → `Receta[]` (encuentra
«Cappuccino»). Con unas decenas de recetas el front también puede filtrar en local (y así funciona sin
conexión); para que coincida con la base de datos, normaliza igual:
`texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()`.

## Seguridad

| Quién | Cómo se conecta | Recetas | Fotos |
|---|---|---|---|
| Tablets de barra | clave anónima (rol `anon`) | leer todas | descargar por URL pública |
| Usuario autenticado cualquiera | sesión | leer | — |
| **Encargado** (fila en `public.encargados`) | sesión | crear, editar, ocultar | subir, reemplazar, borrar |

- RLS activo en `recetas`, `encargados` y en `storage.objects` para el bucket.
- Además, a `anon` se le retiran los privilegios de escritura sobre `recetas` (Supabase los concede por
  defecto); aunque una política se borrara por error, la clave anónima no podría escribir.
- **Nadie borra recetas por la API**, tampoco un encargado: se ocultan con `activa = false`. Borrar de verdad, solo
  desde el panel.
- `public.encargados` no se puede tocar desde la API: se edita solo desde el panel.
- `supabase.rpc("es_encargado")` devuelve `true`/`false` para el usuario actual (para mostrar u ocultar
  la edición en el front).
- Las tablets leen también las recetas con `activa = false` y el front las oculta. Si la base de datos
  las escondiera, Realtime no avisaría a las tablets cuando una receta se desactiva.

## 1 · Crear el proyecto gratis en supabase.com

1. Entra en <https://supabase.com> → **Start your project** y crea una cuenta (GitHub o correo).
2. **New project**: organización con plan **Free**, nombre `orbita-recetario`, una contraseña fuerte
   para la base de datos (guárdala en el gestor de contraseñas) y la región más cercana a la cafetería.
3. Espera ~2 minutos a que el proyecto esté listo.
4. **Authentication → Sign In / Providers**: desactiva **Allow new users to sign up**. Los encargados
   se crean a mano (paso 4); nadie más debe poder registrarse.

> Plan gratis: 500 MB de base de datos y 1 GB de archivos sobran para el recetario. Un proyecto gratis
> **se pausa tras 7 días sin actividad**; con las tablets abriendo la app cada día no pasa, pero si la
> cafetería cierra una temporada habrá que reactivarlo desde el panel (botón *Restore*). Consulta los
> límites vigentes en <https://supabase.com/pricing>.

## 2 · Aplicar las migraciones

**Opción A — con Supabase CLI** (recomendada; no necesita Docker para esto). Los comandos son de la
versión 3 del CLI (`npx supabase@3`); en ella `db push` apunta a la base local salvo que se pase
`--remote`. Desde la raíz del proyecto (`OrbitaAppRecetas/`, donde está la carpeta `supabase/`):

```bash
npx supabase@3 login
```

```bash
npx supabase@3 link --project-ref <REF_DEL_PROYECTO>
```

```bash
npx supabase@3 db push --remote
```

El *project ref* es el identificador que aparece en la URL del panel
(`supabase.com/dashboard/project/<REF>`). `link` pide la contraseña de la base de datos.

**Opción B — sin instalar nada:** en el panel, **SQL Editor → New query**, pega el contenido de cada
archivo de `supabase/migrations/` **en orden** (`…11150000`, `…11150100`, `…11150200`, `…11170000`, `…12170000`, `…12180000`, `…13130000`, `…13130100`, `…13200000`,
`…13200100`) y pulsa **Run** después de cada uno.

## 3 · Cargar las recetas en una base nueva

> **Solo en una base vacía.** El seed sobrescribe las recetas que trae. Desde que el equipo edita en la app, volver a
> cargarlo borraría sus cambios, también con `--include-seed`. Los cambios de datos van en una migración, como
> `20261213130100_datos_vasos_y_shots.sql`.

Con la CLI (después de `link`):

```bash
npx supabase@3 db push --remote --include-seed
```

O en **SQL Editor**: pega `supabase/seed.sql` y **Run**. Ejecútalo aparte de las migraciones, no en la misma
consulta: usa categorías nuevas y Postgres solo las admite una vez confirmada la migración.

Para cambiar los datos del seed, edita `shared/seed/recetas.json` y regenera:

```bash
node supabase/scripts/generar-seed.ts
```

(Node 22.18 o superior ejecuta los `.ts` directamente. El script valida el JSON antes de escribir; si
algo no cumple el contrato, dice qué receta y qué campo. El aviso `MODULE_TYPELESS_PACKAGE_JSON` de
Node es inofensivo.)

## 4 · Crear el código del equipo

El código es la contraseña de un usuario compartido. Lo eliges y lo escribes tú en el panel: no lo mandes por chat ni lo
guardes en un archivo del proyecto.

1. Panel de Supabase → **Authentication → Users → Add user → Create new user**.
   - Correo: `equipo@recetario.orbita` (tal cual; no hace falta que exista).
   - Contraseña: el código del equipo. Al menos 10 caracteres, con letras y números.
   - Marca **Auto Confirm User** y crea el usuario.
2. **SQL Editor → New query**, pega esto y pulsa **Run**:

   ```sql
   insert into public.encargados (user_id, nombre)
   select id, 'Equipo de barra' from auth.users where email = 'equipo@recetario.orbita'
   on conflict (user_id) do nothing
   returning nombre;
   ```

   Tiene que salir una fila, «Equipo de barra». Si no sale ninguna, el usuario no existe (revisa el correo del paso 1) o
   ya era encargado.
3. Comprueba en **Authentication → Sign In / Providers** que **Allow new users to sign up** está desactivado.

**Cambiar el código:** en **Users**, abre el usuario y ponle otra contraseña. Una tablet que ya había entrado puede seguir
dentro.

**Cortar el acceso ya** (se perdió una tablet, se filtró el código): quita al equipo de los encargados. Deja de poder
guardar al momento, en todas las tablets; ver recetas sigue funcionando. Después cambia el código y repite el paso 2.

```sql
delete from public.encargados where user_id = (select id from auth.users where email = 'equipo@recetario.orbita');
```

### Añadir un vaso

1. Una línea en `VASOS` (`shared/vasos.ts`), en el sitio en que deba salir.
2. Una migración nueva con `create or replace function public.vasos_admitidos()` y la lista completa de ids.
3. Su dibujo en `web/`. Aplica la migración antes de publicar la app. No quites ids que alguna receta use.

## 5 · Conectar el front

En **Project Settings → API Keys** (o el botón **Connect** del panel) copia la URL del proyecto y la
clave pública (*anon public*, o la nueva *publishable key* `sb_publishable_…`; las dos sirven). Crea
`web/.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<REF_DEL_PROYECTO>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<clave anon o publishable>
```

Estas dos son públicas por diseño (van dentro de la app de las tablets); la seguridad la ponen las
políticas RLS. **Nunca** pongas la `service_role` / *secret key* en el front ni en `NEXT_PUBLIC_*`.

### Leer las recetas y mantenerlas sincronizadas

```ts
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../shared/database.types";
import type { Receta } from "../shared/tipos";

export const supabase = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
);

export async function cargarRecetas(): Promise<Receta[]> {
  const { data, error } = await supabase.from("recetas").select("*").order("orden");
  if (error) throw error;
  return data; // ya es Receta[]: incluye inactivas, filtra con r.activa
}

/** Llama a `alCambiar` con la lista completa cada vez que algo cambia en la nube. */
export function sincronizarRecetas(alCambiar: (recetas: Receta[]) => void) {
  let recetas = new Map<string, Receta>();
  const emitir = () => alCambiar([...recetas.values()].sort((a, b) => a.orden - b.orden));

  const canal = supabase
    .channel("recetas-barra")
    .on("postgres_changes", { event: "*", schema: "public", table: "recetas" }, (cambio) => {
      if (cambio.eventType === "DELETE") recetas.delete(cambio.old.id!);
      else recetas.set(cambio.new.id, cambio.new as Receta);
      emitir();
    })
    .subscribe(async (estado) => {
      // Al (re)conectar se recarga todo: cubre los cambios ocurridos mientras la tablet estuvo sin red.
      if (estado === "SUBSCRIBED") {
        recetas = new Map((await cargarRecetas()).map((r) => [r.id, r]));
        emitir();
      }
    });

  return () => supabase.removeChannel(canal);
}
```

- `INSERT` y `UPDATE` traen la receta completa en `cambio.new`; `DELETE` trae solo `cambio.old.id`.
- Guarda la última lista en `localStorage`/IndexedDB con la hora, para el estado «Sin conexión ·
  mostrando recetas guardadas a las 14:05».

### Guardar una receta (solo encargados)

Con un cliente aparte del que lee, que sí guarda la sesión. Pasa siempre la receta por `alinearVasos()`.

```ts
const { id, actualizada_en, ...campos } = alinearVasos(receta); // shared/vasos.ts
const { data, error } = await sbEquipo
  .from("recetas")
  .update(campos)
  .eq("id", id)
  .eq("actualizada_en", actualizada_en) // el texto que llegó, sin pasarlo por Date: perdería los microsegundos
  .select()
  .maybeSingle();
if (error) throw error; // error.message trae el nombre de la regla incumplida: recetas_cantidades_por_vaso_validas…
if (!data) {
  // Nadie la guardó: otra tablet la cambió antes, o la sesión ya no es de un encargado (rpc "es_encargado").
}
```

- Al crear, `insert(campos).select().single()`. Hace falta un `slug` único: si se repite, el error es `23505`.
- `orden` vale 0 si no se manda, y la receta saldría la primera de su sección.
- `garnish`, `notas` e `hielo_g` vacíos van como `null`, no como `""`. `hielo_g`, en gramos enteros.
- Sube la foto antes y guarda su URL junto con lo demás, en un solo cambio.

### Fotos (solo encargados)

```ts
await supabase.auth.signInWithPassword({ email, password });

const ruta = `${receta.slug}.jpg`;
const { error } = await supabase.storage
  .from("fotos-recetas")
  .upload(ruta, archivo, { upsert: true, contentType: "image/jpeg", cacheControl: "3600" });
if (error) throw error;

const { data } = supabase.storage.from("fotos-recetas").getPublicUrl(ruta);
// ?v= evita que las tablets sigan viendo la foto anterior desde la caché
await supabase.from("recetas").update({ foto_url: `${data.publicUrl}?v=${Date.now()}` }).eq("id", receta.id);
```

El bucket acepta JPEG, PNG y WebP de hasta 5 MB. Recomendado: 1200×1500 px (4:5), WebP o JPEG ~80 %.

## Desarrollo local (opcional, requiere Docker)

```bash
npx supabase@3 start
```

```bash
npx supabase@3 db reset
```

`start` levanta Postgres, API, Realtime, Storage y Studio (<http://127.0.0.1:54323>) y muestra la URL y
la clave anónima locales para `web/.env.local`. `db reset` borra la base local, aplica las migraciones y
carga `seed.sql`.

## Cómo se validó

En la máquina de desarrollo no había Docker ni Supabase CLI, así que no se pudo levantar el stack de
Supabase. En su lugar, las migraciones y el seed se aplicaron sobre **PGlite** 0.6.3 (Postgres compilado a
WASM, con `unaccent` y `pg_trgm`) con un stub mínimo de lo que aporta Supabase (roles `anon` y
`authenticated`, `auth.uid()`, `auth.users`, tablas de `storage`, publicación `supabase_realtime` y los
privilegios por defecto). La prueba está en `supabase/scripts/probar-pglite.mjs`
(`cd supabase/scripts && npm install && npm run probar`). Se comprobó:

- las 8 migraciones y el seed aplican sobre una base vacía y sobre una con datos, y el seed se puede ejecutar dos veces
  sin duplicar;
- la base con las 65 recetas del 2026-12-12, migrada y sin volver a cargar el seed, queda igual que `recetas.json`, y solo
  cambian los vasos, los dos americanos y la coctelería de 16 y 32 oz;
- cada fila de `recetas` convertida a JSON es idéntica a su objeto de `recetas.json`;
- las restricciones rechazan: categoría fuera del enum, ingredientes vacíos, tamaño 10 oz, tamaño base
  fuera de los disponibles, `por_tamano` sin cantidades o sin el tamaño 16, cantidad no numérica, unidad
  desconocida, parámetro desconocido, parámetros por tamaño vacíos, del tamaño base o de uno no
  disponible, variante desconocida o fuera de un concentrado, cifra sin unidad, escalado en
  recetas sin tamaño, vaso desconocido o repetido, cantidades por vaso incompletas, sobrantes o en desacuerdo con las
  antiguas, espresso en ml o con 3 shots, pasos en blanco, slug inválido o repetido;
- el trigger actualiza `actualizada_en`; la búsqueda usa el índice trigram y encuentra «CAFE»,
  «capuchino», «limon»;
- RLS: `anon` lee todas las recetas y no puede insertar, editar, borrar, truncar ni subir fotos; un
  autenticado que no es encargado lee pero no escribe (ni puede hacerse encargado); la encargada crea,
  edita, oculta y sube fotos solo al bucket `fotos-recetas`, y no puede borrar recetas ni nombrar encargados;
- `recetas` está en la publicación `supabase_realtime`;
- `shared/database.types.ts` compila con `@supabase/supabase-js`: `select("*")` y `rpc("buscar_recetas")`
  devuelven `Receta[]` sin conversiones;
- `config.toml` lo lee Supabase CLI 3.6 sin avisos.

Queda por comprobar en un Supabase real (local con Docker o el proyecto en la nube): la entrega de
eventos Realtime en el navegador y la subida de fotos a través de la API de Storage.
