"use client";

import { useMemo, type RefObject } from "react";
import type { VasoId } from "@shared/vasos";
import { vasoPorId } from "@shared/vasos";
import { COLOR_CAPA, partesMedida, repartirFilas, tonoDe } from "@/lib/capas";
import { dibujoDe, type DatosVaso } from "@/lib/forma";
import { SIN_VASO, gruposEnVista, pendiente, type Formulario, type InsumoF } from "@/lib/formulario";
import { CENTRO_FICHA, destinoDe, dibujarEnVaso } from "@/lib/insumos";
import type { EstadoVaso, MotorVaso } from "@/lib/motor";
import { capitalizar, unidadesDuras } from "@/lib/texto";
import { capasVivas } from "../Cantidades";
import { DibujoPieza, MEDIA_PIEZA, conD, paredDerecha } from "../Vaso";
import { VasoVivo } from "../VasoReal";

/*
 * El vaso grande y sus filas (Figma v3, pantallas 31 a 44; v4, 56 a 72). Medidas en dp desde la esquina
 * del lado del vaso. En la barra mide 848 de ancho y las fórmulas de `geometria` dan los números de la v3;
 * si hay menos alto, el vaso y las filas ceden y el estante sigue abajo.
 */
const ALTO_FILA = 56;
/** En una pantalla más baja las filas ceden hasta aquí; si ni así caben, se desplazan sin guías. */
const ALTO_FILA_MINIMO = 48;
/** Celular: filas de dos líneas, cantidad arriba y nombre abajo; más altas si algún nombre es largo. */
const FILA_DOS_LINEAS = 64;
const FILA_DOS_LINEAS_LARGA = 82;
const ENTRE_FILAS_CEL = 8;

/** Dónde va cada cosa en el lado del vaso. */
export interface Geometria {
  ancho: number;
  /** Margen izquierdo. */
  margen: number;
  techo: number;
  /** Donde apoya la caja del vaso. */
  suelo: number;
  fondoFilas: number;
  xFilas: number;
  anchoFilas: number;
  centroX: number;
  codo: readonly [number, number];
  finGuia: number;
  /** Escala del vaso, a partir de su caja. */
  escala: (v: DatosVaso) => number;
  dosLineas: boolean;
  /** Al guardar, el vaso viaja a su sitio de la ficha: solo en la barra, donde la ficha está al lado. */
  aFicha: boolean;
}

/**
 * Con `ancho` 848 y margen 32, la de la v3: filas en 492, vaso centrado en 244, codo en 458 y 474.
 * En otros anchos, lo mismo en proporción (tablet vertical, horizontal, horizontal baja).
 */
export function geometria(ancho: number, alto: number, margen = 32, aFicha = false): Geometria {
  const anchoFilas = Math.min(324, Math.floor((ancho - 2 * margen) * 0.52));
  const xFilas = ancho - margen - anchoFilas;
  const area = xFilas - 36 - margen;
  const techo = 192;
  const suelo = alto - 164;
  return {
    ancho,
    margen,
    techo,
    suelo,
    fondoFilas: alto - 156,
    xFilas,
    anchoFilas,
    centroX: margen + area / 2,
    codo: [xFilas - 34, xFilas - 18],
    finGuia: xFilas - 4,
    escala: (v) => Math.min(v.escala.formulario * Math.min(1, (suelo - techo) / 444), area / v.caja.ancho),
    dosLineas: false,
    aFicha,
  };
}

const escalaCel = (v: DatosVaso, ancho: number) =>
  Math.min(v.escala.formulario, (ancho / 2 - 24) / v.caja.ancho, 300 / v.caja.alto);

const nombreLargo = (f: Formulario) => f.insumos.some((i) => i.nombre.length > 16);

