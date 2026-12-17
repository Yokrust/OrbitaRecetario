/**
 * Escribir en la base. Cada función recibe el cliente del equipo y dice qué ha pasado; nunca
 * lanza. Se prueba en pruebas/guardar.test.mjs contra las migraciones de verdad.
 */
import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import type { Receta } from "@shared/tipos";
import { camposDe, iguales, repetida, sinCambios, slugs, type Campos, type Formulario } from "./formulario";

const BUCKET = "fotos-recetas";
const INTENTOS_SLUG = 12;

export type Resultado =
  | { tipo: "guardada"; receta: Receta }
  | { tipo: "sin-red" }
  /** La sesión no vale: hay que volver a pedir el código. */
  | { tipo: "codigo" }
  | { tipo: "repetida"; receta: Receta }
  /** Otra tablet guardó un cambio desde que se abrió. `receta` es la que hay ahora. */
  | { tipo: "cambio"; receta: Receta }
  /** La base no la acepta, o ha fallado el servidor. */
  | { tipo: "fallo"; detalle: string };

type Fallo = Exclude<Resultado, { tipo: "guardada" | "repetida" | "cambio" }>;

const SIN_RED: Fallo = { tipo: "sin-red" };

function clasificar(error: Pick<PostgrestError, "code" | "message">, estado: number): Fallo {
  // Sin respuesta: no hay red o se agotó el tiempo.
  if (!estado) return SIN_RED;
  if (estado === 401 || error.code === "42501" || /^PGRST30[0-3]$/.test(error.code)) return { tipo: "codigo" };
  return { tipo: "fallo", detalle: error.message };
}

/** Sesión lista para escribir, o qué impide tenerla. */
async function comprobarSesion(sb: SupabaseClient): Promise<Fallo | null> {
  const { data, error } = await sb.auth.getSession();
  if (data.session) return null;
  // Al renovarla, un fallo sin código 4xx es de red: la sesión puede seguir valiendo.
  return error && !(error.status && error.status >= 400 && error.status < 500) ? SIN_RED : { tipo: "codigo" };
}

async function leerFila(sb: SupabaseClient, columna: "id" | "slug", valor: string): Promise<Receta | null | Fallo> {
  const { data, error, status } = await sb.from("recetas").select("*").eq(columna, valor).maybeSingle();
  return error ? clasificar(error, status) : (data as Receta | null);
}

const esFallo = (x: Receta | null | Fallo): x is Fallo => x !== null && "tipo" in x;

/**
 * Escribe solo si la fila sigue como se vio (`actualizada_en`). Se decide en el propio update:
 * comprobarlo antes con una lectura dejaría un hueco para la otra tablet.
 */
async function actualizarSiSigueIgual(
  sb: SupabaseClient,
  id: string,
  vista: string,
  cambios: Partial<Receta>,
): Promise<Resultado> {
  const { data, error, status } = await sb
    .from("recetas")
    .update(cambios)
    .eq("id", id)
    .eq("actualizada_en", vista)
    .select("*");
  if (error) return clasificar(error, status);
  if (data.length) return { tipo: "guardada", receta: data[0] as Receta };

  // Ninguna fila: otra tablet la cambió, ya no existe, o esta sesión no tiene permiso.
  const ahora = await leerFila(sb, "id", id);
  if (esFallo(ahora)) return ahora;
  if (!ahora) return { tipo: "fallo", detalle: "La receta ya no existe." };
  // Si lo que hay es lo que se quería escribir, fue este mismo guardado: se perdió la respuesta.
  if (Object.entries(cambios).every(([k, v]) => iguales(v, ahora[k as keyof Receta])))
    return { tipo: "guardada", receta: ahora };
  if (Date.parse(ahora.actualizada_en) === Date.parse(vista)) return { tipo: "codigo" };
  return { tipo: "cambio", receta: ahora };
}

