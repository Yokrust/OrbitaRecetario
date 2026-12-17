"use client";

import { useId, useLayoutEffect, useRef, type RefObject } from "react";
import type { VasoId } from "@shared/vasos";
import { COLOR_CAPA, type Opcion } from "@/lib/capas";
import { dibujoDe } from "@/lib/forma";
import { dibujarEnVaso } from "@/lib/insumos";
import { DESDE_POR_DEFECTO, MotorVaso, type EstadoVaso } from "@/lib/motor";

/*
 * Los nueve vasos del catálogo (Figma v3, 71:1382): quieto, para el catálogo, el estante y los
 * avisos; y con movimiento, para la ficha y el formulario.
 */

/** Dentro de un <svg>, en unidades del vaso: lo escala quien lo usa. */
function Dibujo({
  id,
  grupos,
  uid,
  color = "var(--color-acero)",
  grosor = 2,
}: {
  id: VasoId;
  grupos: Opcion[][];
  uid: string;
  color?: string;
  grosor?: number;
}) {
  const v = dibujoDe(id)!;
  const { bandas } = dibujarEnVaso(id, grupos, 1);
  const trazo = { fill: "none", stroke: color, strokeWidth: grosor, vectorEffect: "non-scaling-stroke" as const };
  const detras = [v.asa?.[0], ...(v.funda ?? []), v.plato, v.pie].filter((d): d is string => Boolean(d));
  return (
    <>
      <clipPath id={uid}>
        <path d={v.interior_d} />
      </clipPath>
      {detras.map((d) => (
        <path key={d} d={d} {...trazo} />
      ))}
      <g clipPath={`url(#${uid})`}>
        {bandas.map(({ clave, tonos, y, alto, pendiente }) =>
          tonos.map((tono, i) => (
            <rect
              key={`${clave}-${tono}`}
              x={-200 + (400 / tonos.length) * i}
              y={y}
              width={400 / tonos.length}
              height={alto}
              fill={COLOR_CAPA[tono]}
              opacity={pendiente ? 0.3 : undefined}
            />
          )),
        )}
        {bandas.map(
          (b, i) =>
            bandas[i - 1]?.tonos.join() === b.tonos.join() && (
              <line
                key={b.clave}
                x1={-200}
                x2={200}
                y1={b.y + b.alto}
                y2={b.y + b.alto}
                stroke="var(--color-superficie)"
                strokeWidth={grosor}
                vectorEffect="non-scaling-stroke"
              />
            ),
        )}
      </g>
      <path d={v.contorno} {...trazo} />
      {v.popote && <path d={v.popote} {...trazo} />}
      {v.tapa && <path d={v.tapa} {...trazo} fill="var(--color-superficie)" />}
    </>
  );
}

/** En la tarjeta del catálogo, de 232 dp: la caja del vaso va centrada. */
export function VasoTarjeta({ id, grupos, className }: { id: VasoId; grupos: Opcion[][]; className?: string }) {
  const uid = useId();
  const { caja, escala } = dibujoDe(id)!;
  const k = escala.catalogo;
  return (
    <svg aria-hidden viewBox="0 0 232 232" className={className}>
      <g
        transform={`translate(${116 - (caja.x + caja.ancho / 2) * k} ${116 - (caja.y + caja.alto / 2) * k}) scale(${k})`}
      >
        <Dibujo id={id} grupos={grupos} uid={uid} />
      </g>
    </svg>
  );
}

/** A la escala que se pida, sin más sitio que el suyo. */
export function VasoQuieto({
  id,
  grupos,
  escala,
  color,
  grosor,
  className,
}: {
  id: VasoId;
  grupos: Opcion[][];
  escala: number;
  color?: string;
  grosor?: number;
  className?: string;
}) {
  const uid = useId();
  const { caja } = dibujoDe(id)!;
  return (
    <svg
      aria-hidden
      width={caja.ancho * escala + 4}
      height={caja.alto * escala + 4}
      viewBox={`${caja.x - 2 / escala} ${caja.y - 2 / escala} ${caja.ancho + 4 / escala} ${caja.alto + 4 / escala}`}
      className={className}
    >
      <Dibujo id={id} grupos={grupos} uid={uid} color={color} grosor={grosor} />
    </svg>
  );
}

