/**
 * El código del equipo y el cliente que escribe. Va aparte del que lee (lib/recetas.ts), que
 * sigue siendo anónimo: si esta sesión caduca, la barra no se queda sin recetas.
 *
 * El código es la contraseña de un único usuario de Supabase con correo fijo; se pone una vez
 * en cada tablet. No se guarda en ningún sitio: lo que queda en la tablet es la sesión.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const CLAVE_ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const CORREO = "equipo@recetario.orbita";
const CLAVE_SESION = "orbita:equipo";

const LIMITE_MS = 15_000;
const LIMITE_FOTO_MS = 60_000;

/** Con el wifi encendido y sin internet, una petición puede quedarse colgada: se corta. */
const conLimite: typeof fetch = (entrada, opciones) => {
  const direccion = typeof entrada === "string" ? entrada : entrada instanceof URL ? entrada.href : entrada.url;
  const limite = AbortSignal.timeout(direccion.includes("/storage/v1/") ? LIMITE_FOTO_MS : LIMITE_MS);
  const suya = opciones?.signal;
  return fetch(entrada, { ...opciones, signal: suya && "any" in AbortSignal ? AbortSignal.any([suya, limite]) : limite });
};

export async function crearClienteEquipo(url: string, clave: string): Promise<SupabaseClient> {
  const { createClient } = await import("@supabase/supabase-js");
  return createClient(url, clave, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: CLAVE_SESION },
    global: { fetch: conLimite },
  });
}

let cliente: Promise<SupabaseClient> | null = null;

export function clienteEquipo(): Promise<SupabaseClient> {
  cliente ??= crearClienteEquipo(URL_SUPABASE, CLAVE_ANON).catch((e) => {
    // Sin conexión puede fallar la descarga del cliente: que se pueda volver a intentar.
    cliente = null;
    throw e;
  });
  return cliente;
}

/**
 * ¿Ya se puso el código en esta tablet? Mira solo lo guardado, sin red: se puede rellenar sin
 * internet, y si la sesión ya no vale se descubre al guardar.
 */
export function tieneCodigo(): boolean {
  try {
    return localStorage.getItem(CLAVE_SESION) !== null;
  } catch {
    return false;
  }
}

export type Entrada = "ok" | "mal" | "sin-red" | "sin-permiso" | "espera";

export async function entrarCon(sb: SupabaseClient, codigo: string): Promise<Entrada> {
  const { error } = await sb.auth.signInWithPassword({ email: CORREO, password: codigo.trim() });
  if (error) {
    if (error.status === 429) return "espera";
    return error.status && error.status >= 400 && error.status < 500 ? "mal" : "sin-red";
  }
  const { data, error: fallo } = await sb.rpc("es_encargado");
  if (data === true) return "ok";
  return fallo ? "sin-red" : "sin-permiso";
}

export async function entrar(codigo: string): Promise<Entrada> {
  let sb: SupabaseClient;
  try {
    sb = await clienteEquipo();
  } catch {
    return "sin-red";
  }
  const resultado = await entrarCon(sb, codigo);
  // A medias no vale: si no se pudo comprobar el permiso, se vuelve a pedir.
  if (resultado !== "ok") await olvidar();
  return resultado;
}

async function olvidar() {
  const sb = await cliente;
  cliente = null;
  await sb?.auth.stopAutoRefresh();
  try {
    localStorage.removeItem(CLAVE_SESION);
  } catch {
    /* almacenamiento bloqueado: no había nada guardado */
  }
}