async function crear(
  sb: SupabaseClient,
  f: Formulario,
  campos: Campos,
  todas: readonly Receta[],
): Promise<Resultado> {
  const ocupados = new Set(todas.filter((r) => r.id !== f.id).map((r) => r.slug));
  const orden = Math.max(0, ...todas.map((r) => r.orden)) + 1;
  let intentos = 0;
  for (const slug of slugs(campos.nombre, campos.temperatura)) {
    if (ocupados.has(slug)) continue;
    if (++intentos > INTENTOS_SLUG) break;
    const { data, error, status } = await sb
      .from("recetas")
      .insert({ id: f.id, slug, orden, ...campos })
      .select("*");
    if (!error) return { tipo: "guardada", receta: data[0] as Receta };
    if (error.code !== "23505") return clasificar(error, status);

    // Ya está esta misma: un guardado anterior llegó y se perdió la respuesta. Se pone al día.
    const propia = await leerFila(sb, "id", f.id);
    if (esFallo(propia)) return propia;
    if (propia) return actualizarSiSigueIgual(sb, f.id, propia.actualizada_en, campos);
    // La dirección la tiene otra que esta tablet aún no conocía.
    const otra = await leerFila(sb, "slug", slug);
    if (esFallo(otra)) return otra;
    if (otra && repetida(f, [otra])) return { tipo: "repetida", receta: otra };
  }
  return { tipo: "fallo", detalle: "No queda una dirección libre para ese nombre." };
}

/** Sube la foto y devuelve su dirección pública. El nombre es único: las tablets la guardan para siempre. */
async function subirFoto(sb: SupabaseClient, f: Formulario): Promise<string | Fallo> {
  const blob = await (await fetch(f.foto.nueva!)).blob();
  const ruta = `${slugs(f.nombre, null).next().value}-${Date.now().toString(36)}.jpg`;
  const { error } = await sb.storage.from(BUCKET).upload(ruta, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) {
    const estado = Number("statusCode" in error ? error.statusCode : 0) || Number("status" in error ? error.status : 0);
    if (!estado) return SIN_RED;
    // Storage responde 400 con «Unauthorized» en el cuerpo cuando la sesión no vale.
    if (estado === 401 || estado === 403 || /row-level security|jwt|unauthorized/i.test(error.message)) return { tipo: "codigo" };
    return { tipo: "fallo", detalle: error.message };
  }
  return sb.storage.from(BUCKET).getPublicUrl(ruta).data.publicUrl;
}

export interface OpcionesGuardar {
  /** Todas las que conoce la tablet, también ocultas. */
  todas: readonly Receta[];
  /** «Guardar la mía»: `actualizada_en` del cambio que ya se ha visto y se acepta sustituir. */
  sobre?: string;
  /** La foto ya está arriba aunque falle lo demás: no hace falta volver a subirla. */
  alSubirFoto?: (url: string) => void;
}

export async function guardar(sb: SupabaseClient, f: Formulario, opciones: OpcionesGuardar): Promise<Resultado> {
  try {
    // Al editar, solo si se le ha cambiado el nombre o la temperatura.
    const otroNombre = f.nombre !== f.receta?.nombre || f.temperatura !== f.receta?.temperatura;
    const otra = otroNombre ? repetida(f, opciones.todas) : null;
    if (otra) return { tipo: "repetida", receta: otra };
    // Abrir y guardar sin tocar nada no escribe: no hay por qué avisar a las demás tablets.
    if (f.receta && !opciones.sobre && sinCambios(f)) return { tipo: "guardada", receta: f.receta };

    const impide = await comprobarSesion(sb);
    if (impide) return impide;

    let listo = f;
    if (f.foto.nueva) {
      const url = await subirFoto(sb, f);
      if (typeof url !== "string") return url;
      listo = { ...f, foto: { url } };
      opciones.alSubirFoto?.(url);
    }
    const campos = camposDe(listo);
    return f.receta
      ? await actualizarSiSigueIgual(sb, f.id, opciones.sobre ?? f.receta.actualizada_en, campos)
      : await crear(sb, listo, campos, opciones.todas);
  } catch (e) {
    // supabase-js devuelve los errores; si algo lanza, es la red.
    return navigator.onLine === false || e instanceof TypeError ? SIN_RED : { tipo: "fallo", detalle: String(e) };
  }
}

/** Ocultar o volver a mostrar. Nunca se borra. */
export async function mostrar(sb: SupabaseClient, receta: Receta, activa: boolean, sobre?: string): Promise<Resultado> {
  try {
    return (
      (await comprobarSesion(sb)) ??
      (await actualizarSiSigueIgual(sb, receta.id, sobre ?? receta.actualizada_en, { activa }))
    );
  } catch {
    return SIN_RED;
  }
}
