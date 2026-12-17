"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import type { Categoria, Receta, Temperatura } from "@shared/tipos";
import { CATEGORIAS, colorCategoria, nombreCategoria, tinteCategoria } from "@/lib/categorias";
import { useFiltros, useRecetas, type Filtros } from "@/lib/estado";
import { filtrar, hayFiltros } from "@/lib/filtrar";
import { sirveFoto } from "@/lib/insumos";
import { NOMBRE_TEMPERATURA, temperaturaEnNombre } from "@/lib/parejas";
import { mostrar } from "@/lib/guardar";
import { quitarAviso, verAviso } from "@/lib/aviso";
import { clienteEquipo } from "@/lib/equipo";
import { vasosConocidos } from "@/lib/forma";
import { supabaseConfigurado } from "@/lib/recetas";
import { horaCorta, tamanosEnTexto } from "@/lib/texto";
import { FotoReceta } from "./FotoReceta";
import { FranjaConexion } from "./FranjaConexion";
import { Hoja } from "./Hoja";
import { IconoBuscar, IconoCerrar, IconoDesplegar, IconoMas } from "./Iconos";
import { usePuerta } from "./Puerta";
import { Toast } from "./Toast";
import { VasoMini } from "./Vaso";

/**
 * Figma, 28 de la v3 (70:1787); de la v2, 03, 08 y 09 para los estados; de la v4, 51, 63, 67, 70 y 73.
 * Desde 1240 es la v10; por debajo, las secciones pasan a una hoja (celular, horizontal baja) o a fichas
 * bajo el buscador (tablet vertical).
 */
export function Catalogo() {
  const { recetas } = useRecetas();
  const { filtros, cambiar, quitarFiltros } = useFiltros();
  const { abrir, puerta } = usePuerta();
  const [hoja, setHoja] = useState(false);
  const elegir = (categoria: Categoria | null) => cambiar({ categoria });
  const resultado = useMemo(
    () => (recetas ? filtrar(recetas, filtros) : []),
    [recetas, filtros],
  );

  return (
    <div className="zona-segura flex h-dvh">
      <Riel activa={filtros.categoria} alElegir={elegir} />

      <main className="flex min-w-0 flex-1 flex-col">
        <FranjaConexion />

        <div className="flex flex-wrap items-center gap-3 px-margen pt-4 cel:px-4 baja:flex-nowrap baja:px-6">
          {/* Celular y tablet vertical: la marca arriba, donde en la barra está el riel. */}
          <div className="hidden w-full items-center justify-between cel:flex vertical:flex vertical:pt-1">
            <p className="text-marca">Órbita</p>
            <span className="cel:hidden">
              <EstadoRecetas enLinea />
            </span>
            {supabaseConfigurado && <BotonAnadir className="vertical:hidden" alPulsar={() => abrir(null)} />}
          </div>
          <BotonSecciones activa={filtros.categoria} alPulsar={() => setHoja(true)} />
          <Buscador valor={filtros.busqueda} alCambiar={(busqueda) => cambiar({ busqueda })} />
          <div role="group" aria-label="Filtros rápidos" className="flex gap-3 cel:order-2">
            {(["caliente", "frio"] as Temperatura[]).map((t) => (
              <Filtro
                key={t}
                activo={filtros.temperatura === t}
                alPulsar={() => cambiar({ temperatura: filtros.temperatura === t ? null : t })}
              >
                {t === "caliente" ? "Caliente" : "Frío"}
              </Filtro>
            ))}
          </div>
          {supabaseConfigurado && <BotonAnadir className="cel:hidden" alPulsar={() => abrir(null)} />}
          <FichasSecciones activa={filtros.categoria} alElegir={elegir} />
        </div>

        <section
          aria-label="Recetas"
          aria-busy={!recetas}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-margen pt-4 pb-6 cel:px-4 baja:px-6"
        >
          {!recetas ? (
            <Esqueletos />
          ) : resultado.length === 0 ? (
            <SinResultados
              recetas={recetas}
              filtros={filtros}
              alQuitarFiltros={quitarFiltros}
              alBorrarBusqueda={() => cambiar({ busqueda: "" })}
            />
          ) : (
            <>
              <h1 className="sr-only">
                {filtros.categoria ? nombreCategoria(filtros.categoria) : "Todas las recetas"}
              </h1>
              <Secciones recetas={resultado} />
            </>
          )}
        </section>
      </main>
      {puerta}
      <AvisoOculta />
      {hoja && (
        <Hoja titulo="Secciones" lado={esBaja() ? "izquierda" : "abajo"} alCerrar={() => setHoja(false)}>
          <ListaSecciones
            activa={filtros.categoria}
            alElegir={(c) => {
              elegir(c);
              setHoja(false);
            }}
            fila="h-13"
            conColor
          />
          <div className="mt-auto px-4 pt-3 pb-4">
            <EstadoRecetas />
          </div>
        </Hoja>
      )}
    </div>
  );
}

