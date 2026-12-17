/**
 * Lo que el formulario le dice a la pantalla siguiente: qué ha pasado y qué vaso se estaba
 * viendo. En sessionStorage, porque a una receta recién creada se puede llegar recargando.
 */
import type { VasoId } from "@shared/vasos";

const CLAVE = "orbita:aviso";
const VIGENCIA_MS = 10_000;

export interface Aviso {
  /** Receta en cuya ficha sale, o null para el catálogo. */
  slug: string | null;
  texto: string;
  vaso?: VasoId;
  /** Para «Deshacer» al ocultar: la receta que se acaba de ocultar. */
  ocultada?: string;
}

export function dejarAviso(aviso: Aviso) {
  try {
    sessionStorage.setItem(CLAVE, JSON.stringify({ ...aviso, en: Date.now() }));
  } catch {
    /* sin aviso, pero ya está guardada */
  }
}

/** El aviso pendiente para esta pantalla, si es reciente. No lo borra. */
export function verAviso(slug: string | null): Aviso | null {
  try {
    const a = JSON.parse(sessionStorage.getItem(CLAVE) ?? "null") as (Aviso & { en: number }) | null;
    return a && a.slug === slug && Date.now() - a.en < VIGENCIA_MS ? a : null;
  } catch {
    return null;
  }
}

export function quitarAviso() {
  try {
    sessionStorage.removeItem(CLAVE);
  } catch {
    /* nada que quitar */
  }
}
