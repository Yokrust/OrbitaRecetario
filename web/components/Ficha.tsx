"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { parametrosPara, type ParametrosTecnicos, type Receta, type Servicio, type Tamano } from "@shared/tipos";
import { vasoPorId, type Vaso, type VasoId } from "@shared/vasos";
import { quitarAviso, verAviso } from "@/lib/aviso";
import { hieloPara, tamanoInicial, type Servido } from "@/lib/capas";
import { colorCategoria, nombreCategoria } from "@/lib/categorias";
import { useRecetas } from "@/lib/estado";
import { vasosConocidos, vasosPorCompletar } from "@/lib/forma";
import { delVaso } from "@/lib/formulario";
import { separarContenido, sirveFoto, soloInsumos, type Contenido } from "@/lib/insumos";
import { NOMBRE_TEMPERATURA, parejaDe, temperaturaEnNombre } from "@/lib/parejas";
import { supabaseConfigurado } from "@/lib/recetas";
import {
  capitalizar,
  formatearMinutos,
  formatearNumero,
  formatearSegundos,
  listaHumana,
  unidadesDuras,
} from "@/lib/texto";
import { CantidadesConVaso, ListaIngredientes, tituloCantidades } from "./Cantidades";
import { PRIMARIO } from "./Dialogo";
import { BotonEliminar } from "./Eliminar";
import { FotoReceta } from "./FotoReceta";
import { FranjaConexion } from "./FranjaConexion";
import { IconoCheck, IconoEditar, IconoVolver } from "./Iconos";
import { MantenerPantalla } from "./MantenerPantalla";
import { Montaje } from "./Montaje";
import { usePuerta } from "./Puerta";
import { Toast } from "./Toast";
import { HuecoVaso } from "./VasoReal";

/** Columnas de la ficha: 224 + 448 + resto (464 a 1280), con 40 de separación. */
const COLUMNAS = "barra:grid-cols-[224px_448px_minmax(0,1fr)] barra:gap-x-10";
/** Cada columna se desplaza sola si su contenido no llega a caber. */
const COLUMNA = "barra:min-h-0 barra:overflow-y-auto barra:pb-6";

/**
 * Dos fichas. La de solo insumos (pantallas 46 a 48 de la v3 y 16 a 27 de la v2) es la del menú real. La
 * completa, con parámetros y pasos (04 a 07, 11 y 12), es para recetas que los tengan.
 */
export function Ficha({ slug }: { slug: string }) {
  const { recetas } = useRecetas();
  const receta = recetas?.find((r) => r.slug === slug);

  return (
    // Por encima de 1600, el contenido se centra: las cantidades no se alejan del vaso (v4).
    <div className="zona-segura flex min-h-dvh flex-col bg-superficie baja:h-dvh barra:h-dvh min-[1600px]:mx-auto min-[1600px]:max-w-[1600px]">
      <MantenerPantalla />
      <FranjaConexion />
      {!recetas ? (
        <EsqueletoFicha />
      ) : receta ? (
        // key: al cambiar de receta, el tamaño vuelve al de la receta nueva.
        <ContenidoFicha key={receta.id} receta={receta} pareja={parejaDe(receta, recetas)} />
      ) : (
        <NoEncontrada />
      )}
    </div>
  );
}

/** Botón neutro con chevron (33:41). */
function BotonVolver() {
  const router = useRouter();
  return (
    <Link
      href="/"
      onClick={(e) => {
        e.preventDefault();
        // Volver con el historial conserva el scroll y los filtros del catálogo.
        if (window.history.length > 1) router.back();
        else router.push("/");
      }}
      // En celular y en horizontal baja, solo la flecha (pantallas 52 y 68).
      aria-label="Volver"
      className="flex h-tactil w-fit shrink-0 items-center gap-1.5 rounded-m bg-control pr-[21px] pl-3 text-etiqueta active:bg-pulsado chica:h-12 cel:w-12 cel:justify-center cel:p-0 baja:w-12 baja:justify-center baja:p-0"
    >
      <IconoVolver className="size-6" />
      <span className="cel:hidden baja:hidden">Volver</span>
    </Link>
  );
}