/** Hueco de 80×96 con el vaso y su nombre corto: estante del formulario y selector de la ficha. */
export function HuecoVaso({
  id,
  grupos,
  elegido,
  incluido = elegido,
  alPulsar,
  accesible,
  ancho = 80,
  alto = 96,
}: {
  id: VasoId;
  grupos: Opcion[][];
  /** Hueco de 80×96 en la barra; más estrecho donde no caben los nueve (v4). */
  ancho?: number;
  alto?: number;
  /** Es el que se está viendo. */
  elegido: boolean;
  /** Está en la receta, aunque se esté viendo otro. */
  incluido?: boolean;
  alPulsar: () => void;
  accesible: string;
}) {
  const v = dibujoDe(id)!;
  const chico = ancho < 72;
  // El dibujo se reduce con el hueco; el texto, solo a 14 en celular.
  const k = Math.min(1, ancho / 80, alto / 96);
  return (
    <button
      type="button"
      aria-pressed={elegido}
      aria-label={accesible}
      onClick={alPulsar}
      style={ancho === 80 && alto === 96 ? undefined : { width: ancho, height: alto }}
      className={`relative flex h-24 w-20 shrink-0 flex-col items-center justify-end rounded-m pb-1 active:bg-pulsado ${
        elegido ? "bg-control" : ""
      } ${incluido ? "text-tostado" : "text-acero"}`}
    >
      <VasoQuieto
        id={id}
        grupos={incluido ? grupos : []}
        escala={v.escala.estante * k}
        color={incluido ? "var(--color-tostado)" : "var(--color-acero)"}
        grosor={incluido ? 2 : 1}
      />
      <span className={`mt-1 whitespace-nowrap ${chico ? "text-pequeno" : "text-secundario"} ${incluido ? "font-medium" : ""}`}>
        {v.corto}
      </span>
      {incluido && !elegido && <span aria-hidden className="absolute bottom-0.5 h-0.5 w-4 rounded-full bg-tostado" />}
    </button>
  );
}

/** El vaso con movimiento, dentro del <svg> de quien lo usa. `animar` a false coloca sin más. */
export function VasoVivo({
  estado,
  animar,
  motorRef,
  desde,
}: {
  estado: EstadoVaso;
  /** Altura de la que cae lo que se echa. */
  desde?: number;
  animar: boolean;
  /** Para lo que no es estado: que baje la tapa al guardar. */
  motorRef?: RefObject<MotorVaso | null>;
}) {
  const g = useRef<SVGGElement>(null);
  const interno = useRef<MotorVaso | null>(null);
  const uid = useId();

  useLayoutEffect(() => {
    const nuevo = new MotorVaso(g.current!, uid);
    interno.current = nuevo;
    if (motorRef) motorRef.current = nuevo;
    return () => nuevo.destruir();
  }, [uid, motorRef]);

  // `desde` cambia con el vaso elegido, las filas y la disposición, sin que se desmonte nada: antes que
  // el estado, para que lo que cae en este mismo render ya salga de la altura nueva.
  useLayoutEffect(() => {
    if (interno.current) interno.current.desde = desde ?? DESDE_POR_DEFECTO;
  }, [desde, uid, motorRef]);

  // El estado se compara por contenido: un render sin cambios no reinicia el movimiento.
  const huella = JSON.stringify(estado);
  const ultimo = useRef({ estado, animar });
  useLayoutEffect(() => {
    ultimo.current = { estado, animar };
  });
  useLayoutEffect(() => {
    interno.current?.pon(ultimo.current.estado, ultimo.current.animar);
  }, [huella]);

  return <g ref={g} />;
}
