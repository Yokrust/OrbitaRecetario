import type { Medida, Receta, Tamano } from "@shared/tipos";
import type { VasoId } from "@shared/vasos";
import {
  ML_POR_OZ,
  agrupar,
  medir,
  partesMedida,
  seDibuja,
  tonoDe,
  volumenMl,
  type FormaReal,
  type FormaVaso,
  type Opcion,
  type Servido,
  type TonoCapa,
} from "./capas";
import { alturas, dibujoDe, type CapaMedida, type DatosVaso } from "./forma";
import { normalizar } from "./texto";

/*
 * Ficha de solo insumos (design/v2/README.md → Menú real): la de las recetas del menú, que
 * dan cantidades pero no parámetros ni una preparación paso a paso.
 */

export function soloInsumos(receta: Receta): boolean {
  return Object.keys(receta.parametros).length === 0;
}

/**
 * Las fotos de ejemplo de bebidas frías están en vaso de plástico, que sugiere «para llevar»:
 * ahí el dibujo dice más. Las que suba la encargada (URL del bucket) se muestran siempre.
 */
export function sirveFoto(receta: Receta): boolean {
  return !(receta.foto_url.startsWith("/fotos/") && receta.temperatura === "frio");
}

/** «1 shot doble», «Pizca» o "" si el menú solo nombra el insumo. */
function medidaEnTexto(m: Medida): string {
  if (m.cantidad === null) return m.texto;
  const { cifra, unidad } = partesMedida(m.cantidad, m.unidad);
  return `${cifra}\u00a0${unidad}`;
}

/**
 * El contrato no tiene un campo para lo que se consulta al cliente: hoy se reconoce por la
 * nota del insumo y por cómo empieza el paso.
 */
const seConsulta = (nota?: string) => ["preguntar", "ofrecer"].includes(normalizar(nota ?? ""));

export interface Contenido {
  /** Insumos con su cantidad; los alternativos, juntos. */
  grupos: Opcion[][];
  preguntas: string[];
  preparacion: string[];
  garnish: string | null;
}

export function separarContenido(receta: Receta, servido: Servido): Contenido {
  const deGarnish = receta.ingredientes.filter((i) => i.tipo_capa === "garnish" && medir(receta, i, servido));
  const campo = receta.garnish;
  // El campo `garnish` suele repetir un insumo: entonces manda el insumo, que trae la nota.
  const repetido = campo !== null && deGarnish.some((i) => normalizar(campo).includes(normalizar(i.nombre)));
  const garnish = [
    ...(campo !== null && !repetido ? [campo] : []),
    ...deGarnish.filter((i) => !seConsulta(i.nota)).map((i) => [i.nombre, i.nota].filter(Boolean).join(", ")),
  ];
  const esPregunta = (paso: string) => normalizar(paso).startsWith("preguntar");

  return {
    grupos: agrupar(
      receta,
      receta.ingredientes.filter((i) => i.tipo_capa !== "garnish" && !seConsulta(i.nota)),
      servido,
    ),
    preguntas: [
      ...receta.ingredientes
        .filter((i) => seConsulta(i.nota))
        .flatMap((i) => {
          const medida = medir(receta, i, servido);
          if (!medida) return [];
          return [[i.nombre, servido.falta ? "" : medidaEnTexto(medida)].filter(Boolean).join(", ")];
        }),
      ...receta.pasos.filter(esPregunta),
    ],
    preparacion: receta.pasos.filter((p) => !esPregunta(p)),
    garnish: garnish.join("; ") || null,
  };
}

/* ─────────────── Dibujo (tokens.json → diagrama.soloInsumos) ─────────────── */

export interface Banda {
  clave: number;
  /** Más de uno si son alternativas de distinto color: la capa se parte en vertical. */
  tonos: TonoCapa[];
  /** Desde la boca del vaso (dp). */
  y: number;
  alto: number;
  /** En el formulario: todavía sin cantidad. */
  pendiente?: boolean;
}

export type Pieza = { clave: number; tipo: "sobre" | "rodaja"; y: number };