/** La hoja de secciones sale de la izquierda en horizontal baja; en celular, desde abajo. */
const esBaja = () => window.matchMedia("(min-aspect-ratio: 1/1) and (min-width: 600px)").matches;

function BotonAnadir({ className, alPulsar }: { className: string; alPulsar: () => void }) {
  return (
    <button
      type="button"
      aria-label="Añadir receta"
      onClick={alPulsar}
      className={`flex size-tactil shrink-0 items-center justify-center rounded-m chica:size-12 ${CONTROL_OSCURO} ${className}`}
    >
      <IconoMas className="size-6" />
    </button>
  );
}

/** «Todas 56 ⌄» (celular y horizontal baja): abre la hoja de secciones. */
function BotonSecciones({ activa, alPulsar }: { activa: Categoria | null; alPulsar: () => void }) {
  const { recetas } = useRecetas();
  const n = recetas ? recetas.filter((r) => !activa || r.categoria === activa).length : null;
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={alPulsar}
      className={`hidden h-12 min-w-0 shrink-0 items-center gap-2 rounded-m pr-3 pl-4 text-etiqueta cel:order-1 cel:flex cel:flex-1 baja:flex baja:w-42 ${CONTROL_CLARO}`}
    >
      {activa && <span aria-hidden className="h-1 w-4 shrink-0 rounded-full" style={{ background: colorCategoria(activa) }} />}
      <span className="min-w-0 flex-1 truncate text-left font-normal">{activa ? nombreCategoria(activa) : "Todas"}</span>
      {n !== null && <span className="text-secundario text-acero">{n}</span>}
      <IconoDesplegar className="size-6 shrink-0" />
    </button>
  );
}

