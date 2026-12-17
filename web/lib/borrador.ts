/** Bebidas a medias, guardadas en esta tablet: una nueva, y una por cada receta que se edita. */
import { tieneContenido, type Formulario } from "./formulario";

const PREFIJO = "orbita:borrador:";
export const NUEVA = "nueva";

export interface Borrador {
  formulario: Formulario;
  guardadoEn: string; // ISO
}

export const claveBorrador = (f: Pick<Formulario, "receta" | "id">): string => (f.receta ? f.id : NUEVA);

export function leerBorrador(clave: string): Borrador | null {
  try {
    const b = JSON.parse(localStorage.getItem(PREFIJO + clave) ?? "null") as Borrador | null;
    return b && Array.isArray(b.formulario?.insumos) && Array.isArray(b.formulario.vasos) ? b : null;
  } catch {
    return null;
  }
}

export function borrarBorrador(clave: string) {
  try {
    localStorage.removeItem(PREFIJO + clave);
  } catch {
    /* almacenamiento bloqueado */
  }
}

/** Sin nada que conservar, no deja borrador. Si la foto no cabe, guarda lo demás. */
export function guardarBorrador(f: Formulario) {
  const clave = claveBorrador(f);
  if (!tieneContenido(f)) return borrarBorrador(clave);
  const escribir = (formulario: Formulario) =>
    localStorage.setItem(
      PREFIJO + clave,
      JSON.stringify({ formulario, guardadoEn: new Date().toISOString() } satisfies Borrador),
    );
  try {
    escribir(f);
  } catch {
    try {
      escribir({ ...f, foto: { url: f.foto.url } });
    } catch {
      /* sin sitio: sigue en pantalla */
    }
  }
}