export interface FilaInsumo {
  clave: number;
  opciones: Opcion[];
  /** A qué apunta la guía, desde la boca; null si el insumo solo va en la lista. */
  destino: { tipo: "capa" | "sobre" | "rodaja" | "punto"; y: number } | null;
}

export interface DibujoMenu {
  forma: FormaVaso | FormaReal;
  bandas: Banda[];
  piezas: Pieza[];
  /** De arriba abajo, en el orden de las guías para que no se crucen. */
  filas: FilaInsumo[];
}

const ML_POR_SHOT = 20;
/** Alto mínimo de una capa del vaso genérico (dp). */
export const CAPA_MINIMA_FICHA = 36;
const CAPA_MINIMA = CAPA_MINIMA_FICHA;
/** Hasta dónde llega lo medido cuando la receta no tiene tamaño, y cuando el agua o el hielo completan. */
const LLENO_MEDIDO = 0.84;
const LLENO_COMPLETO = 0.92;

const VASOS = {
  sinTamano: { ancho: 280, alto: 404, fondo: 16 },
  12: { ancho: 192, alto: 292, fondo: 14 },
  16: { ancho: 220, alto: 340, fondo: 14 },
  32: { ancho: 312, alto: 480, fondo: 18 },
} as const;

/** El menú no dice el vaso: la forma es orientativa y sale de la temperatura. */
function formaMenu(receta: Receta, tamano: Tamano | null, poco: boolean): FormaVaso {
  if (receta.temperatura === "frio") {
    const medidas = tamano === null ? VASOS.sinTamano : VASOS[tamano === 16 || tamano === 32 ? tamano : 12];
    return { tipo: "conico", ...medidas, radio: 10, aire: 6, conicidad: 0.04, cx: 188, asa: null };
  }
  // Espresso y cortado: taza corta, con la proporción de la de 4 oz.
  const alto = poco && tamano === null ? 262 : 336;
  return {
    tipo: "taza",
    ancho: 300,
    alto,
    radio: 52,
    fondo: 6,
    aire: 6,
    conicidad: 0,
    cx: 222,
    asa: { x: 6, y: alto * 0.18, alto: alto / 2, hueco: 14, radio: 26 },
  };
}

/** Mililitros para dibujar. Un shot cuenta 20; un espresso sin cifra se dibuja como un shot. */
function mlDe({ ingrediente, medida }: Opcion): number {
  if (ingrediente.tipo_capa === "espresso" && medida.cantidad === null) return ML_POR_SHOT;
  if (medida.unidad === "shot") return medida.cantidad * ML_POR_SHOT;
  return volumenMl(medida, ingrediente.tipo_capa);
}

/** Agua y hielo que el menú no mide («alargar», «½», una lata) completan el vaso. */
function completa({ ingrediente: { tipo_capa }, medida }: Opcion): boolean {
  return (tipo_capa === "agua" || tipo_capa === "hielo") && (medida.cantidad === null || medida.unidad === "lata");
}

/** Mililitros con los que se dibuja en un vaso del catálogo: 30 por onza, y un gramo como un mililitro. */
function mlEnVaso(opcion: Opcion): number {
  const { cantidad, unidad } = opcion.medida;
  if (unidad === "ml" || unidad === "g") return cantidad;
  if (unidad === "oz") return cantidad * 30;
  return mlDe(opcion);
}

/** Qué capa hace cada grupo en un vaso del catálogo, o null si no hace ninguna. */
function capaDe(opciones: Opcion[]): CapaMedida | null {
  const principal = opciones[0];
  const tipo = principal.ingrediente.tipo_capa;
  if (principal.pendiente) return tipo === "garnish" ? null : { ml: 0 };
  if (completa(principal)) return { ml: 0, completa: true };
  const ml = mlEnVaso(principal);
  return ml > 0 && (tipo === "espresso" || seDibuja(principal.ingrediente)) ? { ml } : null;
}

/** Del centro del sobre de té al fondo del vaso (dp). */
const SOBRE_AL_FONDO = 32;

