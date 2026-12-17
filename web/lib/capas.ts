import type { Ingrediente, Medida, Receta, Tamano, TipoCapa, Unidad } from "@shared/tipos";
import { medidaPara } from "@shared/tipos";
import { medidaEnVaso, textoShot, type VasoId } from "@shared/vasos";
import { formatearCantidad } from "./texto";

/*
 * Diagrama del vaso según design/v2/tokens.json → capa y diagrama.
 */

/** Tipo de capa, con los concentrados que tienen color propio en tokens.json. */
export type TonoCapa = TipoCapa | "concentrado_matcha" | "concentrado_cacao" | "concentrado_jamaica";

export const COLOR_CAPA: Record<TonoCapa, string> = {
  jarabe: "var(--color-capa-jarabe)",
  hielo: "var(--color-capa-hielo)",
  leche: "var(--color-capa-leche)",
  espuma: "var(--color-capa-espuma)",
  espresso: "var(--color-capa-espresso)",
  cafe_filtrado: "var(--color-capa-cafe-filtrado)",
  agua: "var(--color-capa-agua)",
  concentrado: "var(--color-capa-concentrado)",
  concentrado_matcha: "var(--color-capa-concentrado-matcha)",
  concentrado_cacao: "var(--color-capa-concentrado-cacao)",
  concentrado_jamaica: "var(--color-capa-concentrado-jamaica)",
  licor: "var(--color-capa-licor)",
  fruta: "var(--color-capa-fruta)",
  garnish: "transparent",
  otro: "var(--color-capa-otro)",
};

/** Color del número que va encima de cada capa (tokens.json → capa.*.numero). */
export const NUMERO_CLARO: Partial<Record<TonoCapa, boolean>> = {
  espresso: true,
  cafe_filtrado: true,
  concentrado_cacao: true,
  concentrado_jamaica: true,
};

/** El tono del concentrado lo dice `variante`; «chai» o sin variante usan el color base. */
export function tonoDe(ing: Ingrediente): TonoCapa {
  if (ing.tipo_capa !== "concentrado") return ing.tipo_capa;
  if (ing.variante === "matcha") return "concentrado_matcha";
  if (ing.variante === "cacao") return "concentrado_cacao";
  if (ing.variante === "jamaica") return "concentrado_jamaica";
  return "concentrado";
}

/** El garnish no lleva capa; «otro», solo si se mide en ml, oz o g (concentrado de limón). */
export function seDibuja(ing: Ingrediente): boolean {
  if (ing.tipo_capa === "otro") return ing.unidad === "ml" || ing.unidad === "oz" || ing.unidad === "g";
  return ing.tipo_capa !== "garnish";
}

export const ML_POR_OZ = 29.57;
export const ALTO_MINIMO_CAPA = 28;
/** Separación entre el contorno del vaso y las capas. */
const AIRE = 5;

/** Uno de los nueve vasos del catálogo, a una escala (lib/forma.ts). */
export interface FormaReal {
  tipo: "real";
  id: VasoId;
  escala: number;
  /** De la boca a la base (dp). */
  alto: number;
  cx: number;
}

/** Vaso genérico, para lo que no dice en cuál se sirve: carajillo, recetas de ejemplo y copias antiguas. */
export interface FormaVaso {
  /** Cónico (PET y vidrio) o de paredes rectas con asa (cerámica). */
  tipo: "conico" | "taza";
  /** Ancho en la boca, entre centros de trazo. */
  ancho: number;
  /** De la boca al fondo (dp). */
  alto: number;
  radio: number;
  /** Espacio bajo la primera capa. */
  fondo: number;
  /** Espacio entre la pared y las capas. */
  aire: number;
  /** Cuánto se cierra cada lado por dp de alto (0 en las tazas). */
  conicidad: number;
  /** Centro del vaso en el eje x. */
  cx: number;
  /** Asa a la izquierda: de `x` a la pared, de doble línea separada por `hueco`. */
  asa: { x: number; y: number; alto: number; hueco: number; radio: number } | null;
}

