/**
 * Los insumos que ofrece el formulario y sus cantidades usuales. Salen del propio recetario,
 * solo de las recetas que se ven: lo oculto no vuelve por aquí.
 */
import type { Receta, Servicio, Temperatura, TipoCapa, Unidad, VarianteConcentrado } from "@shared/tipos";
import { cantidadEnVaso, vasoPorId, type VasoId } from "@shared/vasos";
import { sinVaso, SIN_VASO, type Plantilla, type Vista } from "./formulario";
import { normalizar } from "./texto";

/** Los de casi todas las bebidas, primero; el resto, por cuántas recetas lo llevan. */
const PRIMERO = ["leche", "espresso", "jarabe de vainilla", "hielo"];

export interface InsumoDespensa extends Plantilla {
  veces: number;
}

export function despensa(recetas: readonly Receta[], comida: boolean): InsumoDespensa[] {
  const porNombre = new Map<string, Map<string, InsumoDespensa>>();
  for (const r of recetas) {
    if (sinVaso(r.categoria) !== comida) continue;
    for (const i of r.ingredientes) {
      const clave = normalizar(i.nombre);
      const tipos = porNombre.get(clave) ?? new Map<string, InsumoDespensa>();
      porNombre.set(clave, tipos);
      const tipo = `${i.tipo_capa}/${i.variante ?? ""}`;
      const previo = tipos.get(tipo);
      if (previo) {
        previo.veces++;
        previo.unidad ??= i.unidad;
      } else tipos.set(tipo, { nombre: i.nombre, tipo_capa: i.tipo_capa, variante: i.variante, unidad: i.unidad, veces: 1 });
    }
  }
  // Un nombre, un botón: la naranja es fruta y adorno; manda lo que va dentro del vaso.
  const unicos = [...porNombre.values()].map((tipos) => {
    const orden = [...tipos.values()].sort(
      (a, b) => Number(a.tipo_capa === "garnish") - Number(b.tipo_capa === "garnish") || b.veces - a.veces,
    );
    return { ...orden[0], veces: orden.reduce((suma, t) => suma + t.veces, 0) };
  });
  const puesto = (i: InsumoDespensa) => {
    const n = comida ? -1 : PRIMERO.indexOf(normalizar(i.nombre));
    return n < 0 ? PRIMERO.length : n;
  };
  return unicos.sort((a, b) => puesto(a) - puesto(b) || b.veces - a.veces);
}

/** Con texto se busca en todo el recetario: la crema de un extra también vale para una bebida. */
export function buscarEnDespensa(recetas: readonly Receta[], comida: boolean, texto: string): InsumoDespensa[] {
  const propios = despensa(recetas, comida);
  const palabras = normalizar(texto).split(/\s+/).filter(Boolean);
  if (!palabras.length) return propios;
  const nombres = new Set(propios.map((i) => normalizar(i.nombre)));
  const ajenos = despensa(recetas, !comida).filter((i) => !nombres.has(normalizar(i.nombre)));
  return [...propios, ...ajenos].filter((i) => palabras.every((p) => normalizar(i.nombre).includes(p)));
}

export interface Usual {
  cantidad: number;
  unidad: Unidad;
}

/**
 * Hasta tres cantidades de ese insumo en recetas de la misma temperatura, de menor a mayor. Las
 * de tomar aquí y las de para llevar no se mezclan: son distintas, y una por otra sería un error.
 */
export function usuales(
  recetas: readonly Receta[],
  insumo: Pick<Plantilla, "nombre">,
  temperatura: Temperatura | null,
  vista: Vista,
): Usual[] {
  const servicio: Servicio | null = vista === SIN_VASO ? null : (vasoPorId(vista)?.servicio ?? null);
  const nombre = normalizar(insumo.nombre);
  const contar = (soloTemperatura: boolean) => {
    const veces = new Map<string, Usual & { veces: number }>();
    for (const r of recetas) {
      if (soloTemperatura && r.temperatura !== temperatura) continue;
      const suyos = (r.vasos ?? []).filter((v) => vasoPorId(v)?.servicio === (servicio ?? "aqui"));
      // Sin vaso (comida, extras, carajillo): la única cantidad que hay.
      const donde: (VasoId | null)[] = r.vasos?.length ? suyos : servicio === "llevar" ? [] : [null];
      for (const i of r.ingredientes) {
        if (normalizar(i.nombre) !== nombre || !i.unidad) continue;
        for (const cantidad of new Set(donde.map((v) => cantidadEnVaso(i, v)))) {
          if (cantidad === null) continue;
          const clave = `${cantidad} ${i.unidad}`;
          const previo = veces.get(clave);
          if (previo) previo.veces++;
          else veces.set(clave, { cantidad, unidad: i.unidad, veces: 1 });
        }
      }
    }
    return [...veces.values()];
  };
  const iguales = contar(true);
  const elegidas = iguales.length ? iguales : contar(false);
  return elegidas
    .sort((a, b) => b.veces - a.veces || a.cantidad - b.cantidad)
    .slice(0, 3)
    .sort((a, b) => a.unidad.localeCompare(b.unidad) || a.cantidad - b.cantidad)
    .map(({ cantidad, unidad }) => ({ cantidad, unidad }));
}

/** «¿Qué es?» al crear un insumo: le da el color. En el orden de la pantalla 36. */
export const QUE_ES: { nombre: string; tipo_capa: TipoCapa; variante?: VarianteConcentrado }[] = [
  { nombre: "Leche", tipo_capa: "leche" },
  { nombre: "Jarabe", tipo_capa: "jarabe" },
  { nombre: "Agua o refresco", tipo_capa: "agua" },
  { nombre: "Hielo", tipo_capa: "hielo" },
  { nombre: "Café", tipo_capa: "cafe_filtrado" },
  { nombre: "Chai", tipo_capa: "concentrado", variante: "chai" },
  { nombre: "Matcha", tipo_capa: "concentrado", variante: "matcha" },
  { nombre: "Chocolate", tipo_capa: "concentrado", variante: "cacao" },
  { nombre: "Jamaica", tipo_capa: "concentrado", variante: "jamaica" },
  { nombre: "Fruta", tipo_capa: "fruta" },
  { nombre: "Licor", tipo_capa: "licor" },
  { nombre: "Espuma", tipo_capa: "espuma" },
  { nombre: "Otra cosa", tipo_capa: "otro" },
  { nombre: "Adorno, sin capa", tipo_capa: "garnish" },
];

/** Un café que se llama espresso es espresso: se mide en shots, nunca en ml. */
export function plantillaNueva(nombre: string, que: (typeof QUE_ES)[number]): Plantilla {
  const limpio = nombre.trim().replace(/\s+/g, " ");
  const espresso = que.tipo_capa === "cafe_filtrado" && /\be[sx]pres+o\b/.test(normalizar(limpio));
  return {
    nombre: limpio.charAt(0).toUpperCase() + limpio.slice(1),
    tipo_capa: espresso ? "espresso" : que.tipo_capa,
    ...(que.variante ? { variante: que.variante } : {}),
  };
}
