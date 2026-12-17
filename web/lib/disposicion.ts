/**
 * Qué disposición toca según el tamaño de la ventana (design/v4/README.md → «Cortes»). Lo que se puede
 * hacer con CSS usa las variantes `cel:`, `vertical:`, `horizontal:`, `baja:` y `barra:`; esto es para lo
 * que se coloca con números (vaso, guías, formulario). Al girar cambia sin desmontar nada.
 */
import { useSyncExternalStore } from "react";

export type Disposicion = "cel" | "vertical" | "horizontal" | "baja" | "barra";

const CONSULTAS: [Disposicion, string][] = [
  ["barra", "(min-width: 1240px)"],
  ["cel", "(max-width: 599.98px)"],
  // Como en globals.css: alto ≤ ancho es horizontal, también el cuadrado.
  ["baja", "(min-aspect-ratio: 1/1) and (max-height: 559.98px)"],
  ["horizontal", "(min-aspect-ratio: 1/1)"],
  ["vertical", "all"],
];

function actual(): Disposicion {
  return CONSULTAS.find(([, q]) => window.matchMedia(q).matches)![0];
}

function suscribir(avisar: () => void) {
  const listas = CONSULTAS.map(([, q]) => window.matchMedia(q));
  for (const l of listas) l.addEventListener("change", avisar);
  return () => listas.forEach((l) => l.removeEventListener("change", avisar));
}

/** En el HTML de la exportación se pinta la de la barra; en el navegador se corrige antes de pintarse. */
export function useDisposicion(): Disposicion {
  return useSyncExternalStore(suscribir, actual, () => "barra");
}

const enVentana = (avisar: () => void) => {
  window.addEventListener("resize", avisar);
  return () => window.removeEventListener("resize", avisar);
};

/** Ancho y alto de la ventana, para lo que se coloca con números. */
export function useVentana(): { ancho: number; alto: number } {
  const clave = useSyncExternalStore(
    enVentana,
    () => `${window.innerWidth}x${window.innerHeight}`,
    () => "1280x800",
  );
  const [ancho, alto] = clave.split("x").map(Number);
  return { ancho, alto };
}