/** Celular (pantallas 56 y 64): el lienzo mide lo que piden el vaso o las filas, y la página se desplaza. */
export function geometriaCel(f: Formulario, ancho: number): Geometria {
  const v = dibujoDe(f.vista === SIN_VASO ? VASO_TENUE : f.vista) ?? dibujoDe(VASO_TENUE)!;
  const fila = nombreLargo(f) ? FILA_DOS_LINEAS_LARGA : FILA_DOS_LINEAS;
  const n = f.insumos.length;
  const altoVaso = (v.caja.y + v.caja.alto) * escalaCel(v, ancho) + 8;
  const alto = Math.max(200, altoVaso, n * fila + (n - 1) * ENTRE_FILAS_CEL);
  const anchoFilas = Math.floor(ancho / 2) - 4;
  const xFilas = ancho - anchoFilas;
  return {
    ancho,
    margen: 0,
    techo: 0,
    suelo: alto - 4,
    fondoFilas: alto,
    xFilas,
    anchoFilas,
    centroX: (xFilas - 20) / 2,
    codo: [xFilas - 16, xFilas - 8],
    finGuia: xFilas - 2,
    escala: (vv) => escalaCel(vv, ancho),
    dosLineas: true,
    aFicha: false,
  };
}

/** Sin vaso elegido se enseña uno apagado. */
const VASO_TENUE: VasoId = "vaso_corto";

/** Lo que se lee en la fila: «150 ml», «Doble», «Alargar», «¿Cuánto?». */
export function leerCantidad(i: InsumoF, f: Formulario): { texto: string; unidad?: string; fuerte: boolean } {
  if (i.sinCifra !== null)
    return i.sinCifra ? { texto: capitalizar(i.sinCifra), fuerte: true } : { texto: "Sin medida", fuerte: false };
  const cifra = i.cifras[f.vista];
  if (cifra === null) return { texto: "No lleva", fuerte: false };
  if (cifra === undefined || !i.unidad) return { texto: "¿Cuánto?", fuerte: false };
  if (i.unidad === "shot" && (cifra === 1 || cifra === 2)) return { texto: cifra === 1 ? "Sencillo" : "Doble", fuerte: true };
  const { cifra: texto, unidad } = partesMedida(cifra, i.unidad);
  return { texto, unidad, fuerte: true };
}

