/**
 * Vasos en que se sirve cada bebida y cantidades por vaso.
 *
 * Para añadir un vaso: una línea en VASOS y su id en `public.vasos_admitidos()`
 * (una migración nueva; ver supabase/README.md → «Añadir un vaso»).
 *
 * Solo importa tipos, así que sirve igual en el front y en los scripts de Node.
 */
import type { Categoria, Ingrediente, Medida, ParametrosPorTamano, Receta, Servicio, Tamano, Temperatura } from "./tipos";

/** En orden: primero los de tomar aquí. Ese es también el orden en que se guardan en `Receta.vasos`. */
export const VASOS = [
  { id: "taza_espresso", nombre: "Taza de espresso", servicio: "aqui", capacidad_oz: null },
  { id: "taza_5", nombre: "Taza de 5 oz", servicio: "aqui", capacidad_oz: 5 },
  { id: "taza_6_7", nombre: "Taza de 6-7 oz", servicio: "aqui", capacidad_oz: 7 },
  { id: "taza_8", nombre: "Taza de 8 oz", servicio: "aqui", capacidad_oz: 8 },
  { id: "vaso_largo", nombre: "Vaso largo", servicio: "aqui", capacidad_oz: null },
  { id: "vaso_corto", nombre: "Vaso corto", servicio: "aqui", capacidad_oz: null },
  { id: "llevar_12", nombre: "Vaso de 12 oz", servicio: "llevar", capacidad_oz: 12 },
  { id: "llevar_16", nombre: "Vaso de 16 oz", servicio: "llevar", capacidad_oz: 16 },
  { id: "llevar_32", nombre: "Vaso de 32 oz", servicio: "llevar", capacidad_oz: 32 },
] as const satisfies readonly { id: string; nombre: string; servicio: Servicio; capacidad_oz: number | null }[];

export type VasoId = (typeof VASOS)[number]["id"];

export interface Vaso {
  id: VasoId;
  nombre: string;
  servicio: Servicio;
  /** null = no se sabe: el dibujo se llena en proporción, sin escala ni cifra en pantalla. */
  capacidad_oz: number | null;
}

/** undefined si el id no está en el catálogo (p. ej. una tablet sin actualizar ante un vaso nuevo). */
export function vasoPorId(id: string): Vaso | undefined {
  return VASOS.find((v) => v.id === id);
}

/** Capacidad en ml, a 30 ml por onza como en la barra; null si no se conoce. Para avisar, nunca para bloquear. */
export function capacidadMl(id: VasoId): number | null {
  const oz = vasoPorId(id)?.capacidad_oz ?? null;
  return oz === null ? null : oz * 30;
}

/**
 * Sin repetidos y en el orden del catálogo: el primero es de tomar aquí, si lo hay. Los que esta versión de la app
 * no conoce van al final, para no perderlos al guardar.
 */
export function ordenarVasos(ids: readonly VasoId[]): VasoId[] {
  const conocidos: VasoId[] = VASOS.filter((v) => ids.includes(v.id)).map((v) => v.id);
  return [...conocidos, ...new Set(ids.filter((id) => !vasoPorId(id)))];
}

/** Vasos de una receta por servicio. El selector «Tomar aquí / Para llevar» solo sale si hay de los dos. */
export function vasosPorServicio(receta: Pick<Receta, "vasos">): Record<Servicio, VasoId[]> {
  const ids = ordenarVasos(receta.vasos ?? []);
  const de = (s: Servicio) => ids.filter((id) => vasoPorId(id)?.servicio === s);
  return { aqui: de("aqui"), llevar: de("llevar") };
}

/* ─────────────── Qué vaso se propone ─────────────── */

const normalizar = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

/**
 * Vasos que se ofrecen primero según sección, temperatura y nombre (docs/brief-anadir-recetas.md).
 * Es una propuesta: se puede elegir cualquier otro. Comida y extras no llevan vaso.
 * `aqui` es null si no hay propuesta: coctelería, que solo va en los de 16 y 32 oz, o sin temperatura.
 */
export function proponerVasos(r: {
  categoria: Categoria;
  temperatura: Temperatura | null;
  nombre: string;
}): { aqui: VasoId | null; llevar: VasoId[] } {
  const n = normalizar(r.nombre);
  if (r.categoria === "comida" || r.categoria === "extras") return { aqui: null, llevar: [] };
  if (r.categoria === "cocteleria") return { aqui: null, llevar: ["llevar_16", "llevar_32"] };
  if (r.temperatura === "caliente") {
    if (/^flat white/.test(n)) return { aqui: "taza_5", llevar: [] };
    const aqui: VasoId = /^(espresso|cortado)/.test(n)
      ? "taza_espresso"
      : r.categoria === "filtrado" || /v60|orea|infusion/.test(n)
        ? "taza_5"
        : /cap+uc+h?ino|americano/.test(n)
          ? "taza_8"
          : "taza_6_7";
    return { aqui, llevar: ["llevar_12"] };
  }
  if (r.temperatura === "frio") {
    const limonada = r.categoria === "limonadas" || n.includes("limonada");
    return {
      aqui: limonada || /jamaica|ginger tonic/.test(n) ? "vaso_largo" : "vaso_corto",
      llevar: limonada && !n.includes("espresso") ? ["llevar_16", "llevar_32"] : ["llevar_16"],
    };
  }
  return { aqui: null, llevar: [] };
}

/* ─────────────── Cantidades por vaso ─────────────── */