/**
 * Los datos solo recogen los alérgenos evidentes por el nombre del insumo: una lista vacía
 * es «sin revisar», y una con algo puede estar incompleta. Nunca se dice «Sin alérgenos».
 */
function textoAlergenos(receta: Receta): string {
  return receta.alergenos.length
    ? `Contiene ${listaHumana(receta.alergenos)}. Lista sin revisar`
    : "Alérgenos sin revisar";
}

function ContenidoFicha({ receta, pareja }: { receta: Receta; pareja: Receta | null }) {
  // Si se acaba de guardar, se sigue viendo el vaso en el que se estaba.
  const [aviso, setAviso] = useState(() => verAviso(receta.slug));
  useEffect(quitarAviso, []);
  // Los de para llevar que aún no tienen cantidades también salen, diciendo que faltan.
  const porCompletar = useMemo(() => (soloInsumos(receta) ? vasosPorCompletar(receta) : []), [receta]);
  const vasos = useMemo(() => [...vasosConocidos(receta), ...porCompletar], [receta, porCompletar]);
  const [vasoElegido, setVaso] = useState<VasoId | null>(() => aviso?.vaso ?? null);
  // Otra tablet puede quitar el vaso que se está viendo.
  const vaso = vasos.find((v) => v.id === vasoElegido) ?? vasos[0] ?? null;
  const [tamano, setTamano] = useState<Tamano | null>(() => tamanoInicial(receta));
  const servido = useMemo<Servido>(
    () => (vaso ? { vaso: vaso.id, tamano: null, falta: porCompletar.includes(vaso) } : { vaso: null, tamano }),
    [vaso, tamano, porCompletar],
  );
  const cerrarAviso = useCallback(() => setAviso(null), []);
  // Solo se anima lo que cambia por tocar el selector, no la primera colocación.
  const [animado, setAnimado] = useState(false);
  // Los cócteles son todos fríos, y a veces ya lo dice el nombre o la categoría «Frío».
  const diceTemperatura =
    receta.temperatura !== null &&
    !pareja &&
    receta.categoria !== "cocteleria" &&
    receta.categoria !== "frio" &&
    !temperaturaEnNombre(receta);
  const Cuerpo = soloInsumos(receta) ? CuerpoSoloInsumos : CuerpoCompleto;

  return (
    <>
      {/* Con la franja (40 dp) el encabezado cede 8: el contenido baja 32. */}
      <header className="flex flex-wrap items-start gap-x-10 gap-y-4 px-margen pt-5 pb-9 barra:h-[124px] barra:flex-nowrap barra:pb-0 [[data-franja]+&]:pt-3 barra:[[data-franja]+&]:h-[116px] cel:grid cel:grid-cols-[48px_minmax(0,1fr)] cel:gap-y-5 cel:px-4 cel:pt-4 cel:pb-5 vertical:gap-x-6 vertical:pb-7 horizontal:gap-x-6 baja:flex-nowrap baja:gap-x-4 baja:px-6 baja:pt-3 baja:pb-3">
        <div className="pt-2 barra:w-56 cel:pt-0 baja:pt-0">
          <BotonVolver />
        </div>
        <div className="min-w-[min(100%,360px)] flex-1 cel:col-span-2 cel:row-start-2 cel:min-w-0 vertical:min-w-0 baja:min-w-0">
          <h1 className="text-nombre text-balance cel:text-nombre-compacto baja:text-nombre-compacto">{receta.nombre}</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-6 text-secundario text-acero">
            <span className="flex items-center gap-2 font-medium text-tostado">
              <span
                aria-hidden
                className="h-1 w-4 rounded-full"
                style={{ background: colorCategoria(receta.categoria) }}
              />
              {nombreCategoria(receta.categoria)}
            </span>
            {diceTemperatura && receta.temperatura && <span>{NOMBRE_TEMPERATURA[receta.temperatura]}</span>}
            <span>{textoAlergenos(receta)}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-3 pt-1 barra:flex-nowrap cel:col-start-2 cel:row-start-1 cel:justify-self-end cel:pt-0 baja:shrink-0 baja:pt-0">
          {pareja && <SelectorTemperatura receta={receta} pareja={pareja} />}
          {!vaso && receta.tamanos_disponibles.length > 0 && (
            <SelectorTamano
              receta={receta}
              tamano={tamano}
              alCambiar={(t) => {
                setAnimado(true);
                setTamano(t);
              }}
            />
          )}
        </div>
      </header>
      <Cuerpo
        receta={receta}
        servido={servido}
        animado={animado}
        vasos={vasos}
        porCompletar={porCompletar}
        alElegirVaso={(id) => {
          setAnimado(true);
          setVaso(id);
        }}
      />
      {aviso && (
        <Toast
          ms={4000}
          alIrse={cerrarAviso}
          className="right-margen bottom-6 w-60 items-start py-4 pr-2 pl-5 cel:inset-x-4 cel:bottom-[calc(16px+env(safe-area-inset-bottom))] cel:w-auto media:w-90"
        >
          <IconoCheck className="size-6 shrink-0" />
          {aviso.texto}
        </Toast>
      )}
    </>
  );
}

