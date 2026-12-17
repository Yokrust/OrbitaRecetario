"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Medida, Receta, Tamano } from "@shared/tipos";
import { calcularDiagrama, partesMedida, repartirFilas, type Capa, type Diagrama, type Servido } from "@/lib/capas";
import type { Banda } from "@/lib/insumos";
import { capitalizar, unidadesDuras } from "@/lib/texto";
import { DibujoVaso, conD, paredDerecha } from "./Vaso";

/*
 * Vaso, guías e insumos (Figma: 34:101 y 34:53). Medidas en dp desde el pie del
 * subtítulo «De abajo arriba…».
 */
const BOCA = 45; // boca del vaso
const GROSOR_BOCA = 5; // lo que el borde sobresale por arriba más que el trazo por abajo
const DIFERENCIA_PARA_CENTRAR = 96;
const PRIMERA_FILA = 10; // lo más arriba que puede empezar un insumo
const X_INSUMOS = 256;
const FIN_GUIA = 244;
/** Ancho de la columna en la barra. Si hay menos (celular), el vaso se reduce y las filas se acercan. */
const ANCHO = 448;
const ANCHO_FILAS = 192;
const MEDIA_CANTIDAD = 22; // del borde de la fila al centro de la cantidad
const MEDIO_NOMBRE = 12; // ídem, cuando la fila empieza por una línea de texto normal
const ENTRE_OPCIONES = 28; // la línea «o» entre alternativas
const RADIO_PUNTO = 3;
const SOBRE_LA_NOTA = 30;
const MARGEN_INFERIOR = 24;
/** Sitio para vaso e insumos a 1280×800 sin nota: de 170 a 776 dp. */
const ALTO_DISPONIBLE = 606;

/** Alto de la línea de la cantidad: grande si es una cifra o una palabra corta; 0 si el menú no dice nada. */
function altoMedida(m: Medida): number {
  if (m.cantidad !== null) return 44;
  if (!m.texto) return 0;
  return m.texto.length > 8 ? 24 : 44;
}

/** Alto aproximado de la fila, hasta que se mide en el navegador (y para el HTML del servidor). */
function altoEstimado(c: Capa): number {
  const lineas = (texto: string, porLinea: number) => Math.ceil(texto.length / porLinea);
  return c.opciones.reduce((alto, { ingrediente: { nombre, nota }, medida }, i) => {
    const propio =
      altoMedida(medida) + 24 * lineas(nombre, 20) + (nota ? 20 * lineas(nota, 27) : 0);
    return alto + propio + (i > 0 ? ENTRE_OPCIONES : 0);
  }, 0);
}

/** Cifra con unidad o, si el menú no da cifra, sus palabras («Alargar», «½»). */
function Cantidad({ medida }: { medida: Medida }) {
  if (medida.cantidad !== null) {
    const { cifra, unidad } = partesMedida(medida.cantidad, medida.unidad);
    return (
      <span className="block text-cantidad whitespace-nowrap">
        {cifra}
        <span className="text-unidad text-acero">
          {"\u00a0"}
          {unidad}
        </span>
      </span>
    );
  }
  if (!medida.texto) return null;
  return (
    <span className={`block ${medida.texto.length <= 2 ? "text-cantidad" : altoMedida(medida) === 44 ? "text-medida" : "text-titulo"}`}>
      {capitalizar(medida.texto)}
    </span>
  );
}

/**
 * Montaje de la ficha completa: para recetas con parámetros y pasos, que sí dan el orden
 * de servido. Las del menú usan `CantidadesConVaso`.
 */
export function Montaje({ receta, servido, animado }: { receta: Receta; servido: Servido; animado: boolean }) {
  const diagrama = useMemo(() => calcularDiagrama(receta, servido), [receta, servido]);
  return (
    <>
      <h2 id="t-montaje" className="text-titulo">
        Montaje
      </h2>
      <p className="mt-0.5 text-secundario text-acero">
        {receta.categoria === "filtrado" ? "En la taza queda el café filtrado" : "De abajo arriba, en orden de servido"}
      </p>
      <VasoConInsumos diagrama={diagrama} tamano={servido.tamano} animado={animado} notas={receta.notas} />
    </>
  );
}