/**
 * Geometrías de design/v2/tokens.json → diagrama. Si el menú no dice en qué se sirve,
 * lo frío va en vaso y lo caliente en taza.
 */
function formaVaso(receta: Receta, onzas: number): FormaVaso {
  const vidrio = /vidrio/i.test(receta.vaso);
  const conico =
    vidrio || /pet/i.test(receta.vaso) || (receta.temperatura === "frio" && !/taza|cerámica/i.test(receta.vaso));
  // El vidrio tiene el fondo más grueso que la pared.
  const fondo = vidrio ? 10 : AIRE;
  // A la escala normal, un vaso de 32 oz mediría 896 dp: esas recetas se dibujan a la mitad
  // en todos sus tamaños, para que se siga viendo cuánto crece.
  const escala = receta.tamanos_disponibles.some((t) => t > 16) ? 0.5 : 1;
  const chico = onzas === 4;
  if (conico) {
    const ancho = chico ? 128 : 192;
    return { tipo: "conico", ancho, alto: 28 * escala * onzas, radio: 6, fondo, aire: AIRE, conicidad: 0.07, cx: 4 + ancho / 2, asa: null };
  }
  const ancho = chico ? 128 : 176;
  const alto = chico ? 112 : 18 * escala * onzas;
  return {
    tipo: "taza",
    ancho,
    alto,
    radio: 32,
    fondo: AIRE,
    aire: AIRE,
    conicidad: 0,
    cx: (chico ? 32 : 36) + ancho / 2,
    asa: {
      x: 1,
      y: alto * (chico ? 0.18 : 0.16),
      alto: alto * (chico ? 0.48 : 0.52),
      hueco: 10,
      radio: chico ? 18 : 24,
    },
  };
}

/**
 * Onzas con las que se dibuja una bebida sin tamaño: el vaso más pequeño en el que cabe lo
 * que el menú mide. Si además se completa con agua o hielo sin cifra, al menos 12. Solo
 * decide el dibujo; la ficha nunca lo muestra como dato.
 */
function onzasSupuestas(capas: Pick<Capa, "ml" | "tipo">[]): number {
  const ml = capas.reduce((a, c) => a + c.ml, 0);
  const seCompleta = capas.some((c) => c.ml === 0 && (c.tipo === "agua" || c.tipo === "hielo"));
  return [4, 8, 12, 16].find((oz) => ml <= oz * ML_POR_OZ * 0.96 && (!seCompleta || oz >= 12)) ?? 16;
}

/** Volumen aproximado (ml) en el vaso, solo para dibujar (tokens.json → diagrama.conversion). */
export function volumenMl({ cantidad, unidad }: Medida, tipo: TipoCapa): number {
  if (cantidad === null) return 0;
  switch (unidad) {
    case "ml":
      return cantidad;
    case "g":
      if (tipo === "hielo") return cantidad * 1.08;
      if (tipo === "espresso") return cantidad * 1.1;
      return cantidad;
    case "oz":
      return cantidad * ML_POR_OZ;
    case "shot":
      return cantidad * 33;
    case "gotas":
      return cantidad * 0.05;
    // Piezas, o envases de los que no sabemos cuánto traen.
    case "pza":
    case "rodaja":
    case "diente":
    case "sobre":
    case "lata":
      return 0;
  }
}

export interface Opcion {
  ingrediente: Ingrediente;
  medida: Medida;
  /** En el formulario, mientras nadie ha dicho cuánto lleva. */
  pendiente?: boolean;
}

/** En qué se sirve lo que se está viendo: un vaso del catálogo o, si la receta no lo dice, un tamaño. */
export interface Servido {
  vaso: VasoId | null;
  tamano: Tamano | null;
  /** La receta aún no tiene cantidades para ese vaso: las de los demás no valen y no se enseñan. */
  falta?: boolean;
}

/** null = en ese vaso no va: no se lista ni se dibuja. */
export function medir(receta: Receta, ing: Ingrediente, { vaso, tamano }: Servido): Medida | null {
  return vaso ? medidaEnVaso(ing, vaso) : medidaPara(ing, receta.rendimiento_base_oz, tamano);
}