interface PropsCuerpo {
  receta: Receta;
  servido: Servido;
  animado: boolean;
  /** En los que se sirve y esta versión conoce. Vacío si la receta no lo dice. */
  vasos: Vaso[];
  /** De ellos, los que aún no tienen cantidades. */
  porCompletar: Vaso[];
  alElegirVaso: (id: VasoId) => void;
}

/** Cada columna conserva su sitio aunque otra esté vacía: las cantidades se buscan siempre ahí. */
const REJILLA =
  "grid flex-1 grid-cols-1 content-start gap-y-10 px-margen pb-6 barra:min-h-0 barra:content-stretch barra:pb-0 cel:gap-y-6 cel:px-4 vertical:grid-cols-[auto_minmax(0,1fr)] vertical:gap-x-8 vertical:gap-y-8 horizontal:grid-cols-[240px_minmax(0,688px)] horizontal:gap-x-6 baja:min-h-0 baja:grid-cols-[248px_minmax(0,1fr)] baja:content-stretch baja:gap-x-6 baja:px-6 baja:pb-0";

function CuerpoSoloInsumos({ receta, servido, animado, vasos, porCompletar, alElegirVaso }: PropsCuerpo) {
  const contenido = useMemo(() => separarContenido(receta, servido), [receta, servido]);
  const conVaso = receta.temperatura !== null;

  return (
    <div className={`${REJILLA} barra:grid-cols-[240px_688px_minmax(0,1fr)] barra:gap-x-6`}>
      <Lateral
        receta={receta}
        servido={servido}
        garnish={contenido.garnish}
        conFaltan={conVaso}
        vasos={vasos}
        porCompletar={porCompletar}
        alElegirVaso={alElegirVaso}
      />

      <section
        aria-labelledby="t-montaje"
        // Con margen a los lados: un nombre largo o el plato de una taza entran en el hueco entre columnas.
        className={`barra:col-start-2 ${conVaso ? "barra:-mx-5 barra:px-5" : "barra:col-span-2"} ${COLUMNA} cel:order-2 vertical:order-2 vertical:col-span-2 horizontal:col-start-2 baja:col-start-2 baja:min-h-0 baja:overflow-y-auto baja:pb-4`}
      >
        <h2 id="t-montaje" className="text-titulo">
          {tituloCantidades(receta, servido)}
        </h2>
        {/* Por debajo de 1240 (salvo en horizontal baja), «Faltan» va antes del vaso: después quedaría fuera. */}
        {conVaso && servido.falta && servido.vaso && (
          <div className="mt-3 mb-2 hidden cel:block vertical:block horizontal:block">
            <FaltanCantidades key={servido.vaso} receta={receta} vaso={servido.vaso} />
          </div>
        )}
        {conVaso ? (
          <CantidadesConVaso receta={receta} servido={servido} grupos={contenido.grupos} animado={animado} />
        ) : (
          <>
            <ListaIngredientes grupos={contenido.grupos} />
            <Preparacion className="mt-8" receta={receta} contenido={contenido} />
          </>
        )}
      </section>

      {conVaso && (
        <div
          className={`flex flex-col gap-7 empty:hidden barra:col-start-3 ${COLUMNA} cel:contents vertical:contents horizontal:col-start-2 baja:col-start-2`}
        >
          {servido.falta && servido.vaso && (
            <div className="chica:hidden">
              <FaltanCantidades key={servido.vaso} receta={receta} vaso={servido.vaso} />
            </div>
          )}
          <Preparacion className="empty:hidden cel:order-6 vertical:order-6 vertical:col-span-2" receta={receta} contenido={contenido} />
        </div>
      )}
    </div>
  );
}

