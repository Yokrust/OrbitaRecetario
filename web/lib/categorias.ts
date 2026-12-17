import type { Categoria } from "@shared/tipos";

interface DatosCategoria {
  id: Categoria;
  nombre: string;
  color: string;
  tinte: string;
}

const tema = (nombre: string) => ({
  color: `var(--color-cat-${nombre})`,
  tinte: `var(--color-cat-${nombre}-tinte)`,
});
const NEUTRO = { color: "var(--color-acero)", tinte: "var(--color-porcelana)" };

/** Secciones en el orden del menú (design/v2/tokens.json → categoria). El riel solo enseña las que tienen recetas. */
export const CATEGORIAS: DatosCategoria[] = [
  { id: "espresso", nombre: "Espresso", ...tema("espresso") },
  { id: "cold_brew", nombre: "Cold brew", ...tema("cold-brew") },
  { id: "chai", nombre: "Chai", ...tema("chai") },
  { id: "matcha_tes", nombre: "Matcha y tés", ...tema("matcha-tes") },
  { id: "limonadas", nombre: "Limonadas", ...tema("limonadas") },
  { id: "cocteleria", nombre: "Coctelería", ...tema("cocteleria") },
  { id: "extras", nombre: "Extras", ...tema("extras") },
  { id: "comida", nombre: "Comida", ...tema("comida") },
  // Solo las usan las recetas de ejemplo, hoy ocultas.
  { id: "filtrado", nombre: "Filtrado", ...tema("filtrado") },
  { id: "frio", nombre: "Frío", ...tema("frio") },
  { id: "sin_cafe", nombre: "Sin café", ...tema("sin-cafe") },
];

/** Una categoría que la app aún no conozca se muestra igual, con su nombre en bruto. */
function datos(c: Categoria): DatosCategoria {
  return CATEGORIAS.find((x) => x.id === c) ?? { id: c, nombre: c, ...NEUTRO };
}

export const nombreCategoria = (c: Categoria): string => datos(c).nombre;
export const colorCategoria = (c: Categoria): string => datos(c).color;
export const tinteCategoria = (c: Categoria): string => datos(c).tinte;
