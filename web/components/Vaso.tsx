import type { CSSProperties } from "react";
import type { Receta } from "@shared/tipos";
import { COLOR_CAPA, NUMERO_CLARO, type FormaReal, type FormaVaso, type Servido } from "@/lib/capas";
import { anchoEn, dibujoDe, vasosConocidos } from "@/lib/forma";
import { dibujarMenu, separarContenido, type Banda, type Pieza } from "@/lib/insumos";
import { VasoTarjeta } from "./VasoReal";

/**
 * Vaso genérico en corte (Figma: «Vaso», 34:101, y «Pieza», 46:46), a escala 1:1 en dp: para lo
 * que no dice en cuál de los nueve se sirve. Los del catálogo están en VasoReal.tsx.
 * El origen vertical es la boca, que queda fija: al cambiar de tamaño el vaso crece hacia abajo.
 */

/** Mitad del ancho del vaso a una profundidad dada, entre centros de trazo. */
const medioAncho = (f: FormaVaso, y: number) => f.ancho / 2 - f.conicidad * y;

/** Cara exterior de la pared derecha: de ahí salen las guías. */
export function paredDerecha(f: FormaVaso | FormaReal, y: number): number {
  if (f.tipo !== "real") return f.cx + medioAncho(f, y) + 1;
  return f.cx + anchoEn(dibujoDe(f.id)!.perfil.exterior, f.alto, y) * f.escala + 1;
}

/** Contorno abierto hacia la boca; `aire` lo mete hacia dentro para recortar las capas. */
function contorno(f: FormaVaso, aire: number, fondo: number): string {
  const yFondo = f.alto - fondo;
  const boca = medioAncho(f, 0) - aire;
  const base = medioAncho(f, yFondo) - aire;
  const r = Math.max(2, f.radio - aire);
  const inclinacion = f.conicidad * r;
  return [
    `M ${f.cx - boca} 0`,
    `L ${f.cx - base - inclinacion} ${yFondo - r}`,
    `Q ${f.cx - base} ${yFondo} ${f.cx - base + r} ${yFondo}`,
    `L ${f.cx + base - r} ${yFondo}`,
    `Q ${f.cx + base} ${yFondo} ${f.cx + base + inclinacion} ${yFondo - r}`,
    `L ${f.cx + boca} 0`,
    "Z",
  ].join(" ");
}

/** `d` como atributo y como propiedad CSS (la que Chrome anima). */
export function conD(d: string): { d: string; style: CSSProperties } {
  return { d, style: { d: `path("${d}")` } as CSSProperties };
}

/** Cubos de hielo: separación del centro (dp) y posición en la capa (0–1), sin tapar el número. */
const CUBOS: [number, number, number][] = [
  [-41, 0.19, -6],
  [-5, 0.24, 9],
  [21, 0.21, -8],
  [50, 0.25, 5],
  [-49, 0.44, -5],
  [42, 0.47, 6],
  [-34, 0.74, -8],
  [-11, 0.78, 4],
  [25, 0.79, 8],
  [51, 0.73, -6],
];

const FIRME = { stroke: "var(--color-acero)", strokeWidth: 2, vectorEffect: "non-scaling-stroke" as const };

