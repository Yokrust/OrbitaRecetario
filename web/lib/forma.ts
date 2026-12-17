/**
 * Los nueve vasos del catálogo en números (design/v3/vasos.json) y cuánto sube cada capa.
 * Se importa del diseño a propósito: al corregir allí una silueta, la app la toma en el
 * siguiente build. `x = 0` es el centro del vaso, `y = 0` la boca, y `y` crece hacia abajo.
 */
import datos from "@design/v3/vasos.json";
import type { Receta, Servicio } from "@shared/tipos";
import { ordenarVasos, proponerVasos, vasoPorId, vasosPorServicio, type Vaso } from "@shared/vasos";

export interface DatosVaso {
  nombre: string;
  corto: string;
  servicio: Servicio;
  oz: number | null;
  /** Solo regula el dibujo de los que no tienen capacidad conocida. No se muestra nunca. */
  llena_dibujo?: number;
  alto: number;
  interior: { alto: number; aire: number; fondo: number };
  caja: { x: number; y: number; ancho: number; alto: number };
  contorno: string;
  interior_d: string;
  asa?: string[];
  plato?: string;
  pie?: string;
  funda?: string[];
  tapa?: string;
  popote?: string;
  escala: { formulario: number; ficha: number; catalogo: number; estante: number };
  /** Medio ancho en 49 alturas iguales, de la boca al fondo. */
  perfil: { exterior: number[]; interior: number[] };
}

const DATOS = datos as unknown as Record<string, DatosVaso>;

/** undefined si esta versión de la app no conoce el vaso: entonces se usa el dibujo genérico. */
export const dibujoDe = (id: string | null | undefined): DatosVaso | undefined =>
  id && Object.hasOwn(DATOS, id) ? DATOS[id] : undefined;

/** Medio ancho de un perfil a una altura `y`, con `alto` el total. */
export function anchoEn(perfil: number[], alto: number, y: number): number {
  const n = perfil.length - 1;
  const f = Math.max(0, Math.min(n, (y / alto) * n));
  const i = Math.min(n - 1, Math.floor(f));
  return perfil[i] + (perfil[i + 1] - perfil[i]) * (f - i);
}

/** Alto mínimo de una capa, en dp y al tamaño del formulario. */
const CAPA_MINIMA = 36;
const LLENO_CON_OZ = 0.92;
const LLENO_SIN_OZ = 0.84;
const TOPE = 0.96;
const ML_POR_OZ = 30;

export interface CapaMedida {
  ml: number;
  /** Agua o hielo sin cifra: completa el vaso. */
  completa?: boolean;
}

/** Alto de cada capa en unidades del vaso (design/v3/README.md → «Cómo se llena»). */
export function alturas(v: DatosVaso, capas: CapaMedida[]): number[] {
  if (!capas.length) return [];
  const interior = v.interior.alto;
  const minimo = Math.min(CAPA_MINIMA / v.escala.formulario, (interior * 0.9) / capas.length);
  const porMl = v.oz
    ? (interior * LLENO_CON_OZ) / (v.oz * ML_POR_OZ)
    : (interior * LLENO_SIN_OZ) / (v.llena_dibujo ?? 300);

  const altos = capas.map((c) => (c.completa ? 0 : Math.max(minimo, c.ml * porMl)));
  const suma = () => altos.reduce((a, b) => a + b, 0);
  const completan = capas.filter((c) => c.completa).length;
  const tope = interior * TOPE - completan * minimo;
  // Si no caben, ceden las que superan el mínimo. Se repite: al ceder, alguna puede llegar a él.
  for (let vuelta = 0; vuelta < capas.length && suma() > tope + 0.01; vuelta++) {
    const grandes = altos.filter((a) => a > minimo).reduce((a, b) => a + b, 0);
    if (!grandes) break;
    const factor = Math.max(0, (tope - (suma() - grandes)) / grandes);
    altos.forEach((a, i) => {
      if (a > minimo) altos[i] = Math.max(minimo, a * factor);
    });
  }
  if (completan) {
    const resto = Math.max(minimo, (interior * LLENO_CON_OZ - suma()) / completan);
    capas.forEach((c, i) => {
      if (c.completa) altos[i] = resto;
    });
  }
  return altos;
}

/** Los vasos de la receta que esta versión sabe dibujar, en el orden del catálogo. Vacío en copias antiguas. */
export function vasosConocidos(receta: Pick<Receta, "vasos">): Vaso[] {
  return ordenarVasos(receta.vasos ?? []).flatMap((id) => (dibujoDe(id) ? (vasoPorId(id) ?? []) : []));
}

/**
 * Vasos para llevar en los que la bebida se sirve según el menú (12 oz las calientes, 16 las frías,
 * también 32 las limonadas) y que todavía no tienen cantidades. La ficha los enseña diciendo que
 * faltan. Si el equipo eligió otro vaso, ese sustituye al primero de la propuesta.
 */
export function vasosPorCompletar(
  receta: Pick<Receta, "vasos" | "categoria" | "temperatura" | "nombre">,
): Vaso[] {
  const { aqui, llevar } = vasosPorServicio({ vasos: receta.vasos ?? [] });
  // Sin vaso de tomar aquí (carajillo, comida) o solo con los de llevar (coctelería) no falta nada.
  if (!aqui.length || receta.categoria === "cocteleria") return [];
  const propuestos = proponerVasos(receta).llevar;
  return propuestos
    .filter((id, i) => !llevar.includes(id) && (i > 0 || !llevar.length))
    .flatMap((id) => (dibujoDe(id) ? (vasoPorId(id) ?? []) : []));
}