export interface Capa {
  indice: number; // posición en orden de servido (0 = primero)
  /** Casi siempre uno. Si hay varios son alternativas: se usa uno, y la capa se dibuja con el primero. */
  opciones: Opcion[];
  tipo: TipoCapa;
  tono: TonoCapa;
  ml: number;
  /** Alto de la capa en dp; 0 si no se dibuja. */
  alto: number;
  /** Distancia en dp desde la primera capa hasta la base de la capa (o hasta donde entra el insumo). */
  base: number;
  /** Si se dibuja en el vaso. Garnish, piezas y lo que el menú no mide solo van en la lista. */
  dibujada: boolean;
}

export interface Diagrama {
  forma: FormaVaso;
  capas: Capa[]; // todas, en orden de servido
}

/** Una nota con ml o g se escribió para el primer vaso («en la bebida van 40 ml»): en otro engañaría. */
function sinNotaAjena(receta: Receta, ing: Ingrediente, { vaso }: Servido): Ingrediente {
  if (!vaso || vaso === receta.vasos?.[0] || !/\d\s*(ml|g)\b/.test(ing.nota ?? "")) return ing;
  return { ...ing, nota: undefined };
}

/** Los insumos seguidos con la misma `opcion` son alternativas y cuentan como uno. */
export function agrupar(receta: Receta, ingredientes: Ingrediente[], servido: Servido): Opcion[][] {
  const grupos: Opcion[][] = [];
  for (const original of ingredientes) {
    const medida = medir(receta, original, servido);
    if (!medida) continue;
    const ingrediente = sinNotaAjena(receta, original, servido);
    const opcion: Opcion =
      servido.falta && medida.cantidad !== null
        ? { ingrediente, medida: { cantidad: null, unidad: null, texto: "" }, pendiente: true }
        : { ingrediente, medida };
    const anterior = grupos[grupos.length - 1];
    if (ingrediente.opcion && anterior?.[0].ingrediente.opcion === ingrediente.opcion) anterior.push(opcion);
    else grupos.push([opcion]);
  }
  return grupos;
}

/** design/v2/tokens.json → diagrama. */
export function calcularDiagrama(receta: Receta, servido: Servido): Diagrama {
  const { tamano } = servido;
  const capas: Capa[] = agrupar(receta, receta.ingredientes, servido).map((opciones, indice) => {
    const { ingrediente, medida } = opciones[0];
    const ml = volumenMl(medida, ingrediente.tipo_capa);
    return {
      indice,
      opciones,
      tipo: ingrediente.tipo_capa,
      tono: tonoDe(ingrediente),
      ml,
      alto: 0,
      base: 0,
      dibujada: seDibuja(ingrediente) && ml > 0,
    };
  });

  const forma = formaVaso(receta, tamano ?? onzasSupuestas(capas));
  // Escala única por tipo de vaso: al pasar de 12 a 16 oz crecen el vaso y las capas.
  const dpPorMl = forma.alto / ((tamano ?? onzasSupuestas(capas)) * ML_POR_OZ);
  for (const c of capas) if (c.dibujada) c.alto = Math.max(c.ml * dpPorMl, ALTO_MINIMO_CAPA);

  // Si no caben, se reducen en proporción las que pasan del mínimo. Se repite porque
  // al reducir alguna puede llegar al mínimo y dejar de ceder espacio.
  const tope = (forma.alto - forma.fondo) * 0.96;
  for (let vuelta = 0; vuelta < capas.length; vuelta++) {
    const total = capas.reduce((a, c) => a + c.alto, 0);
    const libres = capas.filter((c) => c.alto > ALTO_MINIMO_CAPA);
    if (total <= tope + 0.01 || !libres.length) break;
    const sumaLibres = libres.reduce((a, c) => a + c.alto, 0);
    const factor = Math.max(0, (tope - (total - sumaLibres)) / sumaLibres);
    for (const c of libres) c.alto = Math.max(ALTO_MINIMO_CAPA, c.alto * factor);
  }

  let base = 0;
  for (const c of capas) {
    c.base = base;
    base += c.alto;
  }
  return { forma, capas };
}