/** El vaso con sus capas, dentro de un <svg> que pone quien lo usa. */
export function DibujoVaso({
  forma,
  bandas,
  id,
  numeradas = false,
  mini = false,
}: {
  forma: FormaVaso;
  /** De abajo arriba. */
  bandas: Banda[];
  id: string;
  /** Con número de orden: solo si la receta da el orden de servido. */
  numeradas?: boolean;
  mini?: boolean;
}) {
  const { cx, ancho } = forma;
  return (
    <>
      <defs>
        <clipPath id={`${id}-interior`}>
          <path className="mueve" {...conD(contorno(forma, forma.aire, forma.fondo))} />
        </clipPath>
      </defs>

      {forma.asa && <Asa forma={forma} asa={forma.asa} mini={mini} />}

      <g clipPath={`url(#${id}-interior)`}>
        {bandas.map(({ clave, tonos, y, alto }) =>
          tonos.map((tono, i) => (
            <rect
              key={`${clave}-${tono}`}
              className="mueve"
              x={cx - ancho / 2 + (ancho / tonos.length) * i}
              y={y}
              width={ancho / tonos.length}
              height={alto}
              style={{ y, height: alto } as CSSProperties}
              fill={COLOR_CAPA[tono]}
            />
          )),
        )}
        {/* Dos capas seguidas del mismo color se separan con una línea de 2 dp. */}
        {bandas.map((b, i) => {
          const debajo = bandas[i - 1];
          if (!debajo || debajo.tonos.join() !== b.tonos.join()) return null;
          return (
            <path
              key={b.clave}
              className="mueve"
              {...conD(`M ${cx - ancho / 2} ${debajo.y} L ${cx + ancho / 2} ${debajo.y}`)}
              {...FIRME}
              stroke="var(--color-superficie)"
            />
          );
        })}
        {!mini &&
          bandas
            .filter((b) => b.tonos[0] === "hielo" && b.alto > 70)
            .map((b) =>
              CUBOS.map(([dx, fraccion, giro], i) => (
                <g
                  key={`${b.clave}-${i}`}
                  className="mueve"
                  style={{ transform: `translate(${cx + (dx * ancho) / 192}px, ${b.y + b.alto * fraccion}px)` }}
                >
                  <rect
                    x={-9}
                    y={-9}
                    width={18}
                    height={18}
                    rx={3}
                    transform={`rotate(${giro})`}
                    fill="none"
                    stroke="var(--color-capa-hielo-cubo)"
                    strokeWidth={1}
                  />
                </g>
              )),
            )}
      </g>

      {/* La espuma casi no se distingue del blanco: lleva borde interior. */}
      {bandas
        .filter((b) => b.tonos[0] === "espuma")
        .map((b) => {
          const arriba = b.y + 0.5;
          const abajo = arriba + b.alto - 1;
          const a = medioAncho(forma, arriba) - forma.aire - 0.5;
          const c = medioAncho(forma, abajo) - forma.aire - 0.5;
          return (
            <path
              key={b.clave}
              className="mueve"
              {...conD(`M ${cx - a} ${arriba} L ${cx + a} ${arriba} L ${cx + c} ${abajo} L ${cx - c} ${abajo} Z`)}
              fill="none"
              stroke="var(--color-borde-control)"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
          );
        })}

      {/* Una sola capa no necesita número de orden. */}
      {numeradas &&
        bandas.length > 1 &&
        bandas.map((b) => (
          <text
            key={b.clave}
            x={cx}
            y={0}
            style={{ transform: `translateY(${b.y + b.alto / 2}px)` }}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={16}
            fontWeight={500}
            fill={NUMERO_CLARO[b.tonos[0]] ? "var(--color-numero-claro)" : "var(--color-numero-oscuro)"}
            className="mueve"
            aria-hidden
          >
            {b.clave + 1}
          </text>
        ))}

      <path className="mueve" {...conD(contorno(forma, 0, 0))} fill="none" strokeLinejoin="round" {...FIRME} />
      <rect x={cx - ancho / 2 - 3} y={-5} width={ancho + 6} height={4} rx={2} fill="var(--color-superficie)" {...FIRME} />
    </>
  );
}