/** Altura de la capa dentro del vaso, contada desde la boca. */
const yCapa = ({ forma }: Diagrama, c: Capa) => forma.alto - forma.fondo - c.base - c.alto;

const NOTA = "mt-7.5 text-secundario text-pretty text-acero";

function VasoConInsumos({
  diagrama,
  tamano,
  animado,
  notas,
}: {
  diagrama: Diagrama;
  tamano: Tamano | null;
  animado: boolean;
  notas: string | null;
}) {
  const { forma, capas } = diagrama;
  const bandas: Banda[] = capas
    .filter((c) => c.dibujada)
    .map((c) => ({ clave: c.indice, tonos: [c.tono], y: yCapa(diagrama, c), alto: c.alto }));
  const bloque = useRef<HTMLDivElement>(null);
  const lista = useRef<HTMLOListElement>(null);
  const nota = useRef<HTMLParagraphElement>(null);
  const [medidos, setMedidos] = useState<number[] | null>(null);
  const [disponible, setDisponible] = useState(ALTO_DISPONIBLE);
  const [ancho, setAncho] = useState(ANCHO);

  // El alto de cada fila depende de en cuántas líneas cae su texto, y el sitio que
  // queda, de la pantalla, de la franja de conexión y de la nota.
  useLayoutEffect(() => {
    const ol = lista.current;
    const columna = bloque.current?.parentElement;
    if (!ol || !columna) return;
    const medir = () => {
      const altos = [...ol.children].map((li) => (li as HTMLElement).offsetHeight);
      setMedidos((previos) => (previos?.join() === altos.join() ? previos : altos));
      const conTope = getComputedStyle(columna).overflowY === "auto";
      const pie = nota.current ? nota.current.offsetHeight + SOBRE_LA_NOTA : 0;
      const cabecera = bloque.current!.offsetTop - columna.offsetTop;
      setDisponible(conTope ? columna.clientHeight - cabecera - pie - MARGEN_INFERIOR : Infinity);
      setAncho(bloque.current!.clientWidth || ANCHO);
    };
    const observador = new ResizeObserver(medir);
    for (const li of ol.children) observador.observe(li);
    observador.observe(columna);
    medir();
    return () => observador.disconnect();
  }, [capas.length]);

  const altos = medidos?.length === capas.length ? medidos : capas.map(altoEstimado);

  // En la barra, la de la v3 (k = 1). Más estrecha: filas en la mitad derecha y el vaso, con sus guías, a escala.
  const estrecha = ancho < ANCHO;
  const anchoFilas = estrecha ? Math.min(ANCHO_FILAS, Math.floor(ancho / 2)) : ANCHO_FILAS;
  const xInsumos = estrecha ? ancho - anchoFilas : X_INSUMOS;
  const finGuia = xInsumos - (X_INSUMOS - FIN_GUIA);
  const k = Math.min(1, finGuia / FIN_GUIA);
  const altoForma = forma.alto * k;

  const separacion = capas.length > 5 ? 8 : 16;
  const altoLista = altos.reduce((a, b) => a + b, 0) + separacion * (capas.length - 1);

  // Una taza baja junto a una lista larga se centra respecto a ella y las guías se abren
  // en abanico. En el resto, la boca queda fija y el vaso crece hacia abajo.
  const centrada = forma.tipo === "taza" && altoLista - altoForma > DIFERENCIA_PARA_CENTRAR;
  const boca = centrada ? Math.round(PRIMERA_FILA + (altoLista - altoForma + GROSOR_BOCA * k) / 2) : BOCA;

  // Altura a la que apunta cada guía: el centro de su capa o, si el insumo no se dibuja,
  // un punto donde entra (el garnish, sobre la superficie).
  const objetivo = (c: Capa) => {
    const y = boca + yCapa(diagrama, c) * k;
    if (c.dibujada) return y + (c.alto / 2) * k;
    return c.tipo === "garnish" ? y - 2 * RADIO_PUNTO : y;
  };

  // Del borde de la fila al punto al que llega la guía.
  const centro = (c: Capa) => (altoMedida(c.opciones[0].medida) === 44 ? MEDIA_CANTIDAD : MEDIO_NOMBRE);

  const deArribaAbajo = [...capas].reverse();
  const posiciones = repartirFilas(
    deArribaAbajo.map((c) => ({
      deseado: centrada ? PRIMERA_FILA : objetivo(c) - centro(c),
      alto: altos[c.indice],
      peso: c.dibujada ? c.ml : 0.01,
    })),
    separacion,
    PRIMERA_FILA,
    disponible,
  ).reverse();

  const alto = Math.max(
    boca + altoForma + 2,
    ...capas.map((c) => posiciones[c.indice] + altos[c.indice]),
  );
  // Codo de la guía: más cerca del vaso cuanto más ancho es.
  const codo = (forma.tipo === "taza" && forma.ancho === 176 ? 220 : 212) * k;

  return (
    <>
      <div ref={bloque} className={`relative ${animado ? "montaje-animado" : ""}`} style={{ height: alto }}>
        <svg
          width={ancho}
          height={10}
          className="absolute inset-0 overflow-visible"
          role="img"
          aria-label={`${forma.tipo === "taza" ? "Taza" : "Vaso"}${tamano === null ? "" : ` de ${tamano} oz`}. De abajo arriba: ${capas
            .filter((c) => c.dibujada)
            .map((c) => c.opciones.map((o) => o.ingrediente.nombre.toLowerCase()).join(" o "))
            .join(", ")}`}
        >
          <g className="mueve" style={{ transform: `translateY(${boca}px)${k === 1 ? "" : ` scale(${k})`}` }}>
            <DibujoVaso forma={forma} bandas={bandas} id="ficha" numeradas />
          </g>
          {capas.map((c) => {
            const y = objetivo(c);
            const yFila = posiciones[c.indice] + centro(c);
            const pared = paredDerecha(forma, (y - boca) / k) * k;
            const xPunto = pared - 19 * k;
            const inicio = c.dibujada ? pared : xPunto + RADIO_PUNTO;
            return (
              <g key={c.indice} fill="none" stroke="var(--color-borde-control)" strokeWidth={1}>
                <path className="mueve" {...conD(`M ${inicio} ${y} L ${codo} ${y} L ${codo + 14 * k} ${yFila} L ${finGuia} ${yFila}`)} />
                {!c.dibujada && (
                  <circle
                    className="mueve"
                    r={RADIO_PUNTO - 0.5}
                    fill="var(--color-superficie)"
                    style={{ transform: `translate(${xPunto}px, ${y}px)` }}
                  />
                )}
              </g>
            );
          })}
        </svg>

        {/* Orden del DOM = orden de servido, que es lo que lee un lector de pantalla. */}
        <ol ref={lista} aria-label="Insumos en orden de servido">
          {capas.map((c) => (
            <li
              key={c.indice}
              className="mueve absolute top-0"
              style={{ left: xInsumos, width: anchoFilas, transform: `translateY(${posiciones[c.indice]}px)` }}
            >
              {c.opciones.map(({ ingrediente, medida }, i) => (
                <div key={i}>
                  {i > 0 && <p className="py-1 text-secundario text-acero">o</p>}
                  <Cantidad medida={medida} />
                  <p className="text-etiqueta">{unidadesDuras(ingrediente.nombre)}</p>
                  {ingrediente.nota && (
                    <p className="text-secundario text-acero">{unidadesDuras(ingrediente.nota)}</p>
                  )}
                </div>
              ))}
            </li>
          ))}
        </ol>
      </div>
      {notas && (
        <p ref={nota} className={NOTA}>
          {unidadesDuras(notas)}
        </p>
      )}
    </>
  );
}