/**
 * Posición de las filas de insumos: cada una querría estar a la altura de su capa, sin
 * pisarse. Cuando chocan, manda la mediana ponderada por volumen, así las capas grandes
 * conservan la guía recta y solo se doblan las de capas finas (regresión isotónica L1).
 * Todo de arriba abajo.
 */
export function repartirFilas(
  filas: { deseado: number; alto: number; peso: number }[],
  separacion: number,
  minimo: number,
  /** Hasta dónde puede llegar la última fila; cede si ni empezando arriba caben. */
  maximo: number,
): number[] {
  let acumulado = 0;
  const desfases = filas.map((f) => {
    const d = acumulado;
    acumulado += f.alto + separacion;
    return d;
  });
  type Bloque = { valores: { v: number; peso: number }[]; valor: number };
  const mediana = (valores: Bloque["valores"]) => {
    const orden = [...valores].sort((a, b) => a.v - b.v);
    const mitad = orden.reduce((a, x) => a + x.peso, 0) / 2;
    let suma = 0;
    for (const x of orden) if ((suma += x.peso) >= mitad) return x.v;
    return orden[orden.length - 1].v;
  };
  const bloques: Bloque[] = [];
  filas.forEach((f, i) => {
    let b: Bloque = { valores: [{ v: f.deseado - desfases[i], peso: f.peso }], valor: f.deseado - desfases[i] };
    while (bloques.length && bloques[bloques.length - 1].valor > b.valor) {
      const valores = [...bloques.pop()!.valores, ...b.valores];
      b = { valores, valor: mediana(valores) };
    }
    bloques.push(b);
  });
  const tope = Math.max(minimo, maximo - (acumulado - separacion));
  return bloques
    .flatMap((b) => b.valores.map(() => Math.min(Math.max(b.valor, minimo), tope)))
    .map((v, i) => v + desfases[i]);
}

const UNIDAD_VISIBLE: Record<Unidad, [string, string]> = {
  ml: ["ml", "ml"],
  g: ["g", "g"],
  shot: ["shot", "shots"],
  pza: ["pieza", "piezas"],
  oz: ["oz", "oz"],
  gotas: ["gota", "gotas"],
  sobre: ["sobre", "sobres"],
  lata: ["lata", "latas"],
  rodaja: ["rodaja", "rodajas"],
  diente: ["diente", "dientes"],
};

export function unidadVisible(unidad: Unidad, cantidad: number): string {
  const [uno, varios] = UNIDAD_VISIBLE[unidad];
  return cantidad === 1 ? uno : varios;
}

/**
 * Cifra y unidad tal como se leen. El espresso es «1 shot sencillo» o «1 shot doble», nunca
 * «2 shots»: la calibración cambia cada día y lo que se pide es uno u otro.
 */
export function partesMedida(cantidad: number, unidad: Unidad): { cifra: string; unidad: string } {
  const shot = unidad === "shot" ? textoShot(cantidad) : null;
  if (shot) return { cifra: shot.slice(0, 1), unidad: shot.slice(2) };
  return { cifra: formatearCantidad(cantidad, unidad), unidad: unidadVisible(unidad, cantidad) };
}

/** Hielo de la ficha (hielo_g) escalado como «proporcional». */
export function hieloPara(receta: Receta, tamano: Tamano | null): number | null {
  const { hielo_g, rendimiento_base_oz: base } = receta;
  if (hielo_g === null || base === null || tamano === null) return hielo_g;
  return Math.round((hielo_g * tamano) / base);
}

/** null si la receta no tiene tamaño. */
export function tamanoInicial({ rendimiento_base_oz: base, tamanos_disponibles }: Receta): Tamano | null {
  if (base !== null && tamanos_disponibles.includes(base)) return base;
  return tamanos_disponibles[0] ?? null;
}