/** Tablet vertical: las secciones como fichas en filas, bajo el buscador. */
function FichasSecciones({ activa, alElegir }: { activa: Categoria | null; alElegir: (c: Categoria | null) => void }) {
  const { recetas } = useRecetas();
  if (!recetas) return null;
  const opciones = [{ id: null, nombre: "Todas" }, ...CATEGORIAS.filter((c) => recetas.some((r) => r.categoria === c.id))];
  return (
    <div role="group" aria-label="Secciones" className="hidden w-full flex-wrap gap-2 vertical:flex">
      {opciones.map((o) => {
        const elegida = activa === o.id;
        return (
          <button
            key={o.id ?? "todas"}
            type="button"
            aria-pressed={elegida}
            onClick={() => alElegir(o.id)}
            className={`flex h-12 items-center gap-2 rounded-m border px-3 text-etiqueta font-normal ${
              elegida ? "border-transparent bg-(--fondo)" : "border-borde-control active:bg-pulsado"
            }`}
            style={{ "--fondo": o.id ? tinteCategoria(o.id) : "var(--color-control)" } as CSSProperties}
          >
            {o.id && <span aria-hidden className="h-1 w-4 rounded-full" style={{ background: colorCategoria(o.id) }} />}
            {o.nombre}
            <span className="text-secundario text-acero">
              {recetas.filter((r) => !o.id || r.categoria === o.id).length}
              <span className="sr-only"> recetas</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Al eliminar una receta se vuelve aquí, y durante un rato se puede deshacer. */
function AvisoOculta() {
  const { todas, aplicar } = useRecetas();
  const [aviso, setAviso] = useState<{ texto: string; ocultada?: string } | null>(null);
  useEffect(() => {
    // sessionStorage no existe en el servidor: se lee al montar.
    const pendiente = verAviso(null);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (pendiente) setAviso(pendiente);
    quitarAviso();
  }, []);
  const cerrar = useCallback(() => setAviso(null), []);
  if (!aviso) return null;
  const receta = todas.find((r) => r.id === aviso.ocultada && !r.activa);
  return (
    <Toast
      key={aviso.texto}
      ms={10_000}
      alIrse={cerrar}
      className="right-margen bottom-6 max-w-[calc(100vw-64px)] py-1 pr-1 pl-5 cel:inset-x-4 cel:bottom-[calc(16px+env(safe-area-inset-bottom))] cel:max-w-none cel:justify-between cel:py-2 cel:pr-2 media:max-w-90"
    >
      {aviso.texto}
      {receta && (
        <button
          type="button"
          onClick={async () => {
            const r = await mostrar(await clienteEquipo(), receta, true);
            if (r.tipo === "guardada") {
              aplicar(r.receta);
              setAviso(null);
            } else setAviso({ texto: "No se ha podido deshacer. Vuelve a intentarlo con internet.", ocultada: receta.id });
          }}
          className="h-tactil shrink-0 rounded-[8px] px-4 underline underline-offset-4 active:bg-tostado-pulsado cel:h-12 cel:w-29 cel:border cel:border-superficie/40 cel:no-underline"
        >
          Deshacer
        </button>
      )}
    </Toast>
  );
}

/* ─────────────── Riel (33:172) ─────────────── */

function Riel({
  activa,
  alElegir,
}: {
  activa: Categoria | null;
  alElegir: (c: Categoria | null) => void;
}) {
  return (
    <nav aria-label="Categorías" className="hidden w-riel shrink-0 flex-col bg-superficie horizontal:flex barra:flex">
      <div className="px-7 pt-5">
        {/* −1 dp: la curva de la O se alinea a ojo con el texto de debajo. */}
        <p className="-ml-px text-marca">Órbita</p>
        <p className="text-secundario text-acero">Recetario de barra</p>
      </div>
      <ListaSecciones activa={activa} alElegir={alElegir} fila="h-tactil" clase="mt-6 overflow-y-auto" />
      <div className="mt-auto shrink-0 px-7 pt-2 pb-6">
        <EstadoRecetas />
      </div>
    </nav>
  );
}

/** Las secciones con recetas, con cuántas tiene cada una. En el riel y en la hoja del celular. */
function ListaSecciones({
  activa,
  alElegir,
  fila,
  clase = "",
  conColor = false,
}: {
  activa: Categoria | null;
  alElegir: (c: Categoria | null) => void;
  /** Alto de cada fila. */
  fila: string;
  clase?: string;
  /** En la hoja, con la raya de color de cada sección (pantalla 63). */
  conColor?: boolean;
}) {
  const { recetas } = useRecetas();
  // Solo las secciones con recetas. Mientras carga, las cinco filas del esqueleto.
  const secciones = recetas
    ? CATEGORIAS.filter((c) => recetas.some((r) => r.categoria === c.id))
    : CATEGORIAS.slice(0, 4);
  const opciones: { id: Categoria | null; nombre: string }[] = [{ id: null, nombre: "Todas" }, ...secciones];
  return (
      <ul aria-hidden={!recetas || undefined} className={`flex min-h-0 flex-col gap-2 px-3 ${clase}`}>
        {opciones.map((o) => {
          if (!recetas)
            return (
              <li key={o.id ?? "todas"} className="flex h-tactil items-center px-4">
                <span className="h-3.5 w-24 rounded-s bg-linea" />
              </li>
            );
          const seleccionada = activa === o.id;
          return (
            <li key={o.id ?? "todas"}>
              <button
                type="button"
                aria-pressed={seleccionada}
                onClick={() => alElegir(o.id)}
                className={`group relative flex ${fila} w-full items-center justify-between rounded-m px-4 text-left ${
                  seleccionada ? "bg-(--fondo)" : "active:bg-pulsado"
                }`}
                style={{ "--fondo": o.id ? tinteCategoria(o.id) : "var(--color-porcelana)" } as CSSProperties}
              >
                {seleccionada && (
                  <span
                    aria-hidden
                    className="absolute left-1 h-6 w-1 rounded-full"
                    style={{ background: o.id ? colorCategoria(o.id) : "var(--color-tostado)" }}
                  />
                )}
                <span className={`flex items-center gap-3 text-etiqueta ${seleccionada ? "" : "font-normal"}`}>
                  {conColor && (
                    <span
                      aria-hidden
                      className={`h-1 w-4 rounded-full ${o.id ? "" : "invisible"}`}
                      style={{ background: o.id ? colorCategoria(o.id) : undefined }}
                    />
                  )}
                  {o.nombre}
                </span>
                <span className="text-secundario text-acero group-active:text-tostado">
                  {recetas.filter((r) => !o.id || r.categoria === o.id).length}
                  <span className="sr-only"> recetas</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
  );
}

/** «Recetas al día · Guardadas a las 17:20». `enLinea`: solo la hora, arriba a la derecha (tablet vertical). */
function EstadoRecetas({ enLinea = false }: { enLinea?: boolean }) {
  const { recetas, sinConexion, guardadasEn } = useRecetas();
  if (enLinea)
    return guardadasEn ? (
      <span className="text-secundario text-acero">
        {sinConexion ? "Sin conexión · " : ""}Guardadas a las {horaCorta(guardadasEn)}
      </span>
    ) : null;
  return (
    <div role="status" className="text-secundario">
      {!recetas ? (
        <p className="font-medium">Cargando recetas</p>
      ) : (
        guardadasEn && (
          <>
            <p className="font-medium">{sinConexion ? "Sin conexión" : "Recetas al día"}</p>
            <p className="text-acero">Guardadas a las {horaCorta(guardadasEn)}</p>
          </>
        )
      )}
    </div>
  );
}

/* ─────────────── Búsqueda (33:192), filtros (33:55) y botones (33:41) ─────────────── */

const CONTROL_CLARO = "border border-borde-control bg-superficie active:bg-pulsado";
const CONTROL_OSCURO = "border border-tostado bg-tostado text-superficie active:border-tostado-pulsado active:bg-tostado-pulsado";

function Buscador({ valor, alCambiar }: { valor: string; alCambiar: (v: string) => void }) {
  return (
    <div className="relative min-w-[280px] flex-1 cel:min-w-0 cel:basis-full baja:min-w-0">
      <label htmlFor="buscar" className="sr-only">
        Buscar receta
      </label>
      <IconoBuscar className="pointer-events-none absolute top-4 left-[18px] size-6 text-acero chica:top-3" />
      <input
        id="buscar"
        type="search"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        placeholder="Buscar receta"
        value={valor}
        onChange={(e) => alCambiar(e.target.value)}
        className={`block h-tactil w-full rounded-m bg-superficie pr-tactil chica:h-12 text-cuerpo placeholder:text-acero placeholder:opacity-100 ${
          valor ? "border-2 border-tostado pl-[51px]" : "border border-borde-control pl-[52px]"
        }`}
      />
      {valor && (
        <button
          type="button"
          onClick={() => alCambiar("")}
          aria-label="Vaciar el buscador"
          className="absolute top-0 right-0 flex size-tactil items-center justify-center rounded-m active:bg-pulsado chica:size-12"
        >
          <IconoCerrar className="size-6" />
        </button>
      )}
    </div>
  );
}

function Filtro({
  activo,
  alPulsar,
  children,
}: {
  activo: boolean;
  alPulsar: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={alPulsar}
      className={`h-tactil rounded-m px-5 text-etiqueta whitespace-nowrap chica:h-12 cel:px-3 ${activo ? CONTROL_OSCURO : CONTROL_CLARO}`}
    >
      {children}
    </button>
  );
}

function Boton({
  primario,
  alPulsar,
  children,
}: {
  primario: boolean;
  alPulsar: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={alPulsar}
      className={`h-tactil rounded-m px-6 text-etiqueta ${primario ? CONTROL_OSCURO : CONTROL_CLARO}`}
    >
      {children}
    </button>
  );
}

/* ─────────────── Secciones (45:198), bebidas (34:38) y recetas sin dibujo (46:35) ─────────────── */

/** Columnas de 232 a 272 en la barra: 4 a 1280 y a 1440, 6 a 1920. Por debajo, las de cada disposición. */
const REJILLA =
  "grid grid-cols-2 gap-x-6 gap-y-5 cel:gap-x-3 vertical:grid-cols-3 horizontal:grid-cols-3 baja:grid-cols-4 baja:gap-x-3 barra:grid-cols-4 ancha:grid-cols-[repeat(auto-fill,minmax(232px,1fr))]";
/** El título se queda arriba mientras se desplaza su sección; `before` tapa el margen que queda sobre él. */
const TITULO_SECCION =
  "sticky top-0 z-10 h-10 bg-porcelana before:absolute before:inset-x-0 before:-top-4 before:h-4 before:bg-porcelana after:absolute after:inset-x-0 after:top-7 after:h-0.5 after:bg-(--categoria)";

/** Una sección por categoría, en el orden del menú. */
function Secciones({ recetas, nivel: Titulo = "h2" }: { recetas: Receta[]; nivel?: "h2" | "h3" }) {
  const conocidas = CATEGORIAS.map((c) => c.id);
  // Una categoría que la app aún no conozca va al final, no desaparece.
  const ids = [...conocidas, ...new Set(recetas.map((r) => r.categoria).filter((c) => !conocidas.includes(c)))];
  const grupos = ids
    .map((id) => ({ id, suyas: recetas.filter((r) => r.categoria === id) }))
    .filter((g) => g.suyas.length > 0);
  return (
    <div className="flex flex-col gap-10">
      {grupos.map(({ id, suyas }, i) => (
        <section key={id} aria-labelledby={`s-${id}`}>
          <Titulo
            id={`s-${id}`}
            className={`text-titulo ${TITULO_SECCION}`}
            style={{ "--categoria": colorCategoria(id) } as CSSProperties}
          >
            {nombreCategoria(id)}
          </Titulo>
          <ul className={REJILLA}>
            {suyas.map((r, j) => (
              <li key={r.id}>
                {r.temperatura === null ? <SinDibujo receta={r} /> : <Bebida receta={r} prioridad={i === 0 && j < 8} />}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** «Caliente, 12 y 16 oz». No repite lo que ya dice el nombre, ni «Frío» en coctelería. */
function detalle(receta: Receta): string {
  const vasos = vasosConocidos(receta);
  // Las que solo van en vasos para llevar (coctelería) dicen sus onzas; las demás, no.
  const onzas = vasos.length
    ? vasos.every((v) => v.servicio === "llevar")
      ? vasos.flatMap((v) => v.capacidad_oz ?? [])
      : []
    : receta.tamanos_disponibles;
  const dice = receta.temperatura && receta.categoria !== "cocteleria" && receta.categoria !== "frio" && !temperaturaEnNombre(receta);
  return [
    dice && receta.temperatura ? NOMBRE_TEMPERATURA[receta.temperatura] : "",
    onzas.length ? tamanosEnTexto(onzas) : "",
  ]
    .filter(Boolean)
    .join(", ");
}

function Bebida({ receta, prioridad }: { receta: Receta; prioridad: boolean }) {
  const linea = detalle(receta);
  const dibujo = (
    <span className="block h-full rounded-m bg-superficie">
      <VasoMini receta={receta} id={`mini-${receta.slug}`} className="size-full" />
    </span>
  );
  return (
    <Link href={`/receta/${receta.slug}`} className="group block outline-none">
      <span className="relative block aspect-square rounded-m outline-offset-2 outline-tostado group-focus-visible:outline-2">
        {sirveFoto(receta) ? (
          <FotoReceta receta={receta} prioridad={prioridad} className="h-full rounded-m" alternativa={dibujo} />
        ) : (
          dibujo
        )}
        <span aria-hidden className="absolute inset-0 rounded-m bg-tostado opacity-0 group-active:opacity-20" />
      </span>
      <span className="mt-2 block text-tarjeta text-pretty">{receta.nombre}</span>
      {linea && <span className="mt-0.5 block text-secundario text-acero">{linea}</span>}
    </Link>
  );
}

/** Comida y extras: nombre y número de ingredientes. */
function SinDibujo({ receta }: { receta: Receta }) {
  const n = receta.ingredientes.length;
  return (
    <Link
      href={`/receta/${receta.slug}`}
      className="flex min-h-24 flex-col justify-center rounded-m bg-superficie px-5 py-2 active:bg-pulsado"
    >
      <span className="text-tarjeta text-pretty">{receta.nombre}</span>
      <span className="mt-0.5 text-secundario text-acero">
        {n} {n === 1 ? "ingrediente" : "ingredientes"}
      </span>
    </Link>
  );
}

/* ─────────────── Estados ─────────────── */

function Esqueletos() {
  return (
    <div aria-hidden>
      <div className={TITULO_SECCION} style={{ "--categoria": "var(--color-linea)" } as CSSProperties}>
        <div className="absolute top-1.5 h-3 w-[72px] rounded-s bg-linea" />
      </div>
      <ul className={REJILLA}>
        {Array.from({ length: 12 }, (_, i) => (
          <li key={i}>
            <div className="aspect-square rounded-m bg-linea/60" />
            <div className="mt-3 h-4 w-[148px] rounded-s bg-linea" />
            <div className="mt-2.5 mb-1 h-3 w-[72px] rounded-s bg-linea" />
          </li>
        ))}
      </ul>
    </div>
  );
}

const EN_FRASE: Record<Categoria, string> = {
  espresso: "de espresso",
  filtrado: "de café filtrado",
  cold_brew: "de cold brew",
  frio: "frías",
  chai: "de chai",
  matcha_tes: "de matcha y tés",
  limonadas: "de limonadas",
  sin_cafe: "sin café",
  cocteleria: "de coctelería",
  extras: "de extras",
  comida: "de comida",
};

/** Los filtros activos dichos en una frase: «bebidas de espresso calientes». */
function describirFiltros(f: Filtros): string {
  const partes = [f.categoria === "extras" || f.categoria === "comida" ? "recetas" : "bebidas"];
  if (f.categoria) partes.push(EN_FRASE[f.categoria]);
  if (f.temperatura === "caliente") partes.push("calientes");
  if (f.temperatura === "frio" && f.categoria !== "frio") partes.push("frías");
  return partes.join(" ");
}

function SinResultados({
  recetas,
  filtros,
  alQuitarFiltros,
  alBorrarBusqueda,
}: {
  recetas: Receta[];
  filtros: Filtros;
  alQuitarFiltros: () => void;
  alBorrarBusqueda: () => void;
}) {
  const texto = filtros.busqueda.trim();
  const conFiltros = hayFiltros(filtros);
  // Con filtros puestos, la búsqueda sobra: se ofrecen las bebidas que los cumplen.
  const sugeridas = texto && conFiltros ? filtrar(recetas, { ...filtros, busqueda: "" }) : [];
  const descripcion = describirFiltros(filtros);

  return (
    <>
      <div role="status" className="pt-5">
        <h1 className="text-nombre text-balance">
          {texto ? `No hay recetas con «${texto}»` : "No hay recetas con estos filtros"}
        </h1>
        <p className="mt-2 text-cuerpo">
          {sugeridas.length
            ? `Prueba con otro nombre o elige una de las ${descripcion}.`
            : !texto
              ? "Quita los filtros para ver más recetas."
              : conFiltros
                ? "Prueba con otro nombre o quita los filtros."
                : "Prueba con otro nombre o con un ingrediente, como «vainilla»."}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          {texto && (
            <Boton primario alPulsar={alBorrarBusqueda}>
              Borrar búsqueda
            </Boton>
          )}
          {conFiltros && (
            <Boton primario={!texto} alPulsar={alQuitarFiltros}>
              Quitar filtros
            </Boton>
          )}
        </div>
      </div>
      {sugeridas.length > 0 && (
        <>
          <h2 className="mt-10 mb-4 text-titulo first-letter:uppercase">{descripcion}</h2>
          <Secciones recetas={sugeridas} nivel="h3" />
        </>
      )}
    </>
  );
}