/** Asa a la izquierda, para que las guías salgan por la derecha. */
function Asa({ forma, asa, mini }: { forma: FormaVaso; asa: NonNullable<FormaVaso["asa"]>; mini: boolean }) {
  const pared = forma.cx - forma.ancho / 2;
  const linea = (hueco: number) => {
    const r = asa.radio - hueco * 0.85;
    const [x, a, b] = [asa.x + hueco, asa.y + hueco, asa.y + asa.alto - hueco];
    return `M ${pared} ${a} L ${x + r} ${a} Q ${x} ${a} ${x} ${a + r} L ${x} ${b - r} Q ${x} ${b} ${x + r} ${b} L ${pared} ${b}`;
  };
  return (
    <>
      {(mini ? [0] : [0, asa.hueco]).map((hueco) => (
        <path key={hueco} className="mueve" {...conD(linea(hueco))} fill="none" {...FIRME} />
      ))}
    </>
  );
}

/** Medio ancho de cada pieza: de su borde derecho sale la guía. */
export const MEDIA_PIEZA = { sobre: 22, rodaja: 31 } as const;

/** Sobre de té con su hilo, o rodaja de fruta, dentro del vaso. */
export function DibujoPieza({ pieza, cx }: { pieza: Pieza; cx: number }) {
  const { tipo, y } = pieza;
  if (tipo === "sobre")
    return (
      <g className="mueve" style={{ transform: `translateY(${y}px)` }} {...FIRME}>
        <line x1={cx} y1={-y} x2={cx} y2={-18} strokeWidth={1.5} />
        <rect x={cx - 20} y={-18} width={40} height={36} rx={4} fill="var(--color-capa-otro)" />
        <line x1={cx - 20} y1={-8} x2={cx + 20} y2={-8} />
      </g>
    );
  const radios = [0, 60, 120].map((g) => (g * Math.PI) / 180);
  return (
    <g className="mueve" style={{ transform: `translateY(${y}px)` }} strokeWidth={2}>
      <circle cx={cx} cy={0} r={29} fill="var(--color-capa-fruta)" stroke="var(--color-acero)" />
      <circle cx={cx} cy={0} r={22} fill="none" stroke="var(--color-superficie)" />
      {radios.map((g) => (
        <line
          key={g}
          x1={cx - 22 * Math.cos(g)}
          y1={-22 * Math.sin(g)}
          x2={cx + 22 * Math.cos(g)}
          y2={22 * Math.sin(g)}
          stroke="var(--color-superficie)"
        />
      ))}
    </g>
  );
}

const SIN_TAMANO: Servido = { vaso: null, tamano: null };

/** Dibujo de la tarjeta cuando no hay foto: su vaso o, si la receta no lo dice, uno genérico. */
export function VasoMini({ receta, id, className }: { receta: Receta; id: string; className?: string }) {
  const vaso = vasosConocidos(receta)[0];
  if (vaso)
    return (
      <VasoTarjeta
        id={vaso.id}
        grupos={separarContenido(receta, { vaso: vaso.id, tamano: null }).grupos}
        className={className}
      />
    );
  return <VasoMiniGenerico receta={receta} id={id} className={className} />;
}

function VasoMiniGenerico({ receta, id, className }: { receta: Receta; id: string; className?: string }) {
  const { grupos } = separarContenido(receta, SIN_TAMANO);
  const previo = dibujarMenu(receta, SIN_TAMANO, grupos).forma as FormaVaso;
  // Medidas de la tarjeta de 232 dp (captura 15).
  const { escala, centro, boca } =
    previo.tipo === "conico"
      ? { escala: 0.39, centro: 116, boca: 39 }
      : previo.alto < 300
        ? { escala: 0.373, centro: 130, boca: 68 }
        : { escala: 0.46, centro: 131, boca: 40 };
  const dibujo = dibujarMenu(receta, SIN_TAMANO, grupos, 18 / escala);
  const forma = dibujo.forma as FormaVaso;
  const { bandas } = dibujo;
  return (
    <svg aria-hidden viewBox="0 0 232 232" className={className}>
      <g transform={`translate(${centro - forma.cx * escala} ${boca}) scale(${escala})`}>
        <DibujoVaso forma={forma} bandas={bandas} id={id} mini />
      </g>
    </svg>
  );
}