/** ¿Este insumo va en este vaso? Solo es false con un `null` explícito en `cantidades_por_vaso`. */
export function vaEnVaso(ing: Ingrediente, vaso: VasoId | null): boolean {
  return vaso === null || ing.cantidades_por_vaso?.[vaso] !== null;
}

/**
 * Cantidad de un insumo en un vaso; null si no va en él o si no tiene cifra (distínguelo con `vaEnVaso`).
 * Sin `cantidades_por_vaso`, es la misma en todos. `vaso` null = receta sin vaso.
 */
export function cantidadEnVaso(ing: Ingrediente, vaso: VasoId | null): number | null {
  if (vaso === null || !ing.cantidades_por_vaso) return ing.cantidad;
  return ing.cantidades_por_vaso[vaso] ?? null;
}

/** Cifra con unidad o palabras del menú, como `medidaPara`. null = en ese vaso no va: no se lista ni se dibuja. */
export function medidaEnVaso(ing: Ingrediente, vaso: VasoId | null): Medida | null {
  if (!vaEnVaso(ing, vaso)) return null;
  const cantidad = cantidadEnVaso(ing, vaso);
  return cantidad === null || ing.unidad === null
    ? { cantidad: null, unidad: null, texto: ing.medida ?? "" }
    : { cantidad, unidad: ing.unidad, texto: null };
}

/** El espresso solo se pide y se muestra así; nunca en ml ni en g, ni como «2 shots». */
export const SHOTS = [
  { cantidad: 1, texto: "1 shot sencillo" },
  { cantidad: 2, texto: "1 shot doble" },
] as const;

/** «1 shot sencillo» o «1 shot doble»; null si la cantidad no es ninguna de las dos. */
export function textoShot(cantidad: number): string | null {
  return SHOTS.find((s) => s.cantidad === cantidad)?.texto ?? null;
}

/* ─────────────── Guardar ─────────────── */

const tamanoDe = (id: VasoId): Tamano | null =>
  id === "llevar_12" ? 12 : id === "llevar_16" ? 16 : id === "llevar_32" ? 32 : null;

/**
 * Deja una receta lista para guardar: pásala siempre por aquí después de cambiar vasos o cantidades.
 *  - Ordena `vasos` y pone en `cantidad` la del primero, que es la que lee la app publicada (v7).
 *  - Quita de `cantidades_por_vaso` los vasos que ya no están. Lo que falte NO lo rellena: la base lo rechaza.
 *  - Pone al día los campos de tamaño antiguos (los de 16 / 32 oz de la coctelería). Si los vasos ya no se
 *    pueden contar en onzas, la receta queda sin tamaño.
 * No cambia las recetas sin vasos (carajillo, extras, comida).
 */
export function alinearVasos<T extends Pick<Receta,
  "vasos" | "ingredientes" | "tamanos_disponibles" | "rendimiento_base_oz" | "rendimiento" | "parametros_por_tamano"
>>(receta: T): T {
  const vasos = ordenarVasos(receta.vasos);
  if (!vasos.length) return receta;
  const primero = vasos[0];
  const ingredientes = receta.ingredientes.map((ing): Ingrediente => {
    if (!ing.cantidades_por_vaso) return { ...ing };
    const porVaso: Partial<Record<VasoId, number | null>> = {};
    for (const v of vasos) if (ing.cantidades_por_vaso[v] !== undefined) porVaso[v] = ing.cantidades_por_vaso[v];
    const { cantidades_por_vaso: _, ...resto } = ing;
    // Con un solo vaso y cifra no hace falta el mapa.
    if (vasos.length === 1 && typeof porVaso[primero] === "number") return { ...resto, cantidad: porVaso[primero] };
    return { ...resto, cantidad: porVaso[primero] ?? null, cantidades_por_vaso: porVaso };
  });

  const tamanos = vasos.map(tamanoDe);
  const conTamano =
    receta.tamanos_disponibles.length > 0 &&
    tamanos.every((t) => t !== null) &&
    // «No va en este vaso» no existe en las cantidades por tamaño.
    ingredientes.every((i) => Object.values(i.cantidades_por_vaso ?? {}).every((c) => typeof c === "number"));
  if (!conTamano)
    return {
      ...receta,
      vasos,
      ingredientes: ingredientes.map(({ cantidades_por_tamano: _, ...i }) => ({ ...i, escala: "fija" as const })),
      tamanos_disponibles: [],
      rendimiento_base_oz: null,
      rendimiento: "",
      parametros_por_tamano: {},
    };
  const onzas = tamanos as Tamano[];
  const porTamano: ParametrosPorTamano = {};
  for (const t of onzas.slice(1)) {
    const p = receta.parametros_por_tamano?.[`${t}`];
    if (p) porTamano[`${t}`] = p;
  }
  return {
    ...receta,
    vasos,
    ingredientes: ingredientes.map(({ cantidades_por_tamano: _, ...i }) =>
      i.cantidades_por_vaso
        ? {
            ...i,
            escala: "por_tamano" as const,
            cantidades_por_tamano: Object.fromEntries(vasos.map((v) => [tamanoDe(v), i.cantidades_por_vaso![v]])),
          }
        : { ...i, escala: "fija" as const },
    ),
    tamanos_disponibles: onzas,
    rendimiento_base_oz: onzas[0],
    rendimiento: onzas.map((t) => `${t} oz`).join(" / "),
    parametros_por_tamano: porTamano,
  };
}
