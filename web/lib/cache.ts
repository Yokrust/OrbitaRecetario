/**
 * Copia local de las recetas para seguir funcionando sin conexión.
 * localStorage basta: 65 recetas ≈ 60 KB y la lectura es síncrona al arrancar.
 */
import type { Receta } from "@shared/tipos";
import type { Fuente } from "./recetas";

// v2: menú real. Las copias v1 traen las recetas de ejemplo, ya retiradas, y otra forma.
const CLAVE = "orbita:recetas:v2";
const CLAVES_VIEJAS = ["orbita:recetas:v1"];

export interface CopiaGuardada {
  recetas: Receta[];
  guardadasEn: string; // ISO
  fuente: Fuente;
}

export function leerCopia(): CopiaGuardada | null {
  try {
    for (const vieja of CLAVES_VIEJAS) localStorage.removeItem(vieja);
    const crudo = localStorage.getItem(CLAVE);
    if (!crudo) return null;
    const copia = JSON.parse(crudo) as CopiaGuardada;
    return Array.isArray(copia.recetas) ? copia : null;
  } catch {
    return null;
  }
}

export function guardarCopia(recetas: Receta[], fuente: Fuente): CopiaGuardada {
  const copia: CopiaGuardada = { recetas, guardadasEn: new Date().toISOString(), fuente };
  try {
    localStorage.setItem(CLAVE, JSON.stringify(copia));
  } catch {
    // Almacenamiento lleno o bloqueado: la app sigue con lo que tiene en memoria.
  }
  return copia;
}