/** En un vaso para llevar sin cantidades: lo dice, y lleva a ponerlas. */
function FaltanCantidades({ receta, vaso }: { receta: Receta; vaso: VasoId }) {
  const { abrir, puerta } = usePuerta(vaso);
  return (
    <section className="rounded-m bg-control p-5 cel:p-4 vertical:grid vertical:grid-cols-[minmax(0,1fr)_auto] vertical:items-center vertical:gap-x-6 vertical:py-4">
      <h2 className="text-titulo text-balance">
        Faltan las cantidades {unidadesDuras(delVaso(vaso))}
      </h2>
      <p className="mt-2 text-cuerpo text-pretty text-acero vertical:col-start-1 vertical:mt-1">
        No uses las de tomar aquí: para llevar son otras.
      </p>
      {supabaseConfigurado && (
        <button
          type="button"
          onClick={() => abrir(receta)}
          className={`mt-4 h-tactil w-full chica:h-12 vertical:col-start-2 vertical:row-span-2 vertical:row-start-1 vertical:mt-0 vertical:w-auto vertical:px-6 ${PRIMARIO}`}
        >
          Poner cantidades
        </button>
      )}
      {puerta}
    </section>
  );
}

/** Lo que se consulta, la indicación suelta y las notas. Lo que no hay no deja título. */
function Preparacion({
  receta,
  contenido: { preguntas, preparacion },
  className,
}: {
  receta: Receta;
  contenido: Contenido;
  className: string;
}) {
  const bloque = (titulo: string, textos: string[]) =>
    textos.length > 0 && (
      <section>
        <h2 className="text-titulo">{titulo}</h2>
        {textos.length === 1 ? (
          <p className="mt-2 max-w-[60ch] text-cuerpo text-pretty">{unidadesDuras(textos[0])}</p>
        ) : (
          <ListaPasos pasos={textos} />
        )}
      </section>
    );
  return (
    <div className={`flex flex-col gap-7 ${className}`}>
      {preguntas.length > 0 && (
        <section className="rounded-m bg-control p-5 pb-[18px]">
          <h2 className="text-titulo">Pregunta al cliente</h2>
          {preguntas.map((t) => (
            <p key={t} className="mt-2.5 text-insumo text-pretty">
              {unidadesDuras(t)}
            </p>
          ))}
        </section>
      )}
      {bloque("Preparación", preparacion)}
      {bloque("Notas", receta.notas ? [receta.notas] : [])}
    </div>
  );
}

function CuerpoCompleto({ receta, servido, animado, vasos, porCompletar, alElegirVaso }: PropsCuerpo) {
  const { tamano } = servido;
  return (
    <div className={`${REJILLA} ${COLUMNAS}`}>
      <Lateral
        receta={receta}
        servido={servido}
        garnish={receta.garnish}
        vasos={vasos}
        porCompletar={porCompletar}
        alElegirVaso={alElegirVaso}
      />

      {/* Sin caja propia salvo en horizontal baja, donde Montaje y Pasos se desplazan juntos a la derecha. */}
      <div className="contents baja:col-start-2 baja:block baja:min-h-0 baja:overflow-y-auto baja:pb-4">
        <section
          aria-labelledby="t-montaje"
          className={`barra:col-start-2 ${COLUMNA} cel:order-2 vertical:order-2 vertical:col-span-2 horizontal:col-start-2`}
        >
          <Montaje receta={receta} servido={servido} animado={animado} />
        </section>

        <ColumnaPasos className="cel:order-6 vertical:order-6 vertical:col-span-2 horizontal:col-start-2 baja:mt-10">
          <Parametros receta={receta} tamano={tamano} />
          {receta.pasos.length > 0 && <Pasos pasos={receta.pasos} />}
        </ColumnaPasos>
      </div>
    </div>
  );
}

