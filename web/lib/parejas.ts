import type { Receta } from "@shared/tipos";
import { normalizar } from "./texto";

/** El contrato no enlaza «Latte» con «Latte frío»: se emparejan por el nombre sin la temperatura. */
const clave = (r: Receta) => normalizar(r.nombre).replace(/ (frio|fria|caliente)$/, "");

/** La misma bebida en la otra temperatura, si existe. */
export function parejaDe(receta: Receta, recetas: Receta[]): Receta | null {
  if (receta.temperatura === null) return null;
  return (
    recetas.find(
      (r) =>
        r.id !== receta.id &&
        r.temperatura !== null &&
        r.temperatura !== receta.temperatura &&
        clave(r) === clave(receta),
    ) ?? null
  );
}

export const NOMBRE_TEMPERATURA = { caliente: "Caliente", frio: "Frío" } as const;

/** ¿El nombre ya dice la temperatura? */
export const temperaturaEnNombre = (r: Receta) => clave(r) !== normalizar(r.nombre);
