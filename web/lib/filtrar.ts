import type { Receta } from "@shared/tipos";
import { nombreCategoria } from "./categorias";
import type { Filtros } from "./estado";
import { normalizar } from "./texto";

function textoBuscable(r: Receta): string {
  // La categoría y la temperatura ayudan («frío» encuentra el cold brew), salvo «Sin café»:
  // buscar «café» no debe devolver el chai.
  const categoria = r.categoria === "sin_cafe" ? "" : nombreCategoria(r.categoria);
  return normalizar([r.nombre, categoria, r.temperatura ?? "", ...r.ingredientes.map((i) => i.nombre)].join(" "));
}

export function coincideBusqueda(r: Receta, busqueda: string): boolean {
  const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean);
  if (!palabras.length) return true;
  const texto = textoBuscable(r);
  return palabras.every((p) => texto.includes(p));
}

/** Aplica todo menos la categoría (para los contadores del riel). */
export function filtrarSinCategoria(recetas: Receta[], f: Filtros): Receta[] {
  return recetas.filter(
    (r) =>
      (!f.temperatura || r.temperatura === f.temperatura) &&
      coincideBusqueda(r, f.busqueda),
  );
}

export function filtrar(recetas: Receta[], f: Filtros): Receta[] {
  return filtrarSinCategoria(recetas, f).filter((r) => !f.categoria || r.categoria === f.categoria);
}

/** Nombres de los filtros activos, para «Filtro activo: Caliente». */
export function filtrosActivos(f: Filtros): string[] {
  const activos: string[] = [];
  if (f.categoria) activos.push(nombreCategoria(f.categoria));
  if (f.temperatura) activos.push(f.temperatura === "caliente" ? "Caliente" : "Frío");
  return activos;
}

export function hayFiltros(f: Filtros): boolean {
  return filtrosActivos(f).length > 0;
}