/* ─────────────── Columna izquierda: en qué se sirve, foto y Editar (v3: 71:953) ─────────────── */

function Lateral({
  receta,
  servido,
  garnish,
  vasos,
  porCompletar,
  alElegirVaso,
  conFaltan = false,
}: Omit<PropsCuerpo, "animado"> & {
  garnish: string | null;
  /** Horizontal baja: «Faltan las cantidades» va aquí, bajo el vaso (solo la ficha de solo insumos, como en la barra). */
  conFaltan?: boolean;
}) {
  return (
    <aside className="flex flex-wrap items-start gap-x-10 gap-y-6 barra:min-h-0 barra:flex-col barra:flex-nowrap cel:contents vertical:contents horizontal:flex-col horizontal:flex-nowrap baja:min-h-0 baja:flex-col baja:flex-nowrap baja:overflow-y-auto baja:pb-4">
      <div
        className={`flex flex-wrap gap-x-10 gap-y-4 empty:hidden barra:w-60 barra:flex-1 barra:flex-col barra:flex-nowrap ${COLUMNA} cel:contents vertical:contents horizontal:w-60 horizontal:flex-col baja:w-62 baja:flex-col baja:flex-nowrap`}
      >
        <EnQueSeSirve
          receta={receta}
          servido={servido}
          vasos={vasos}
          porCompletar={porCompletar}
          alElegirVaso={alElegirVaso}
        />
        {conFaltan && servido.falta && servido.vaso && (
          <div className="hidden baja:block">
            <FaltanCantidades key={servido.vaso} receta={receta} vaso={servido.vaso} />
          </div>
        )}
        {sirveFoto(receta) && (
          <FotoReceta
            receta={receta}
            prioridad
            className="h-[280px] w-56 shrink-0 rounded-m cel:order-4 cel:aspect-[1.6] cel:h-auto cel:w-full vertical:order-4 vertical:w-70 baja:h-40 baja:w-full"
          />
        )}
        <div className="empty:hidden cel:order-5 vertical:order-5">
          <Servicio receta={receta} tamano={servido.tamano} garnish={garnish} conVaso={vasos.length === 0} />
        </div>
      </div>
      {supabaseConfigurado && (
        <div className="flex shrink-0 gap-3 barra:mt-auto barra:mb-margen cel:order-7 cel:grid cel:grid-cols-2 vertical:order-7 vertical:col-span-2 horizontal:mt-auto horizontal:mb-margen">
          <BotonEditar receta={receta} />
          <BotonEliminar receta={receta} />
        </div>
      )}
    </aside>
  );
}

const SERVICIOS: [Servicio, string][] = [
  ["aqui", "Tomar aquí"],
  ["llevar", "Para llevar"],
];

