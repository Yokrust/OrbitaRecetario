"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Receta } from "@shared/tipos";
import { vasoPorId } from "@shared/vasos";
import { COLOR_CAPA, partesMedida, repartirFilas, type FormaReal, type Opcion, type Servido } from "@/lib/capas";
import { useDisposicion, type Disposicion } from "@/lib/disposicion";
import { dibujoDe, type DatosVaso } from "@/lib/forma";
import { CAPA_MINIMA_FICHA, dibujarMenu, type Banda, type FilaInsumo, type SitioVaso } from "@/lib/insumos";
import type { EstadoVaso } from "@/lib/motor";
import { capitalizar, unidadesDuras } from "@/lib/texto";
import { DibujoPieza, DibujoVaso, MEDIA_PIEZA, conD, paredDerecha } from "./Vaso";
import { VasoVivo } from "./VasoReal";

/*
 * Ficha de solo insumos (Figma v3: pantallas 46 a 48; v2: 16 a 27). Medidas en dp desde el pie
 * del título «Cantidades para tomar aquí».
 */
const BOCA = 38;
const PRIMERA_FILA = 20;
const X_INSUMOS = 444;
const CODO = [388, 408] as const;
/** Con los vasos del catálogo, que llegan más a la derecha. */
const CODO_REAL = [408, 420] as const;
/** Centro de la caja del vaso (470 dp desde arriba de la pantalla). */
const CENTRO_REAL = 322;
const FIN_GUIA = 432;
const CORCHETE = 428;
const ALTO_OPCION = 48;
const PRIMERA_OPCION = 54; // del borde del grupo al centro de la primera alternativa

/** Cantidades de 56 como en la barra, o de 40 donde el vaso es más pequeño (celular, horizontal baja). */
type Talla = "grande" | "media";

/**
 * Cómo se reparte la columna en cada disposición (design/v4/README.md → «Vaso y guías»). En la barra y en
 * horizontal, la de la v10.
 */
interface Columna {
  talla: Talla;
  sitio: SitioVaso;
  /** Escala del vaso genérico (carajillo y recetas sin vaso del catálogo). */
  escalaGenerica: number;
  xInsumos: number;
  anchoInsumos: number;
  codo: readonly [number, number];
  codoReal: readonly [number, number];
  finGuia: number;
  corchete: number;
  /** null: la boca se centra en el alto que hay, como en la barra. Si no, a esa altura y la página se desplaza. */
  boca: ((v: DatosVaso | null, escala: number) => number) | null;
  separacion: number;
}

const BARRA: Columna = {
  talla: "grande",
  sitio: {},
  escalaGenerica: 1,
  xInsumos: X_INSUMOS,
  anchoInsumos: 244,
  codo: CODO,
  codoReal: CODO_REAL,
  finGuia: FIN_GUIA,
  corchete: CORCHETE,
  boca: null,
  separacion: 24,
};

/** Arriba del todo, con sitio para la tapa y el popote. */
const bocaArriba = (margen: number) => (v: DatosVaso | null, k: number) => (v ? margen - v.caja.y * k : margen + 6);

