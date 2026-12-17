/**
 * Capa de datos. Dos fuentes:
 *  - seed: shared/seed/recetas.json, empaquetado con la app (misma forma que `select *`).
 *  - supabase: tabla public.recetas + Realtime, si hay NEXT_PUBLIC_SUPABASE_URL y
 *    NEXT_PUBLIC_SUPABASE_ANON_KEY.
 * Sin variables de entorno se usa el seed.
 */
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import type { Receta } from "@shared/tipos";
import seed from "@shared/seed/recetas.json";

export type Fuente = "seed" | "supabase";

const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const CLAVE_ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const supabaseConfigurado = URL_SUPABASE !== "" && CLAVE_ANON !== "";
export const fuentePrincipal: Fuente = supabaseConfigurado ? "supabase" : "seed";

/** Todas las filas, también inactivas: Realtime avisa cuando una se desactiva. */
export const recetasSeed = seed as unknown as Receta[];

/** Lo que se muestra: solo activas, en el orden del catálogo. */
export function visibles(recetas: Receta[]): Receta[] {
  return recetas.filter((r) => r.activa).sort((a, b) => a.orden - b.orden);
}

/** El que lee: anónimo y sin sesión. El que escribe está en lib/equipo.ts. */
let cliente: Promise<SupabaseClient> | null = null;

async function crearCliente(): Promise<SupabaseClient> {
  if (!supabaseConfigurado) throw new Error("Supabase no está configurado");
  // Import dinámico: sin variables de entorno el cliente ni se descarga.
  const { createClient } = await import("@supabase/supabase-js");
  return createClient(URL_SUPABASE, CLAVE_ANON, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Uno para toda la app: se guarda la promesa, porque al arrancar se pide varias veces a la vez. */
function obtenerCliente(): Promise<SupabaseClient> {
  cliente ??= crearCliente().catch((e) => {
    cliente = null;
    throw e;
  });
  return cliente;
}

export async function cargarDeSupabase(): Promise<Receta[]> {
  const sb = await obtenerCliente();
  const { data, error } = await sb.from("recetas").select("*").order("orden");
  if (error) throw error;
  return (data ?? []) as Receta[];
}

export type Cambio =
  | { tipo: "upsert"; receta: Receta }
  | { tipo: "borrado"; id: string };

/** Suscripción a INSERT / UPDATE / DELETE de public.recetas. Devuelve la función para cancelarla. */
export function suscribirCambios(
  alCambiar: (c: Cambio) => void,
  alEstado?: (conectado: boolean) => void,
): () => void {
  let quitar: (() => void) | null = null;
  let cancelado = false;

  obtenerCliente().then((sb) => {
    if (cancelado) return;
    const canal: RealtimeChannel = sb
      .channel("recetas-barra")
      .on("postgres_changes", { event: "*", schema: "public", table: "recetas" }, (payload) => {
        if (payload.eventType === "DELETE") {
          const id = (payload.old as { id?: string }).id;
          if (id) alCambiar({ tipo: "borrado", id });
        } else {
          alCambiar({ tipo: "upsert", receta: payload.new as Receta });
        }
      })
      .subscribe((estado) => alEstado?.(estado === "SUBSCRIBED"));
    quitar = () => void sb.removeChannel(canal);
  }, () => {
    // Sin descargar el cliente no hay avisos: `cargarDeSupabase` falla igual y se reintenta.
  });

  return () => {
    cancelado = true;
    quitar?.();
  };
}

export function aplicarCambio(recetas: Receta[], cambio: Cambio): Receta[] {
  if (cambio.tipo === "borrado") return recetas.filter((r) => r.id !== cambio.id);
  // Los avisos de Realtime pueden llegar tarde: uno más viejo que lo que ya hay no lo sustituye.
  const actual = recetas.find((r) => r.id === cambio.receta.id);
  if (actual && Date.parse(cambio.receta.actualizada_en) < Date.parse(actual.actualizada_en)) return recetas;
  const resto = recetas.filter((r) => r.id !== cambio.receta.id);
  return [...resto, cambio.receta];
}