/**
 * La bebida en uno de los nueve vasos (design/v3/README.md → «Cómo se llena»), a la escala que
 * se pida. Al reducirla no se vuelven a aplicar los mínimos: es el mismo dibujo más pequeño.
 */
export function dibujarEnVaso(
  id: VasoId,
  grupos: Opcion[][],
  escala: number,
  cx = 0,
): Omit<DibujoMenu, "filas" | "forma"> & { forma: FormaReal } {
  const v = dibujoDe(id)!;
  const conCapa = grupos.flatMap((opciones, clave) => {
    const capa = capaDe(opciones);
    return capa ? [{ clave, opciones, capa }] : [];
  });
  const altos = alturas(v, conCapa.map((c) => c.capa));
  const interior = v.interior.alto * escala;
  let suelo = interior;
  const bandas = conCapa.map(({ clave, opciones }, i): Banda => {
    const alto = altos[i] * escala;
    suelo -= alto;
    return {
      clave,
      tonos: [...new Set(opciones.map((o) => tonoDe(o.ingrediente)))],
      y: suelo,
      alto,
      ...(opciones[0].pendiente ? { pendiente: true } : {}),
    };
  });
  const ultima = bandas[bandas.length - 1];
  const piezas = grupos.flatMap(([{ medida, pendiente }], clave): Pieza[] => {
    if (pendiente) return [];
    if (medida.unidad === "sobre") return [{ clave, tipo: "sobre", y: interior - SOBRE_AL_FONDO }];
    if (medida.unidad === "rodaja" && ultima) return [{ clave, tipo: "rodaja", y: ultima.y + ultima.alto * 0.765 }];
    return [];
  });
  return { forma: { tipo: "real", id, escala, alto: v.alto * escala, cx }, bandas, piezas };
}

/** Dónde apunta la guía de un insumo, desde la boca; null si solo va en la lista. */
export function destinoDe(
  clave: number,
  principal: Opcion,
  { bandas, piezas }: Pick<DibujoMenu, "bandas" | "piezas">,
  interior: number,
): FilaInsumo["destino"] {
  const banda = bandas.find((b) => b.clave === clave);
  if (banda) return { tipo: "capa", y: banda.y + banda.alto / 2 };
  const pieza = piezas.find((p) => p.clave === clave);
  if (pieza) return { tipo: pieza.tipo, y: pieza.y };
  const { texto } = principal.medida;
  if (texto && normalizar(texto) === "pizca") return { tipo: "punto", y: (bandas.at(-1)?.y ?? interior) - 9 };
  return null;
}

/** De arriba abajo; lo que no está en el dibujo va al final. */
const ordenarFilas = (filas: FilaInsumo[]) =>
  [...filas].reverse().sort((a, b) => (a.destino?.y ?? Infinity) - (b.destino?.y ?? Infinity) || 0);

/** Centro del vaso en la ficha, desde el borde izquierdo de la columna de cantidades. */
export const CENTRO_FICHA = 200;

/** La ficha en un vaso del catálogo: su caja, con asa, plato y tapa, va centrada en la columna. */
/** Dónde y a qué escala va el vaso de la ficha. Sin dar nada, el de la barra. */
export interface SitioVaso {
  /** Escala que quiere quien lo coloca, a partir de la caja del vaso. */
  escala?: (v: DatosVaso) => number;
  /** Centro de la caja del vaso, desde el borde de la columna. */
  centro?: number;
}

function dibujarFichaReal(id: VasoId, grupos: Opcion[][], sitio: SitioVaso = {}): DibujoMenu {
  const v = dibujoDe(id)!;
  const escala = sitio.escala?.(v) ?? v.escala.ficha;
  const centro = sitio.centro ?? CENTRO_FICHA;
  const dibujo = dibujarEnVaso(id, grupos, escala, centro - (v.caja.x + v.caja.ancho / 2) * escala);
  const filas = grupos.map(
    (opciones, clave): FilaInsumo => ({
      clave,
      opciones,
      destino: destinoDe(clave, opciones[0], dibujo, v.interior.alto * escala),
    }),
  );
  return { ...dibujo, filas: ordenarFilas(filas) };
}