function columnaPara(d: Disposicion, ancho: number): Columna {
  const conInsumosEn = (x: number, resto: Partial<Columna>): Columna => ({
    ...BARRA,
    xInsumos: x,
    anchoInsumos: Math.min(244, ancho - x),
    codo: [x - 30, x - 18],
    codoReal: [x - 30, x - 18],
    finGuia: x - 8,
    corchete: x - 12,
    ...resto,
  });
  if (d === "cel") {
    // El vaso en la mitad izquierda; las cantidades, de 40, en la derecha.
    const mitad = Math.floor(ancho / 2) - 8;
    return conInsumosEn(mitad + 24, {
      talla: "media",
      sitio: { escala: (v) => Math.min(v.escala.ficha, mitad / v.caja.ancho, 420 / v.caja.alto), centro: mitad / 2 },
      escalaGenerica: Math.min(1, mitad / 348),
      boca: bocaArriba(16),
      separacion: 16,
    });
  }
  if (d === "baja") {
    return conInsumosEn(232, {
      talla: "media",
      sitio: { escala: (v) => Math.min(v.escala.ficha, 200 / v.caja.ancho, 300 / v.caja.alto), centro: 100 },
      escalaGenerica: 200 / 348,
      separacion: 4,
    });
  }
  if (d === "vertical") {
    // El vaso, de hasta 380 de ancho; las cantidades de 56, como en la barra.
    return conInsumosEn(424, {
      sitio: { escala: (v) => Math.min(v.escala.ficha * 1.25, 380 / v.caja.ancho), centro: 190 },
      escalaGenerica: 1,
      boca: bocaArriba(24),
    });
  }
  if (d === "horizontal" && ancho < 688) {
    // Horizontal de menos de 1016 de ancho: la columna no llega a 688. Cantidades de 56 a la derecha,
    // con su ancho de la barra; el vaso se reduce para caber en lo que queda.
    const x = Math.max(200, ancho - 244);
    const area = x - 48;
    return conInsumosEn(x, {
      sitio: { escala: (v) => Math.min(v.escala.ficha, area / v.caja.ancho), centro: (x - 36) / 2 },
      escalaGenerica: Math.min(1, area / 348),
    });
  }
  return BARRA;
}

/** La coctelería va siempre en vasos para llevar, también si se toma aquí: ahí no se distingue. */
export function tituloCantidades({ categoria }: Pick<Receta, "categoria">, { vaso }: Servido): string {
  if (categoria === "cocteleria") return "Cantidades";
  return vaso && vasoPorId(vaso)?.servicio === "llevar" ? "Cantidades para llevar" : "Cantidades para tomar aquí";
}

/** Las capas de la ficha para el vaso con movimiento. */
export function capasVivas(bandas: Banda[], clave: (b: Banda) => string): EstadoVaso["capas"] {
  return bandas.map((b) => ({
    clave: clave(b),
    colores: b.tonos.map((t) => COLOR_CAPA[t]),
    alto: b.alto,
    opacidad: b.pendiente ? 0.3 : 1,
    borde: b.tonos[0] === "espuma",
    solido: b.tonos[0] === "hielo",
  }));
}

/**
 * Cifra con unidad, la palabra del menú («Alargar», «½») o «Sin medida». `compacta` quita el
 * aire de las que son texto normal, en las filas sin guía: así caben seis insumos con notas.
 */
function CantidadGrande({
  medida,
  pendiente,
  compacta = false,
  talla = "grande",
}: Pick<Opcion, "medida" | "pendiente"> & { compacta?: boolean; talla?: Talla }) {
  if (talla === "media") return <CantidadMedia medida={medida} pendiente={pendiente} />;
  const alto = compacta ? "" : "leading-[60px]";
  if (pendiente) return <p className={`text-insumo font-normal text-acero ${alto}`}>Falta</p>;
  if (medida.cantidad !== null) {
    const { cifra, unidad } = partesMedida(medida.cantidad, medida.unidad);
    return (
      <p className="text-cantidad-grande whitespace-nowrap">
        {cifra}
        <span className="ml-2.5 text-insumo font-normal tracking-normal text-acero">{unidad}</span>
      </p>
    );
  }
  if (!medida.texto) return <p className={`text-insumo font-normal text-acero ${alto}`}>Sin medida</p>;
  const { length } = medida.texto;
  const estilo =
    length <= 2 ? "text-cantidad-grande" : length <= 8 ? "text-medida-grande" : `text-insumo font-semibold ${alto}`;
  return <p className={`whitespace-nowrap ${estilo}`}>{capitalizar(medida.texto)}</p>;
}