/** «Tomar aquí / Para llevar» solo si hay vasos de los dos; con varios de un servicio, se elige. */
function EnQueSeSirve({ receta, servido, vasos, porCompletar, alElegirVaso }: Omit<PropsCuerpo, "animado">) {
  const actual = vasos.find((v) => v.id === servido.vaso);
  if (!actual) return null;
  const de = (s: Servicio) => vasos.filter((v) => v.servicio === s);
  const suyos = de(actual.servicio);
  return (
    <>
      {de("aqui").length > 0 && de("llevar").length > 0 && (
        <div
          role="group"
          aria-label="Servicio"
          className="flex h-tamano w-60 shrink-0 rounded-m bg-porcelana p-1 chica:h-12 cel:order-1 cel:w-full vertical:order-1 baja:w-full"
        >
          {SERVICIOS.map(([servicio, nombre]) => {
            const elegido = servicio === actual.servicio;
            return (
              <button
                key={servicio}
                type="button"
                aria-pressed={elegido}
                onClick={() => !elegido && alElegirVaso(de(servicio)[0].id)}
                className={`flex-1 rounded-[8px] text-etiqueta whitespace-nowrap ${
                  elegido ? "bg-tostado text-superficie" : "active:bg-pulsado"
                }`}
              >
                {nombre}
              </button>
            );
          })}
        </div>
      )}
      {suyos.length > 1 ? (
        <div role="group" aria-label="Vaso" className="shrink-0 cel:order-3 vertical:order-1 vertical:self-center">
          <p className="text-secundario text-acero">Vaso</p>
          <div className="mt-1.5 flex gap-2">
            {suyos.map((v) => (
              <HuecoVaso
                key={v.id}
                id={v.id}
                grupos={separarContenido(receta, { vaso: v.id, tamano: null, falta: porCompletar.includes(v) }).grupos}
                elegido={v.id === actual.id}
                incluido={v.id === actual.id}
                accesible={v.nombre}
                alPulsar={() => v.id !== actual.id && alElegirVaso(v.id)}
              />
            ))}
          </div>
        </div>
      ) : (
        <dl className="shrink-0 cel:order-3 vertical:order-1 vertical:self-center">
          <Dato etiqueta="Vaso">{unidadesDuras(vasoPorId(actual.id)!.nombre)}</Dato>
        </dl>
      )}
    </>
  );
}

/** Abajo a la izquierda, lejos de las cantidades. */
function BotonEditar({ receta }: { receta: Receta }) {
  const { abrir, puerta } = usePuerta();
  return (
    <>
      <button
        type="button"
        onClick={() => abrir(receta)}
        className="flex h-tactil w-[118px] shrink-0 items-center gap-2 rounded-m border border-borde-control pl-[15px] text-etiqueta active:bg-pulsado cel:h-12 cel:w-full cel:justify-center cel:pl-0"
      >
        <IconoEditar className="size-6" />
        Editar
      </button>
      {puerta}
    </>
  );
}

/* ─────────────── Caliente / Frío (45:262) ─────────────── */

/** Son dos recetas distintas: cada posición es un enlace, y Volver sigue llevando al catálogo. */
function SelectorTemperatura({ receta, pareja }: { receta: Receta; pareja: Receta }) {
  const caliente = receta.temperatura === "caliente" ? receta : pareja;
  const frio = caliente === receta ? pareja : receta;
  return (
    <nav aria-label="Temperatura" className="flex h-tamano rounded-m bg-porcelana p-1 chica:h-12">
      {[caliente, frio].map((r) => {
        const actual = r === receta;
        return (
          <Link
            key={r.id}
            href={`/receta/${r.slug}`}
            replace
            aria-current={actual ? "page" : undefined}
            className={`flex w-27 items-center justify-center rounded-[8px] text-etiqueta cel:w-22.5 ${
              actual ? "bg-tostado text-superficie" : "active:bg-pulsado"
            }`}
          >
            {r.temperatura && NOMBRE_TEMPERATURA[r.temperatura]}
          </Link>
        );
      })}
    </nav>
  );
}

/* ─────────────── Selector de tamaño (33:90 y 33:67) ─────────────── */

function SelectorTamano({
  receta,
  tamano,
  alCambiar,
}: {
  receta: Receta;
  tamano: Tamano | null;
  alCambiar: (t: Tamano) => void;
}) {
  return (
    <div role="group" aria-label="Tamaño" className="flex gap-2">
      {[...receta.tamanos_disponibles]
        .sort((a, b) => a - b)
        .map((t) => {
          const elegido = t === tamano;
          return (
            <button
              key={t}
              type="button"
              aria-pressed={elegido}
              onClick={() => !elegido && alCambiar(t)}
              className={`h-tamano w-24 rounded-m text-etiqueta ${
                elegido ? "bg-tostado text-superficie" : "border border-borde-control bg-superficie active:bg-pulsado"
              }`}
            >
              {t}&nbsp;oz
            </button>
          );
        })}
    </div>
  );
}

/* ─────────────── Columna «resultado»: datos de servicio (34:75) ─────────────── */

function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-secundario text-acero">{etiqueta}</dt>
      <dd className="text-cuerpo">{children}</dd>
    </div>
  );
}