export function dibujarMenu(
  receta: Receta,
  { vaso, tamano }: Servido,
  grupos: Opcion[][],
  capaMinima = CAPA_MINIMA,
  sitio?: SitioVaso,
): DibujoMenu {
  if (vaso && dibujoDe(vaso)) return dibujarFichaReal(vaso, grupos, sitio);
  const insumos = grupos.map((opciones, clave) => {
    const principal = opciones[0];
    const llena = completa(principal);
    const ml = llena ? 0 : mlDe(principal);
    const dibuja = llena || (ml > 0 && (seDibuja(principal.ingrediente) || principal.ingrediente.tipo_capa === "espresso"));
    return { clave, opciones, principal, llena, ml: dibuja ? ml : 0, dibuja };
  });
  const medidos = insumos.filter((i) => i.dibuja && !i.llena);
  const rellenos = insumos.filter((i) => i.llena);
  const mlTotal = medidos.reduce((a, i) => a + i.ml, 0);

  const forma = formaMenu(receta, tamano, !rellenos.length && mlTotal <= 60);
  const interior = forma.alto - forma.fondo;
  // Con tamaño, o si algo completa, la escala es la del vaso; si no, lo medido lo llena.
  const dpPorMl =
    tamano !== null || rellenos.length
      ? interior / ((tamano ?? 12) * ML_POR_OZ)
      : (interior * LLENO_MEDIDO) / Math.max(mlTotal, 1);

  const altos = new Map(medidos.map((i) => [i.clave, Math.max(i.ml * dpPorMl, capaMinima)]));
  const suma = () => [...altos.values()].reduce((a, b) => a + b, 0);
  const tope = interior * 0.96 - rellenos.length * capaMinima;
  // Si los mínimos no dejan sitio, ceden las capas grandes.
  for (let vuelta = 0; suma() > tope + 0.01 && vuelta < medidos.length; vuelta++) {
    const grandes = [...altos].filter(([, alto]) => alto > capaMinima);
    if (!grandes.length) break;
    const sumaGrandes = grandes.reduce((a, [, alto]) => a + alto, 0);
    const factor = Math.max(0, (tope - (suma() - sumaGrandes)) / sumaGrandes);
    for (const [clave, alto] of grandes) altos.set(clave, Math.max(capaMinima, alto * factor));
  }
  const resto = interior * LLENO_COMPLETO - suma();
  for (const i of rellenos) altos.set(i.clave, Math.max(capaMinima, resto / rellenos.length));

  let suelo = interior;
  const bandas: Banda[] = [];
  for (const i of insumos) {
    const alto = altos.get(i.clave);
    if (alto === undefined) continue;
    suelo -= alto;
    bandas.push({
      clave: i.clave,
      tonos: [...new Set(i.opciones.map((o) => tonoDe(o.ingrediente)))],
      y: suelo,
      alto,
    });
  }
  const superficie = suelo;
  const ultima = bandas[bandas.length - 1];

  const piezas: Pieza[] = [];
  const filas = insumos.map(({ clave, opciones, principal }): FilaInsumo => {
    const banda = bandas.find((b) => b.clave === clave);
    if (banda) return { clave, opciones, destino: { tipo: "capa", y: banda.y + banda.alto / 2 } };
    const { unidad, texto } = principal.medida;
    if (unidad === "sobre") {
      const y = interior - 32;
      piezas.push({ clave, tipo: "sobre", y });
      return { clave, opciones, destino: { tipo: "sobre", y } };
    }
    if (unidad === "rodaja" && ultima) {
      const y = ultima.y + ultima.alto * 0.765;
      piezas.push({ clave, tipo: "rodaja", y });
      return { clave, opciones, destino: { tipo: "rodaja", y } };
    }
    if (texto && normalizar(texto) === "pizca") return { clave, opciones, destino: { tipo: "punto", y: superficie - 9 } };
    return { clave, opciones, destino: null };
  });

  return { forma, bandas, piezas, filas: ordenarFilas(filas) };
}