/** La de 40 (celular y horizontal baja). */
function CantidadMedia({ medida, pendiente }: Pick<Opcion, "medida" | "pendiente">) {
  if (pendiente) return <p className="text-insumo leading-11 font-normal text-acero">Falta</p>;
  if (medida.cantidad !== null) {
    const { cifra, unidad } = partesMedida(medida.cantidad, medida.unidad);
    return (
      <p className="text-cantidad whitespace-nowrap">
        {cifra}
        <span className="ml-2 text-unidad text-acero">{unidad}</span>
      </p>
    );
  }
  if (!medida.texto) return <p className="text-insumo leading-11 font-normal text-acero">Sin medida</p>;
  return (
    <p className={medida.texto.length <= 9 ? "text-medida whitespace-nowrap" : "py-2 text-insumo leading-7 font-semibold text-balance"}>
      {capitalizar(medida.texto)}
    </p>
  );
}

function Nota({ texto, talla = "grande" }: { texto?: string; talla?: Talla }) {
  if (!texto) return null;
  return (
    <p className={`text-pretty text-acero ${talla === "media" ? "text-secundario" : "text-cuerpo"}`}>{unidadesDuras(texto)}</p>
  );
}

/** Alternativas: se ven todas a la vez y se usa una. */
function Alternativas({ opciones }: { opciones: Opcion[] }) {
  return (
    <>
      <p className="text-cuerpo text-acero">Elige {opciones[0].ingrediente.opcion}</p>
      <ul>
        {opciones.map(({ ingrediente, medida, pendiente }, i) => {
          const partes = medida.cantidad !== null ? partesMedida(medida.cantidad, medida.unidad) : null;
          return (
            <li key={i} className="flex h-12 items-baseline gap-1.5 whitespace-nowrap cel:h-auto cel:min-h-12 cel:flex-wrap cel:py-1 cel:whitespace-normal">
              {partes && <span className="text-cantidad leading-[48px]">{partes.cifra}</span>}
              {partes && <span className="text-unidad text-acero">{partes.unidad}</span>}
              {pendiente && <span className="text-cuerpo text-acero">Falta</span>}
              {!partes && medida.texto && <span className="text-medida leading-[48px]">{capitalizar(medida.texto)}</span>}
              <span className="text-etiqueta leading-[48px]">{unidadesDuras(ingrediente.nombre)}</span>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function altoEstimado({ opciones }: FilaInsumo, talla: Talla): number {
  if (opciones.length > 1) return 28 + ALTO_OPCION * opciones.length;
  const { nombre, nota } = opciones[0].ingrediente;
  if (talla === "media") return 44 + 24 * Math.ceil(nombre.length / 16) + (nota ? 20 * Math.ceil(nota.length / 22) : 0);
  return 60 + 28 * Math.ceil(nombre.length / 22) + (nota ? 28 * Math.ceil(nota.length / 26) : 0);
}

/** Del borde de la fila al punto al que llega la guía. */
function ancla({ opciones }: FilaInsumo, talla: Talla): number {
  return opciones.length > 1 ? PRIMERA_OPCION + (ALTO_OPCION / 2) * (opciones.length - 1) : talla === "media" ? 22 : 30;
}

export function CantidadesConVaso({
  receta,
  servido,
  grupos,
  animado,
}: {
  receta: Receta;
  servido: Servido;
  grupos: Opcion[][];
  animado: boolean;
}) {
  const disposicion = useDisposicion();
  const bloque = useRef<HTMLDivElement>(null);
  const [anchoColumna, setAnchoColumna] = useState(688);
  const col = useMemo(() => columnaPara(disposicion, anchoColumna), [disposicion, anchoColumna]);
  const { talla } = col;
  const { forma, bandas, piezas, filas } = useMemo(
    () => dibujarMenu(receta, servido, grupos, CAPA_MINIMA_FICHA, col.sitio),
    [receta, servido, grupos, col],
  );
  const real = forma.tipo === "real" ? forma : null;
  // El genérico se dibuja en dp de la barra y se reduce entero.
  const kg = real ? 1 : col.escalaGenerica;
  const lista = useRef<HTMLUListElement>(null);
  const [medidos, setMedidos] = useState<number[] | null>(null);
  const [disponible, setDisponible] = useState(628);

  useLayoutEffect(() => {
    const ul = lista.current;
    const columna = bloque.current?.parentElement;
    if (!ul || !columna) return;
    const medir = () => {
      const altos = [...ul.children].map((li) => (li as HTMLElement).offsetHeight);
      setMedidos((previos) => (previos?.join() === altos.join() ? previos : altos));
      const conTope = getComputedStyle(columna).overflowY === "auto";
      setDisponible(conTope ? columna.clientHeight - (bloque.current!.offsetTop - columna.offsetTop) - 24 : Infinity);
      setAnchoColumna(bloque.current!.clientWidth || 688);
    };
    const observador = new ResizeObserver(medir);
    for (const li of ul.children) observador.observe(li);
    observador.observe(columna);
    medir();
    return () => observador.disconnect();
  }, [filas.length]);

  const altos = medidos?.length === filas.length ? medidos : filas.map((f) => altoEstimado(f, talla));
  const suma = altos.reduce((a, b) => a + b, 0);
  const holgada = col.separacion;
  const separacion = PRIMERA_FILA + suma + holgada * (filas.length - 1) <= disponible ? holgada : Math.min(holgada, 16);
  const altoLista = suma + separacion * (filas.length - 1);

  // El genérico, si la lista es más alta, se centra respecto a ella; los del catálogo, en su sitio fijo.
  const boca = col.boca
    ? col.boca(real ? dibujoDe(real.id)! : null, real ? real.escala : kg)
    : real
      ? bocaReal(real, disponible)
      : Math.max(BOCA, Math.round(PRIMERA_FILA + (altoLista - forma.alto * kg) / 2 + 4));
  const codo = real ? col.codoReal : col.codo;
  const ultimoDestino = Math.max(0, ...filas.map((f) => f.destino?.y ?? 0));
  const posiciones = repartirFilas(
    filas.map((f, i) => ({
      deseado: boca + (f.destino?.y ?? ultimoDestino) * kg - ancla(f, talla),
      alto: altos[i],
      // Cuando chocan, la guía recta es la de la capa más alta.
      peso: (real && bandas.find((b) => b.clave === f.clave)?.alto) || 1,
    })),
    separacion,
    PRIMERA_FILA,
    disponible,
  );
  const alto = Math.max(boca + forma.alto * kg + 2, ...posiciones.map((p, i) => p + altos[i]));
  const { xInsumos, finGuia, corchete } = col;

  return (
    <div ref={bloque} className={`relative ${animado ? "montaje-animado" : ""}`} style={{ height: alto }}>
      <svg
        width={anchoColumna}
        height={10}
        className="absolute inset-0 overflow-visible"
        role="img"
        aria-label={
          real
            ? `${vasoPorId(real.id)?.nombre} con las cantidades`
            : `Dibujo orientativo de ${forma.tipo === "taza" ? "una taza" : "un vaso"} con las cantidades`
        }
      >
        <g className="mueve" style={{ transform: `translateY(${boca}px)${kg === 1 ? "" : ` scale(${kg})`}` }}>
          {forma.tipo !== "real" && <DibujoVaso forma={forma} bandas={bandas} id="ficha" />}
        </g>
        {real && (
          <VasoVivo
            animar={animado}
            estado={{
              id: real.id,
              escala: real.escala,
              cx: real.cx,
              boca,
              // La clave es el insumo: al cambiar de vaso, su capa va de una altura a otra.
              capas: capasVivas(bandas, (b) => grupos[b.clave].map((o) => o.ingrediente.nombre).join()),
              sueltos: [],
              seleccion: null,
              tenue: false,
              tapa: true,
            }}
          />
        )}
        <g className="mueve" style={{ transform: `translateY(${boca}px)${kg === 1 ? "" : ` scale(${kg})`}` }}>
          {piezas.map((p) => (
            <DibujoPieza key={p.clave} pieza={p} cx={forma.cx} />
          ))}
        </g>
        {filas.map((f, i) => {
          if (!f.destino) return null;
          const { tipo } = f.destino;
          const y = boca + f.destino.y * kg;
          const yFila = posiciones[i] + ancla(f, talla);
          const pared = paredDerecha(forma, f.destino.y) * kg;
          const punto = pared - 28 * kg;
          const inicio =
            tipo === "capa" ? pared : tipo === "punto" ? punto + 3 : (forma.cx + MEDIA_PIEZA[tipo]) * kg;
          const grupo = f.opciones.length > 1;
          const media = (ALTO_OPCION / 2) * (f.opciones.length - 1);
          return (
            <g
              key={f.clave}
              fill="none"
              // Sobre una capa, el gris claro de las guías no se ve: las de las piezas van en acero.
              stroke={tipo === "sobre" || tipo === "rodaja" ? "var(--color-acero)" : "var(--color-borde-control)"}
              strokeWidth={1}
            >
              <path
                className="mueve"
                {...conD(`M ${inicio} ${y} L ${codo[0]} ${y} L ${codo[1]} ${yFila} L ${grupo ? corchete : finGuia} ${yFila}`)}
              />
              {grupo && (
                <path
                  className="mueve"
                  {...conD(
                    `M ${corchete + 8} ${yFila - media} L ${corchete} ${yFila - media} L ${corchete} ${yFila + media} L ${corchete + 8} ${yFila + media}`,
                  )}
                />
              )}
              {tipo === "punto" && (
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

      <ul ref={lista} aria-label="Insumos y cantidades">
        {filas.map((f, i) => (
          <li
            key={f.clave}
            className="mueve absolute top-0"
            style={{ left: xInsumos, width: col.anchoInsumos, transform: `translateY(${posiciones[i]}px)` }}
          >
            {f.opciones.length > 1 ? (
              <Alternativas opciones={f.opciones} />
            ) : (
              <>
                <CantidadGrande {...f.opciones[0]} compacta={!f.destino} talla={talla} />
                <p className={talla === "media" ? "text-etiqueta" : "text-insumo text-balance"}>
                  {unidadesDuras(f.opciones[0].ingrediente.nombre)}
                </p>
                <Nota texto={f.opciones[0].ingrediente.nota} talla={talla} />
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** La caja del vaso, con tapa, popote y plato, centrada en el alto que hay. */
function bocaReal({ id, escala }: FormaReal, disponible: number): number {
  const { caja } = dibujoDe(id)!;
  const centro = Math.min(CENTRO_REAL, (disponible + 16) / 2);
  return Math.round(centro - (caja.y + caja.alto / 2) * escala);
}

/** Comida y extras: a todo el ancho, sin vaso. */
export function ListaIngredientes({ grupos }: { grupos: Opcion[][] }) {
  const d = useDisposicion();
  const talla: Talla = d === "cel" || d === "baja" ? "media" : "grande";
  return (
    <ul aria-label="Ingredientes y cantidades" className="mt-3">
      {grupos.map((opciones, i) => (
        <li
          key={i}
          className="grid min-h-20 grid-cols-[240px_minmax(0,1fr)] items-center border-b border-linea cel:min-h-16 cel:grid-cols-[128px_minmax(0,1fr)]"
        >
          {opciones.length > 1 ? (
            <div className="col-span-2 py-2">
              <Alternativas opciones={opciones} />
            </div>
          ) : (
            <>
              <CantidadGrande medida={opciones[0].medida} talla={talla} />
              <div className="py-2">
                <p className="text-insumo">{unidadesDuras(opciones[0].ingrediente.nombre)}</p>
                <Nota texto={opciones[0].ingrediente.nota} />
              </div>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}