/** Un dato vacío significa que el menú no lo dice, no que la bebida no lo lleve: no se muestra. */
function Servicio({
  receta,
  tamano,
  garnish,
  conVaso,
}: {
  receta: Receta;
  tamano: Tamano | null;
  garnish: string | null;
  /** Las palabras del menú, si la receta no tiene un vaso del catálogo. */
  conVaso: boolean;
}) {
  const hielo = hieloPara(receta, tamano);
  const vaso = conVaso && receta.vaso;
  if (!vaso && hielo === null && !garnish) return null;
  return (
    <dl className="flex flex-col gap-3">
      {vaso && <Dato etiqueta="Vaso">{unidadesDuras(receta.vaso)}</Dato>}
      {hielo !== null && <Dato etiqueta="Hielo">{`${formatearNumero(hielo)}\u00a0g`}</Dato>}
      {garnish && <Dato etiqueta="Garnish">{garnish}</Dato>}
    </dl>
  );
}

/* ─────────────── Parámetros (34:70) ─────────────── */

interface Fila {
  etiqueta: string;
  valor: string;
  unidad?: string;
}

/** Primero lo que se pesa; después, cómo se extrae. */
function filasParametros(p: ParametrosTecnicos, filtrado: boolean): Fila[][] {
  const numero = (etiqueta: string, n: number | undefined, unidad: string): Fila | null =>
    n == null ? null : { etiqueta, valor: formatearNumero(n), unidad };

  const peso = [
    // Dosis = café molido; Rendimiento = líquido extraído.
    numero("Dosis", p.dosis_g, "g"),
    numero("Agua vertida", p.agua_g, "g"),
    numero("Rendimiento", p.rendimiento_g, "g"),
    p.ratio ? { etiqueta: "Ratio", valor: p.ratio } : null,
  ];
  const extraccion = [
    numero("Agua", p.temperatura_agua_c, "°C"),
    p.tiempo_extraccion_s == null
      ? null
      : { etiqueta: filtrado ? "Tiempo total" : "Extracción", ...formatearSegundos(p.tiempo_extraccion_s) },
    p.tiempo_infusion_min == null ? null : { etiqueta: "Infusión", ...formatearMinutos(p.tiempo_infusion_min) },
    p.molienda ? { etiqueta: "Molienda", valor: capitalizar(p.molienda) } : null,
    numero("Texturizado", p.temperatura_texturizado_c, "°C"),
  ];
  return [peso, extraccion]
    .map((filas) => filas.filter((f): f is Fila => f !== null))
    .filter((filas) => filas.length > 0);
}