export function VasoYFilas({
  f,
  alto,
  geo: geoDado,
  seleccion,
  faltan,
  animar,
  guardada,
  motorRef,
  alElegir,
}: {
  f: Formulario;
  /** Alto de la pantalla (dp). */
  alto: number;
  /** Sin dar: la de la barra. */
  geo?: Geometria;
  seleccion: string | null;
  /** Ya se intentó guardar: lo que falta se marca. */
  faltan: boolean;
  animar: boolean;
  guardada: boolean;
  motorRef: RefObject<MotorVaso | null>;
  alElegir: (clave: string) => void;
}) {
  // La de la barra, una vez por alto: un objeto nuevo en cada render rehace el dibujo con cada tecla.
  const geoBarra = useMemo(() => geometria(848, alto, 32, true), [alto]);
  const geo = geoDado ?? geoBarra;
  const vaso = f.vista === SIN_VASO || !dibujoDe(f.vista) ? null : f.vista;
  const id = vaso ?? VASO_TENUE;
  const { suelo, fondoFilas, techo, xFilas, codo, finGuia, dosLineas } = geo;

  const { forma, boca, piezas, estado, grupos, dibujo, escalaFicha } = useMemo(() => {
    const v = dibujoDe(id)!;
    // A 800 de alto caben todos; con menos (barra de estado de Android), se reducen a la vez.
    const escala = geo.escala(v);
    const grupos = gruposEnVista(f);
    const cx = geo.centroX - (v.caja.x + v.caja.ancho / 2) * escala;
    const boca = suelo - (v.caja.y + v.caja.alto) * escala;
    const dibujo = dibujarEnVaso(id, grupos.map((g) => g.opciones), escala, cx);
    const conCapa = new Set(dibujo.bandas.map((b) => b.clave));
    const elegido = grupos.find((g) => seleccion !== null && g.claves.includes(seleccion));
    const estado: EstadoVaso = {
      id,
      escala,
      cx,
      boca,
      capas: capasVivas(dibujo.bandas, (b) => grupos[b.clave].claves[0]),
      sueltos: grupos.flatMap((g, i) => {
        const tono = tonoDe(g.opciones[0].ingrediente);
        return conCapa.has(i) ? [] : [{ clave: g.claves[0], color: tono === "garnish" ? "var(--color-acero)" : COLOR_CAPA[tono] }];
      }),
      seleccion: elegido?.claves[0] ?? null,
      tenue: vaso === null,
      tapa: false,
    };
    return { forma: dibujo.forma, boca, piezas: dibujo.piezas, estado, grupos, dibujo, escalaFicha: v.escala.ficha };
  }, [f, id, vaso, seleccion, suelo, geo]);

  // Filas de arriba abajo: lo último que entra, arriba.
  const interior = dibujoDe(id)!.interior.alto * forma.escala;
  const filas = [...f.insumos].reverse().map((insumo) => {
    const grupo = grupos.findIndex((g) => g.claves.includes(insumo.clave));
    const enGrupo = grupo < 0 ? -1 : grupos[grupo].claves.indexOf(insumo.clave);
    return {
      insumo,
      // La guía sale del primero de las alternativas, que es el que se dibuja.
      alto: enGrupo === 0 ? (dibujo.bandas.find((b) => b.clave === grupo)?.alto ?? 1) : 1,
      destino: enGrupo === 0 ? destinoDe(grupo, grupos[grupo].opciones[0], dibujo, interior) : null,
      alternativa: enGrupo > 0,
    };
  });
  const sitio = fondoFilas - techo;
  const filaCel = nombreLargo(f) ? FILA_DOS_LINEAS_LARGA : FILA_DOS_LINEAS;
  const caben = dosLineas || (filas.length * ALTO_FILA_MINIMO <= sitio && filas.length <= 8);
  const altoFila = dosLineas ? filaCel : caben ? Math.min(ALTO_FILA, sitio / filas.length) : ALTO_FILA;
  const separacion = dosLineas
    ? ENTRE_FILAS_CEL
    : filas.length > 1
      ? Math.max(0, Math.min(16, (sitio - altoFila * filas.length) / (filas.length - 1)))
      : 0;
  let cerca = boca + interior;
  const deseados = [...filas]
    .reverse()
    .map((fila) => (cerca = fila.destino ? boca + fila.destino.y : cerca))
    .reverse();
  const posiciones = caben
    ? repartirFilas(
        // Cuando chocan, la guía recta es la de la capa más alta.
        filas.map((fila, i) => ({ deseado: deseados[i] - altoFila / 2, alto: altoFila, peso: fila.alto })),
        separacion,
        techo,
        fondoFilas,
      )
    : filas.map((_, i) => i * altoFila);

  // Al guardar, el vaso va a su sitio de la ficha (pantalla 48).
  const caja = dibujoDe(id)!.caja;
  const s = geo.aFicha ? escalaFicha / forma.escala : 1;
  const cxFicha = 296 + CENTRO_FICHA - (caja.x + caja.ancho / 2) * escalaFicha;
  const bocaFicha = 148 + Math.min(322, (alto - 156) / 2) - (caja.y + caja.alto / 2) * escalaFicha;

  const lista = (
    <ul aria-label="Insumos y cantidades, de arriba abajo">
      {filas.map(({ insumo, alternativa }, i) => {
        const elegido = insumo.clave === seleccion;
        const { texto, unidad, fuerte } = leerCantidad(insumo, f);
        const falta = faltan && pendiente(insumo, f.vista);
        return (
          <li
            key={insumo.clave}
            data-fila={insumo.clave}
            className="mueve absolute top-0"
            style={{ left: caben ? xFilas : 0, width: geo.anchoFilas, transform: `translateY(${posiciones[i]}px)` }}
          >
            <button
              type="button"
              aria-pressed={elegido}
              onClick={() => alElegir(insumo.clave)}
              style={{ height: altoFila }}
              className={`flex w-full rounded-m px-3 text-left active:bg-pulsado ${
                dosLineas ? "flex-col justify-center" : "items-center"
              } ${elegido ? "bg-control" : ""}`}
            >
              <span
                className={`flex shrink-0 items-baseline gap-1.5 ${dosLineas ? "" : "w-29"} ${falta ? "text-falta" : fuerte ? "" : "text-acero"}`}
              >
                <span
                  className={
                    texto.length > 9 && !dosLineas
                      ? "text-secundario font-medium"
                      : fuerte
                        ? `text-medida whitespace-nowrap ${dosLineas ? "leading-8" : ""}`
                        : "text-etiqueta font-normal whitespace-nowrap"
                  }
                >
                  {texto}
                </span>
                {unidad && <span className="text-unidad text-acero">{unidad}</span>}
              </span>
              <span className={dosLineas ? "line-clamp-2 text-[16px] leading-5 font-medium" : "line-clamp-2 text-etiqueta text-balance"}>
                {unidadesDuras(insumo.nombre)}
                {alternativa && <span className="font-normal text-acero">, o</span>}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className={animar ? "armar-animado" : ""}>
      <svg
        data-sale="vaso"
        width={geo.ancho}
        height={10}
        className="pointer-events-none absolute inset-0 overflow-visible"
        role="img"
        aria-label={vaso ? `${vasoPorId(vaso)?.nombre}, con lo que lleva` : "Vaso sin elegir"}
        style={
          guardada
            ? { transform: `translate(${cxFicha - s * forma.cx}px, ${bocaFicha - s * boca}px) scale(${s})` }
            : undefined
        }
      >
        <VasoVivo estado={estado} animar={animar} motorRef={motorRef} desde={geo.aFicha ? undefined : Math.max(0, boca - 140)} />
        {piezas.map((p) => (
          <g key={p.clave} className="mueve" style={{ transform: `translateY(${boca}px)` }}>
            <DibujoPieza pieza={p} cx={forma.cx} />
          </g>
        ))}
      </svg>

      <div data-sale="funde">
        {caben ? (
          <>
            <svg aria-hidden width={geo.ancho} height={10} className="pointer-events-none absolute inset-0 overflow-visible">
              {filas.map(({ insumo, destino }, i) => {
                if (!destino) return null;
                const y = boca + destino.y;
                const yFila = posiciones[i] + altoFila / 2;
                const pared = paredDerecha(forma, destino.y);
                const punto = pared - 28;
                const inicio =
                  destino.tipo === "capa" ? pared : destino.tipo === "punto" ? punto + 3 : forma.cx + MEDIA_PIEZA[destino.tipo];
                return (
                  <g key={insumo.clave} fill="none" stroke="var(--color-borde-control)">
                    <path
                      className="mueve"
                      {...conD(`M ${inicio} ${y} L ${codo[0]} ${y} L ${codo[1]} ${yFila} L ${finGuia} ${yFila}`)}
                    />
                    {destino.tipo === "punto" && (
                      <circle
                        className="mueve"
                        r={2.5}
                        fill="var(--color-superficie)"
                        style={{ transform: `translate(${punto}px, ${y}px)` }}
                      />
                    )}
                  </g>
                );
              })}
            </svg>
            {lista}
          </>
        ) : (
          <div className="absolute overflow-y-auto" style={{ left: xFilas, top: techo, width: 340, height: sitio }}>
            <div className="relative" style={{ height: filas.length * ALTO_FILA }}>
              {lista}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** Comida y extras (pantalla 42): filas de 64 a todo el ancho, en el orden en que se leen. */
export function FilasComida({
  f,
  seleccion,
  faltan,
  alElegir,
  enFlujo = false,
}: {
  f: Formulario;
  seleccion: string | null;
  faltan: boolean;
  alElegir: (clave: string) => void;
  /** Celular: dentro de la página que se desplaza. */
  enFlujo?: boolean;
}) {
  if (!f.insumos.length) return null;
  return (
    <section
      aria-labelledby="t-ingredientes"
      className={enFlujo ? "mt-6 -mx-3" : "absolute inset-x-0 top-40 bottom-4 overflow-y-auto pr-8 pl-23"}
    >
      <h2 id="t-ingredientes" className="px-3 text-titulo">
        Ingredientes
      </h2>
      <ul className="mt-2">
        {f.insumos.map((i) => {
          const { texto, unidad, fuerte } = leerCantidad(i, f);
          const falta = faltan && pendiente(i, f.vista);
          return (
            <li key={i.clave} data-fila={i.clave}>
              <button
                type="button"
                aria-pressed={i.clave === seleccion}
                onClick={() => alElegir(i.clave)}
                className={`flex h-tamano w-full items-center rounded-m px-3 text-left active:bg-pulsado ${i.clave === seleccion ? "bg-control" : ""}`}
              >
                <span className={`flex w-42 shrink-0 items-baseline gap-1.5 cel:w-32 ${falta ? "text-falta" : fuerte ? "" : "text-acero"}`}>
                  <span className={fuerte ? "text-medida" : "text-etiqueta font-normal"}>{texto}</span>
                  {unidad && <span className="text-unidad text-acero">{unidad}</span>}
                </span>
                <span className="line-clamp-2 text-insumo">{unidadesDuras(i.nombre)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