function Parametros({ receta, tamano }: { receta: Receta; tamano: Tamano | null }) {
  const filas = filasParametros(parametrosPara(receta, tamano), receta.categoria === "filtrado");
  if (!filas.length) return null;

  return (
    <div className="border-b border-linea pb-4">
      <h2 className="text-titulo">Parámetros</h2>
      <div className="mt-3 flex flex-col gap-3">
        {filas.map((fila) => (
          <dl key={fila[0].etiqueta} className="grid grid-cols-4 gap-y-3">
            {fila.map((f) => {
              // «1:2» se lee como número; «1:8 (concentrado)» o «Media-fina», como texto.
              const comoNumero = Boolean(f.unidad) || /^[\d:.,]+$/.test(f.valor);
              return (
                <div key={f.etiqueta} className={!comoNumero && f.valor.length > 12 ? "col-span-2" : ""}>
                  <dt className="text-secundario text-acero">{f.etiqueta}</dt>
                  {/* El cero invisible da a todos los valores, también los de texto, la misma línea base. */}
                  <dd className="text-parametro whitespace-nowrap before:invisible before:inline-block before:w-0 before:content-['0']">
                    <span className={comoNumero ? "" : "text-etiqueta leading-none tracking-normal"}>{f.valor}</span>
                    {f.unidad && (
                      <span className="text-unidad leading-none text-acero">
                        {"\u00a0"}
                        {f.unidad}
                      </span>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        ))}
      </div>
    </div>
  );
}

/* ─────────────── Pasos (34:71) ─────────────── */

/**
 * Tercera columna. Si los pasos no caben enteros, un aviso fijo al pie dice cuántos
 * faltan: sin él, un corte entre dos líneas parece el final de la receta.
 */
function ColumnaPasos({ children, className = "" }: { children: ReactNode; className?: string }) {
  const caja = useRef<HTMLDivElement>(null);
  const aviso = useRef<HTMLParagraphElement>(null);
  const [ocultos, setOcultos] = useState(0);

  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    const medir = () => {
      const fondo = el.getBoundingClientRect().bottom;
      const bordes = [...el.querySelectorAll("[data-paso]")].map((p) => p.getBoundingClientRect().bottom);
      const bajo = (limite: number) => bordes.filter((b) => b > limite + 1).length;
      // El aviso tapa su propia altura: los pasos que quedan detrás también cuentan.
      setOcultos(bajo(fondo) === 0 ? 0 : bajo(fondo - (aviso.current?.offsetHeight ?? 0)));
    };
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    for (const hijo of el.children) observador.observe(hijo);
    el.addEventListener("scroll", medir, { passive: true });
    return () => {
      observador.disconnect();
      el.removeEventListener("scroll", medir);
    };
  }, []);

  return (
    <section className={`relative barra:col-start-3 barra:min-h-0 ${className}`}>
      <div ref={caja} className="barra:h-full barra:overflow-y-auto barra:pb-6">
        {children}
      </div>
      <p
        ref={aviso}
        aria-hidden
        className={`pointer-events-none absolute inset-x-0 bottom-0 border-t border-linea bg-superficie py-3 text-secundario font-medium ${
          ocultos ? "" : "invisible"
        }`}
      >
        {ocultos === 1 ? "Queda 1 paso más abajo" : `Quedan ${ocultos} pasos más abajo`}
      </p>
    </section>
  );
}

function Pasos({ pasos }: { pasos: string[] }) {
  return (
    <div className="not-first:pt-5">
      <h2 className="text-titulo">Pasos</h2>
      <ListaPasos pasos={pasos} />
    </div>
  );
}

function ListaPasos({ pasos }: { pasos: string[] }) {
  return (
    <ol className="mt-2 flex flex-col gap-2">
      {pasos.map((paso, i) => (
        <li key={i} data-paso className="flex text-cuerpo">
          <span className="w-7 shrink-0 text-acero">{i + 1}</span>
          <span className="text-pretty">{unidadesDuras(paso)}</span>
        </li>
      ))}
    </ol>
  );
}

/* ─────────────── Estados ─────────────── */

function EsqueletoFicha() {
  const barra = "rounded-s bg-linea";
  return (
    <div aria-busy className="flex flex-1 flex-col px-margen">
      <span className="sr-only">Cargando receta</span>
      <div className="flex gap-10 pt-5 barra:h-[124px]">
        <div className="mt-2 h-tactil w-[118px] rounded-m bg-control" />
        <div className={`mt-2 h-6 w-72 barra:ml-[106px] ${barra}`} />
      </div>
      <div className={`mt-9 grid gap-y-10 barra:mt-0 ${COLUMNAS}`}>
        <div className="h-[280px] w-56 rounded-m bg-linea/60" />
        <div className="flex flex-col gap-4 pt-1.5">
          <div className={`h-4 w-24 ${barra}`} />
          <div className={`h-3 w-56 ${barra}`} />
        </div>
        <div className="flex flex-col gap-4 pt-1.5">
          <div className={`h-4 w-24 ${barra}`} />
          <div className={`h-3 w-80 ${barra}`} />
          <div className={`h-3 w-72 ${barra}`} />
        </div>
      </div>
    </div>
  );
}

function NoEncontrada() {
  return (
    <div className="flex flex-1 flex-col items-start px-margen pt-7">
      <BotonVolver />
      <h1 className="mt-10 text-nombre text-balance">Esta receta ya no está en el recetario</h1>
      <p className="mt-2 text-cuerpo">Puede que la hayan eliminado. Vuelve al catálogo para buscar otra.</p>
    </div>
  );
}
