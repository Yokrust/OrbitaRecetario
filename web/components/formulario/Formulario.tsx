"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Categoria, Receta } from "@shared/tipos";
import { VASOS, vasoPorId, type VasoId } from "@shared/vasos";
import { borrarBorrador, claveBorrador, guardarBorrador } from "@/lib/borrador";
import { CATEGORIAS, colorCategoria, nombreCategoria } from "@/lib/categorias";
import { useDisposicion, useVentana } from "@/lib/disposicion";
import { clienteEquipo } from "@/lib/equipo";
import { useRecetas } from "@/lib/estado";
import { dibujoDe } from "@/lib/forma";
import {
  SIN_VASO,
  abrirEnVaso,
  anadirInsumo,
  articulo,
  formularioDe,
  gruposEnVista,
  pasaDeLoQueCabe,
  pendiente,
  ponNombre,
  ponSeccion,
  pasoCantidad,
  ponCantidad,
  ponTemperatura,
  queFalta,
  quitarInsumo,
  quitarVaso,
  reponerInsumo,
  sinVaso,
  tieneContenido,
  tocarVaso,
  unidadDe,
  type Campo,
  type Formulario as Datos,
  type Plantilla,
} from "@/lib/formulario";
import { guardar, mostrar, type Resultado } from "@/lib/guardar";
import { TIEMPOS, menosMovimiento, type MotorVaso } from "@/lib/motor";
import { NOMBRE_TEMPERATURA } from "@/lib/parejas";
import { horaCorta, unidadesDuras } from "@/lib/texto";
import { Botones, Dialogo, PRIMARIO, SECUNDARIO } from "../Dialogo";
import { Hoja } from "../Hoja";
import { IconoAviso, IconoCerrar, IconoDesplegar } from "../Iconos";
import { DialogoEliminar } from "../Eliminar";
import { MantenerPantalla } from "../MantenerPantalla";
import { DialogoCodigo } from "../Puerta";
import { Toast } from "../Toast";
import { HuecoVaso } from "../VasoReal";
import { Insumos, type Aviso } from "./Despensa";
import { Detalles } from "./Detalles";
import { FormularioCel, LadoAdaptable } from "./Adaptable";
import { FilasComida, VasoYFilas } from "./Vaso";

/*
 * Añadir y editar (Figma v3, pantallas 31 a 45). El formulario es la propia ficha: a la izquierda
 * el vaso con sus cantidades y a la derecha la despensa. Todo se puede tocar en cualquier orden.
 * Por debajo de 1240 (v4, pantallas 55 a 72): en tablet vertical la despensa va debajo; en
 * horizontal, a la derecha y más estrecha; en celular, el vaso ocupa la pantalla y la despensa y el
 * ajuste salen en hojas desde abajo.
 */
const ANCHO_VASO = 848;
const ANCHO_DESPENSA = 432;
/** Con menos alto, el vaso ya no se distingue: se reduce todo el lado a la vez. */
const ALTO_MINIMO = 640;

type Pregunta =
  | { tipo: "codigo"; despues: "guardar" | "ocultar" }
  | { tipo: "repetida"; receta: Receta }
  | { tipo: "cambio"; receta: Receta; despues: "guardar" | "ocultar" }
  | { tipo: "ocultar" };

/** Alto disponible y escala del lado izquierdo, que está dibujado a 848×800. */
function useMedidas() {
  const [m, setM] = useState({ ancho: 1280, alto: 800 });
  useEffect(() => {
    const medir = () => setM({ ancho: window.innerWidth, alto: window.innerHeight });
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, []);
  const apaisado = m.ancho >= 1000;
  const zoom = apaisado
    ? Math.min(1, (m.ancho - ANCHO_DESPENSA) / ANCHO_VASO, m.alto / ALTO_MINIMO)
    : Math.min(1, m.ancho / ANCHO_VASO);
  // En vertical (o una pantalla pequeña), el vaso arriba y la despensa debajo.
  const altoVaso = apaisado ? m.alto / zoom : 800;
  return { apaisado, zoom, altoVaso };
}

export function Formulario({
  inicial,
  alSalir,
  alGuardar,
  alEditarOtra,
  alVerOtra,
  alOcultar,
}: {
  inicial: Datos;
  alSalir: () => void;
  /** `vaso`: el que se estaba viendo, para seguir con él en la ficha. */
  alGuardar: (receta: Receta, vaso: VasoId | null) => void;
  alEditarOtra: (receta: Receta) => void;
  alVerOtra: (receta: Receta) => void;
  alOcultar: (receta: Receta) => void;
}) {
  const { recetas, todas, aplicar } = useRecetas();
  const [f, setF] = useState(inicial);
  const [seleccion, setSeleccion] = useState<string | null>(null);
  const [pestana, setPestana] = useState<"insumos" | "detalles">("insumos");
  const [escribiendo, setEscribiendo] = useState(false);
  const [intentado, setIntentado] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [pregunta, setPregunta] = useState<Pregunta | null>(null);
  const [quitado, setQuitado] = useState<{ antes: Datos; clave: string; nombre: string } | null>(null);
  const [guardada, setGuardada] = useState(false);
  // Lo que ya estaba al abrir se coloca sin más; se mueve a partir del primer toque.
  const [animar, setAnimar] = useState(false);
  const motor = useRef<MotorVaso | null>(null);
  const { apaisado, zoom, altoVaso } = useMedidas();
  const comida = sinVaso(f.categoria);
  const disposicion = useDisposicion();
  const ventana = useVentana();
  /** Celular: hoja de insumos abierta. */
  const [hojaInsumos, setHojaInsumos] = useState(false);
  /** Horizontal baja: el estante, plegado tras el nombre del vaso. */
  const [estanteAbierto, setEstanteAbierto] = useState(false);
  /** Ordenador: la cifra tecleada que abrió el teclado propio. */
  const [primeraCifra, setPrimeraCifra] = useState<string | null>(null);
  const desplazable = useRef<HTMLDivElement>(null);
  const panelCel = useRef<HTMLDivElement>(null);

  const cambiar = useCallback((con: (f: Datos) => Datos) => {
    setAnimar(true);
    setAviso(null);
    setF(con);
  }, []);

  const falta = intentado ? queFalta(f) : null;
  if (intentado && !falta) setIntentado(false);
  const marcado = (campo: Campo) => falta?.campos.includes(campo) ?? false;

  // Si la receta se puso al día antes de tocar nada, se edita la de ahora.
  const actual = f.receta && todas.find((r) => r.id === f.receta!.id);
  if (
    actual &&
    f.receta &&
    Date.parse(actual.actualizada_en) > Date.parse(f.receta.actualizada_en) &&
    !ocupado &&
    !guardada &&
    !tieneContenido(f)
  )
    setF(abrirEnVaso(formularioDe(actual), f.vista));

  /* Borrador: solo, mientras se escribe, y al irse o apagarse la pantalla. */
  const ultimo = useRef(f);
  const terminado = useRef(false);
  useEffect(() => {
    ultimo.current = f;
    const t = setTimeout(() => {
      // Puede haberse guardado la receta mientras esperaba.
      if (!terminado.current) guardarBorrador(f);
    }, 400);
    return () => clearTimeout(t);
  }, [f]);
  useEffect(() => {
    const ya = () => {
      if (!terminado.current) guardarBorrador(ultimo.current);
    };
    window.addEventListener("pagehide", ya);
    document.addEventListener("visibilitychange", ya);
    return () => {
      ya();
      window.removeEventListener("pagehide", ya);
      document.removeEventListener("visibilitychange", ya);
    };
  }, []);
  const terminar = () => {
    terminado.current = true;
    borrarBorrador(claveBorrador(f));
  };

  /* Gestos */
  const echar = (p: Plantilla) => {
    const r = anadirInsumo(f, p);
    const nuevo = r.f.insumos.find((i) => i.clave === r.clave)!;
    const listo =
      nuevo.unidad || r.f === f
        ? r.f
        : { ...r.f, insumos: r.f.insumos.map((i) => (i === nuevo ? { ...i, unidad: unidadDe(i, comida) } : i)) };
    cambiar(() => listo);
    setSeleccion(r.clave);
    setEscribiendo(false);
    setQuitado(null);
  };
  const quitar = (clave: string) => {
    setQuitado({ antes: f, clave, nombre: f.insumos.find((i) => i.clave === clave)?.nombre ?? "" });
    cambiar((x) => quitarInsumo(x, clave));
    setSeleccion(null);
    setEscribiendo(false);
  };
  const elegir = (clave: string | null) => {
    setAviso(null);
    setSeleccion((antes) => (antes === clave ? null : clave));
    setEscribiendo(false);
    if (clave) setPestana("insumos");
  };
  const verVaso = (id: VasoId) => {
    cambiar((x) => tocarVaso(x, id));
    setEscribiendo(false);
    setQuitado(null);
    // Al añadir uno de para llevar se enseña antes que faltan sus cantidades.
    if (!f.vasos.includes(id)) setSeleccion(null);
  };

  /* Teclado del ordenador: Escape, flechas, + y −, y las cifras. */
  const atajos = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    atajos.current = (e: KeyboardEvent) => {
      const en = e.target as HTMLElement;
      if (en.closest("input, textarea, dialog") || e.ctrlKey || e.metaKey || e.altKey || pregunta) return;
      if (e.key === "Escape") {
        if (escribiendo) setEscribiendo(false);
        else if (seleccion) setSeleccion(null);
        else return;
      } else if (!seleccion) return;
      else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        // En el orden de la pantalla: el vaso se lee de arriba abajo, la comida en su orden.
        const orden = comida ? f.insumos : [...f.insumos].reverse();
        const i = orden.findIndex((x) => x.clave === seleccion);
        const otro = orden[i + (e.key === "ArrowUp" ? -1 : 1)];
        if (!otro) return;
        setSeleccion(otro.clave);
        setEscribiendo(false);
      } else if (e.key === "+" || e.key === "-" || e.key === "=") {
        const hacia = e.key === "-" ? -1 : 1;
        // El teclado propio se cierra: lo que llevaba escrito ya no es la cantidad, y la cifra
        // siguiente vuelve a empezar desde cero en vez de añadirse a lo de antes.
        setEscribiendo(false);
        cambiar((x) => {
          const i = x.insumos.find((y) => y.clave === seleccion);
          if (!i || i.tipo_capa === "espresso") return x;
          const unidad = unidadDe(i, sinVaso(x.categoria));
          return ponCantidad(x, i.clave, pasoCantidad(i.sinCifra === null ? i.cifras[x.vista] : null, unidad, hacia), unidad);
        });
      } else if (/^\d$/.test(e.key) && !escribiendo) {
        const i = f.insumos.find((y) => y.clave === seleccion);
        if (!i || i.tipo_capa === "espresso") return;
        setPrimeraCifra(e.key);
        setEscribiendo(true);
      } else return;
      e.preventDefault();
    };
  });
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => atajos.current(e);
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, []);
  /** Abrir el teclado propio tocando la cifra: sin cifra tecleada. */
  const alEscribir = (abierto: boolean) => {
    setPrimeraCifra(null);
    setEscribiendo(abierto);
  };

  // Celular: la fila elegida sube por encima de la hoja del ajuste.
  useEffect(() => {
    if (disposicion !== "cel" || !seleccion) return;
    const t = requestAnimationFrame(() => {
      const fila = desplazable.current?.querySelector(`[data-fila="${seleccion}"]`);
      const caja = desplazable.current;
      if (!fila || !caja) return;
      const r = fila.getBoundingClientRect();
      const fondo = caja.getBoundingClientRect().bottom;
      if (r.bottom > fondo - 8) caja.scrollBy({ top: r.bottom - fondo + 16, behavior: "smooth" });
      else if (r.top < caja.getBoundingClientRect().top) caja.scrollBy({ top: r.top - caja.getBoundingClientRect().top - 16, behavior: "smooth" });
    });
    return () => cancelAnimationFrame(t);
  }, [seleccion, escribiendo, disposicion]);

  /* Guardar */
  const resolver = async (r: Resultado, despues: "guardar" | "ocultar") => {
    switch (r.tipo) {
      case "guardada": {
        terminar();
        aplicar(r.receta);
        if (despues === "ocultar") return alOcultar(r.receta);
        const vaso = f.vista === SIN_VASO || !dibujoDe(f.vista) ? null : f.vista;
        if (vaso && !menosMovimiento()) {
          setSeleccion(null);
          // La tapa baja cuando el servidor ha confirmado, no al tocar.
          if (motor.current) await motor.current.tapar();
          setGuardada(true);
          await new Promise((listo) => setTimeout(listo, TIEMPOS.aFicha));
        }
        return alGuardar(r.receta, vaso);
      }
      case "sin-red":
      case "fallo":
        setSeleccion(null);
        setEscribiendo(false);
        setPestana("insumos");
        return setAviso(r);
      case "codigo":
        return setPregunta({ tipo: "codigo", despues });
      case "repetida":
        return setPregunta(r);
      case "cambio":
        return setPregunta({ ...r, despues });
    }
  };
  const escribir = async (despues: "guardar" | "ocultar", sobre?: string) => {
    setPregunta(null);
    setAviso(null);
    setOcupado(true);
    let r: Resultado;
    if (!navigator.onLine) r = { tipo: "sin-red" };
    else
      try {
        const sb = await clienteEquipo();
        r =
          despues === "ocultar"
            ? await mostrar(sb, f.receta!, false, sobre)
            : await guardar(sb, f, {
                todas,
                sobre,
                alSubirFoto: (url) => setF((x) => (x.foto === f.foto ? { ...x, foto: { url } } : x)),
              });
      } catch {
        r = { tipo: "sin-red" };
      }
    await resolver(r, despues);
    setOcupado(false);
  };
  const alTocarGuardar = () => {
    if (ocupado) return;
    setEscribiendo(false);
    const que = queFalta(f);
    if (!que) return void escribir("guardar");
    setIntentado(true);
    const destino = que.vista;
    if (destino && destino !== f.vista) cambiar((x) => ({ ...x, vista: destino }));
    if (que.insumo) {
      setPestana("insumos");
      // Si en ese vaso faltan todas, se deja a la vista el botón de copiarlas.
      const vista = destino ?? f.vista;
      const todasFaltan = f.vasos.length > 1 && f.insumos.every((i) => i.sinCifra !== null || pendiente(i, vista));
      setSeleccion(todasFaltan ? null : que.insumo);
    } else {
      if (que.campos[0] === "insumos") {
        setPestana("insumos");
        setSeleccion(null);
      }
      requestAnimationFrame(() => document.getElementById(`f-${que.campos[0]}`)?.focus());
    }
  };

  const noCabe = pasaDeLoQueCabe(f);
  const nombreVaso = f.vista === SIN_VASO ? null : vasoPorId(f.vista)?.nombre;

  /* Piezas que se recolocan por debajo de 1240 */
  const salir = (clase: string) => (
    <button
      type="button"
      aria-label="Salir"
      onClick={alSalir}
      className={`flex size-12 shrink-0 items-center justify-center rounded-m bg-control active:bg-pulsado ${clase}`}
    >
      <IconoCerrar className="size-6" />
    </button>
  );
  const campoNombre = (clase: string, estilo?: CSSProperties) => (
    <>
      <label htmlFor="f-nombre" className="sr-only">
        Nombre de la bebida
      </label>
      <input
        id="f-nombre"
        type="text"
        autoComplete="off"
        autoCapitalize="sentences"
        spellCheck={false}
        enterKeyHint="done"
        maxLength={80}
        value={f.nombre}
        placeholder={comida ? "Nombre de la receta" : "Nombre de la bebida"}
        aria-invalid={marcado("nombre")}
        onChange={(e) => cambiar((x) => ponNombre(x, e.target.value))}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        style={estilo}
        className={`h-12 bg-transparent pb-1 outline-none placeholder:text-acero placeholder:opacity-100 ${clase} ${
          marcado("nombre") ? "border-b-2 border-falta" : "border-b border-borde-control focus:border-b-2 focus:border-tostado"
        }`}
      />
    </>
  );
  const temperatura = (clase: string) =>
    !comida && (
      <div
        role="group"
        aria-label="Temperatura"
        className={`flex h-12 shrink-0 rounded-m bg-porcelana p-1 ${marcado("temperatura") ? "outline-2 outline-falta" : ""} ${clase}`}
      >
        {(["caliente", "frio"] as const).map((t, i) => (
          <button
            key={t}
            id={i === 0 ? "f-temperatura" : undefined}
            type="button"
            aria-pressed={f.temperatura === t}
            onClick={() => cambiar((x) => ponTemperatura(x, t))}
            className={`relative flex-1 rounded-[8px] text-etiqueta after:absolute after:-inset-1 ${
              f.temperatura === t ? "bg-tostado text-superficie" : "active:bg-pulsado"
            }`}
          >
            {NOMBRE_TEMPERATURA[t]}
          </button>
        ))}
      </div>
    );
  const avisoArriba = (clase: string) =>
    (falta || noCabe) && (
      <p
        role={falta ? "alert" : "status"}
        className={`flex min-w-0 items-center gap-2.5 text-secundario font-medium ${falta ? "text-falta" : ""} ${clase}`}
      >
        <IconoAviso className="size-6 shrink-0" />
        <span className="text-pretty">
          {falta
            ? unidadesDuras(falta.texto)
            : `Pasa de lo que cabe en ${nombreVaso?.startsWith("Taza") ? "la taza" : "el vaso"} (${noCabe!.capacidad}\u00a0ml). Puedes guardarla igual.`}
        </span>
      </p>
    );
  const seccion = (
    <Seccion f={f} falta={marcado("seccion")} alElegir={(c) => { cambiar((x) => ponSeccion(x, c)); setSeleccion(null); }} />
  );
  const quitarEsteVaso = f.vasos.length > 1 && (
    <button
      type="button"
      onClick={() => {
        cambiar((x) => quitarVaso(x, f.vista as VasoId));
        setSeleccion(null);
      }}
      className="relative text-etiqueta font-normal text-acero after:absolute after:-inset-x-3 after:-inset-y-3 active:text-tostado"
    >
      Quitar vaso
    </button>
  );
  const pestanas = (clase: string, nombres: [string, string]) => (
    <div role="group" aria-label="Despensa" className={`flex h-12 rounded-m bg-superficie p-1 ${clase}`}>
      {(["insumos", "detalles"] as const).map((p, i) => (
        <button
          key={p}
          type="button"
          aria-pressed={pestana === p}
          onClick={() => {
            setPestana(p);
            setEscribiendo(false);
          }}
          className={`relative flex-1 rounded-[8px] px-2 text-etiqueta after:absolute after:-inset-1 ${
            pestana === p ? "bg-tostado text-superficie" : "active:bg-pulsado"
          }`}
        >
          {nombres[i]}
        </button>
      ))}
    </div>
  );
  const botonGuardar = (clase: string) => (
    <button type="button" aria-disabled={ocupado} onClick={alTocarGuardar} className={`h-12 shrink-0 ${PRIMARIO} ${clase}`}>
      <span aria-live="polite">{ocupado ? "Guardando…" : "Guardar"}</span>
    </button>
  );
  const insumos = (partes: "todo" | "ajuste" | "lista", alEcharAqui = echar) => (
    <Insumos
      f={f}
      recetas={recetas ?? []}
      cambiar={cambiar}
      seleccion={seleccion}
      alElegir={(c) => (c === null ? setSeleccion(null) : elegir(c))}
      alEchar={alEcharAqui}
      alQuitar={quitar}
      escribiendo={escribiendo}
      alEscribir={alEscribir}
      aviso={aviso}
      falta={marcado("insumos")}
      partes={partes}
      primeraCifra={primeraCifra}
      buscarAlAbrir={partes === "lista" && disposicion === "cel"}
    />
  );
  const detalles = (clase = "") => (
    <div className={`flex min-h-0 flex-1 flex-col ${clase}`}>
      <Detalles f={f} cambiar={cambiar} alOcultar={f.receta ? () => setPregunta({ tipo: "ocultar" }) : undefined} />
    </div>
  );
  const toastQuitado = (clase: string) =>
    quitado && (
      <Toast key={quitado.clave} ms={6000} alIrse={() => setQuitado(null)} className={`justify-between py-1 pr-1 pl-5 ${clase}`}>
        <span className="line-clamp-2">{quitado.nombre}, fuera</span>
        <button
          type="button"
          onClick={() => {
            cambiar((x) => reponerInsumo(x, quitado.antes, quitado.clave));
            setQuitado(null);
          }}
          className="h-12 shrink-0 rounded-[8px] px-4 underline underline-offset-4 active:bg-tostado-pulsado"
        >
          Deshacer
        </button>
      </Toast>
    );
  const preguntas = pregunta && (
    <Preguntas
      pregunta={pregunta}
      nombre={f.nombre.trim()}
      alCerrar={() => setPregunta(null)}
      alSeguir={(sobre) => void escribir(pregunta.tipo === "ocultar" ? "ocultar" : "despues" in pregunta ? pregunta.despues : "guardar", sobre)}
      alEditarOtra={alEditarOtra}
      alVerOtra={alVerOtra}
    />
  );

  if (disposicion === "cel")
    return (
      <FormularioCel
        {...{ f, comida, pestana, seleccion, intentado, animar, guardada, motor, desplazable, panelCel, ventana }}
        cabecera={
          <div className="flex shrink-0 items-center gap-2 px-4 pt-4 pb-3">
            {salir("")}
            {pestanas("min-w-0 flex-1", ["Bebida", "Detalles"])}
            {botonGuardar("w-26")}
          </div>
        }
        arriba={
          <>
            {campoNombre(`w-full ${f.nombre.length >= 26 ? "text-titulo" : "text-nombre-compacto"}`)}
            <div className="mt-3 flex flex-col gap-3">
              {seccion}
              {temperatura("w-full")}
              {avisoArriba("")}
            </div>
          </>
        }
        nombreVaso={nombreVaso ?? null}
        quitarEsteVaso={quitarEsteVaso}
        detalles={detalles("mt-6")}
        elegir={elegir}
        verVaso={verVaso}
        faltaVaso={marcado("vaso")}
        ajuste={(seleccion || aviso || (f.vasos.length > 1 && f.insumos.some((i) => pendiente(i, f.vista)))) && insumos("ajuste")}
        abrirInsumos={() => {
          setSeleccion(null);
          setHojaInsumos(true);
        }}
        hojaInsumos={
          hojaInsumos && (
            <Hoja titulo="Insumos" lado="abajo" conCerrar alCerrar={() => setHojaInsumos(false)} className="h-[calc(100dvh-64px)]">
              <div className="flex min-h-0 flex-1 flex-col px-4 pt-2 pb-4">
                {insumos("lista", (pl) => {
                  // Se cierra la hoja, el vaso queda a la vista y cae el chorro (el momento de la v3).
                  setHojaInsumos(false);
                  document.getElementById("f-lienzo")?.scrollIntoView({ block: "center" });
                  requestAnimationFrame(() => echar(pl));
                })}
              </div>
            </Hoja>
          )
        }
        toast={toastQuitado("inset-x-4 bottom-[calc(88px+env(safe-area-inset-bottom))]")}
        preguntas={preguntas}
      />
    );

  if (disposicion !== "barra") {
    // Tablet vertical, horizontal y horizontal baja: el lado del vaso es el de la barra, recolocado.
    const vertical = disposicion === "vertical";
    const baja = disposicion === "baja";
    const margen = baja ? 24 : 32;
    const anchoDespensa = disposicion === "horizontal" ? 400 : baja ? 360 : 0;
    const anchoLado = vertical ? ventana.ancho : ventana.ancho - anchoDespensa;
    const altoLado = vertical
      ? Math.min(760, Math.max(600, Math.round(ventana.alto * 0.56)))
      : baja
        ? Math.max(ventana.alto, 520)
        : ventana.alto;
    return (
      <LadoAdaptable
        {...{ f, comida, intentado, animar, guardada, motor, margen, anchoLado, altoLado, baja, vertical, seleccion }}
        estanteAbierto={estanteAbierto}
        alAbrirEstante={() => setEstanteAbierto((v) => !v)}
        elegir={elegir}
        verVaso={(id) => {
          verVaso(id);
          setEstanteAbierto(false);
        }}
        faltaVaso={marcado("vaso")}
        nombreVaso={nombreVaso ?? null}
        quitarEsteVaso={quitarEsteVaso}
        cabecera={
          <>
            <div className="absolute top-4" style={{ left: margen }}>
              {salir("")}
            </div>
            {campoNombre(f.nombre.length >= 34 ? "text-marca leading-11 font-medium" : "text-nombre", {
              position: "absolute",
              top: 16,
              left: margen + 64,
              width: anchoLado - margen * 2 - 64 - (vertical ? 120 : 0),
            })}
            {vertical && (
              <div className="absolute top-4" style={{ right: margen }}>
                {botonGuardar("w-26")}
              </div>
            )}
            <div className="absolute top-19 flex items-center gap-3" style={{ left: margen, width: anchoLado - margen * 2 }}>
              {seccion}
              {temperatura("w-52")}
              {avisoArriba("")}
            </div>
          </>
        }
        despensa={
          vertical ? (
            <aside
              aria-label="Despensa"
              className="absolute right-0 bottom-0 left-0 flex flex-col gap-4 bg-porcelana px-8 pt-4 pb-4"
              style={{ top: altoLado }}
            >
              {pestanas("w-54 shrink-0", ["Insumos", "Detalles"])}
              {pestana === "detalles" ? (
                detalles()
              ) : (
                <div className="grid min-h-0 flex-1 grid-cols-[352px_minmax(0,1fr)] gap-6">
                  <div className="flex min-h-0 flex-col">{insumos("ajuste")}</div>
                  <div className="flex min-h-0 flex-col">{insumos("lista")}</div>
                </div>
              )}
            </aside>
          ) : (
            <aside
              aria-label="Despensa"
              className={`absolute top-0 right-0 bottom-0 flex flex-col gap-4 bg-porcelana pt-4 pb-4 ${baja ? "w-90 overflow-y-auto px-4" : "w-100 px-6"}`}
            >
              <div className="flex shrink-0 gap-3">
                {pestanas("min-w-0 flex-1", ["Insumos", "Detalles"])}
                {botonGuardar("w-32")}
              </div>
              {pestana === "detalles" ? detalles() : insumos("todo")}
            </aside>
          )
        }
        toast={toastQuitado("right-6 bottom-6 w-90")}
        preguntas={preguntas}
      />
    );
  }

  return (
    <div
      // Por encima de 1600, centrado; entre 1280 y 1600 solo crece la despensa (v4, pantalla 75).
      className={`formulario fixed inset-0 overflow-hidden bg-superficie min-[1600px]:mx-auto min-[1600px]:max-w-[1600px] ${guardada ? "guardada pointer-events-none" : ""}`}
    >
      <MantenerPantalla />
      <h1 className="sr-only">{f.receta ? `Editar ${f.receta.nombre}` : "Añadir receta"}</h1>

      <div className="absolute top-0 left-0" style={{ width: ANCHO_VASO, height: altoVaso, zoom }}>
        <div data-sale="funde">
          <button
            type="button"
            aria-label="Salir"
            onClick={alSalir}
            className="absolute top-4 left-8 flex size-tactil items-center justify-center rounded-m bg-control active:bg-pulsado"
          >
            <IconoCerrar className="size-6" />
          </button>
          <label htmlFor="f-nombre" className="sr-only">
            Nombre de la bebida
          </label>
          <input
            id="f-nombre"
            type="text"
            autoComplete="off"
            autoCapitalize="sentences"
            spellCheck={false}
            enterKeyHint="done"
            maxLength={80}
            value={f.nombre}
            placeholder={comida ? "Nombre de la receta" : "Nombre de la bebida"}
            aria-invalid={marcado("nombre")}
            onChange={(e) => cambiar((x) => ponNombre(x, e.target.value))}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            className={`absolute top-4 left-26 h-tactil w-178 bg-transparent pb-1.5 outline-none placeholder:text-acero placeholder:opacity-100 ${
              f.nombre.length >= 34 ? "text-marca leading-11 font-medium" : "text-nombre"
            } ${marcado("nombre") ? "border-b-2 border-falta" : "border-b border-borde-control focus:border-b-2 focus:border-tostado"}`}
          />

          <div className="absolute top-21 left-26 flex w-178 items-center gap-4">
            <Seccion f={f} falta={marcado("seccion")} alElegir={(c) => { cambiar((x) => ponSeccion(x, c)); setSeleccion(null); }} />
            {!comida && (
              <div
                role="group"
                aria-label="Temperatura"
                className={`flex h-tactil w-52 shrink-0 rounded-m bg-porcelana p-1 ${marcado("temperatura") ? "outline-2 outline-falta" : ""}`}
              >
                {(["caliente", "frio"] as const).map((t, i) => (
                  <button
                    key={t}
                    id={i === 0 ? "f-temperatura" : undefined}
                    type="button"
                    aria-pressed={f.temperatura === t}
                    onClick={() => cambiar((x) => ponTemperatura(x, t))}
                    className={`relative flex-1 rounded-[8px] text-etiqueta after:absolute after:-inset-1 ${
                      f.temperatura === t ? "bg-tostado text-superficie" : "active:bg-pulsado"
                    }`}
                  >
                    {NOMBRE_TEMPERATURA[t]}
                  </button>
                ))}
              </div>
            )}
            {(falta || noCabe) && (
              <p
                role={falta ? "alert" : "status"}
                className={`flex min-w-0 items-center gap-2.5 text-secundario font-medium ${falta ? "text-falta" : ""}`}
              >
                <IconoAviso className="size-6 shrink-0" />
                <span className="text-pretty">
                  {falta
                    ? unidadesDuras(falta.texto)
                    : `Pasa de lo que cabe en ${nombreVaso?.startsWith("Taza") ? "la taza" : "el vaso"} (${noCabe!.capacidad} ml). Puedes guardarla igual.`}
                </span>
              </p>
            )}
          </div>
        </div>

        {comida ? (
          <FilasComida f={f} seleccion={seleccion} faltan={intentado} alElegir={elegir} />
        ) : (
          <>
            <VasoYFilas
              f={f}
              alto={altoVaso}
              seleccion={seleccion}
              faltan={intentado}
              animar={animar}
              guardada={guardada}
              motorRef={motor}
              alElegir={elegir}
            />
            <div data-sale="funde">
              {nombreVaso && (
                <div className="absolute top-39 left-126 flex w-78 items-center justify-between">
                  <p className="text-titulo">{nombreVaso}</p>
                  {f.vasos.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        cambiar((x) => quitarVaso(x, f.vista as VasoId));
                        setSeleccion(null);
                      }}
                      className="relative text-etiqueta font-normal text-acero after:absolute after:-inset-x-3 after:-inset-y-4 active:text-tostado"
                    >
                      Quitar vaso
                    </button>
                  )}
                </div>
              )}
              {!f.insumos.length && (
                <div className="absolute left-126 w-78" style={{ top: altoVaso - 428 }}>
                  <p className="text-insumo">Toca un insumo y cae en el vaso.</p>
                  {!nombreVaso && (
                    <p className="mt-3 text-cuerpo text-acero">El vaso se propone solo al decir si es caliente o fría.</p>
                  )}
                </div>
              )}
              <Estante f={f} alto={altoVaso} falta={marcado("vaso")} alElegir={verVaso} />
            </div>
          </>
        )}
      </div>

      <aside
        data-sale="despensa"
        aria-label="Despensa"
        className={`absolute right-0 bottom-0 flex flex-col gap-4 bg-porcelana px-6 pt-4 pb-4 ${apaisado ? "top-0 w-108 ancha:left-212 ancha:w-auto" : "left-0"}`}
        style={apaisado ? undefined : { top: altoVaso * zoom }}
      >
        <div className="flex shrink-0 gap-4">
          <div role="group" aria-label="Despensa" className="flex h-tactil flex-1 rounded-m bg-superficie p-1 ancha:w-54 ancha:flex-none">
            {(["insumos", "detalles"] as const).map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={pestana === p}
                onClick={() => {
                  setPestana(p);
                  // También cierra el teclado, para volver a la lista.
                  setEscribiendo(false);
                }}
                className={`relative flex-1 rounded-[8px] text-etiqueta after:absolute after:-inset-1 ${
                  pestana === p ? "bg-tostado text-superficie" : "active:bg-pulsado"
                }`}
              >
                {p === "insumos" ? "Insumos" : "Detalles"}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-disabled={ocupado}
            onClick={alTocarGuardar}
            className={`h-tactil w-38 shrink-0 ancha:ml-auto ${PRIMARIO}`}
          >
            <span aria-live="polite">{ocupado ? "Guardando…" : "Guardar"}</span>
          </button>
        </div>

        {pestana === "detalles" ? (
          <Detalles f={f} cambiar={cambiar} alOcultar={f.receta ? () => setPregunta({ tipo: "ocultar" }) : undefined} />
        ) : (
          <Insumos
            f={f}
            recetas={recetas ?? []}
            cambiar={cambiar}
            seleccion={seleccion}
            alElegir={(c) => (c === null ? setSeleccion(null) : elegir(c))}
            alEchar={echar}
            alQuitar={quitar}
            escribiendo={escribiendo}
            alEscribir={alEscribir}
            aviso={aviso}
            falta={marcado("insumos")}
            primeraCifra={primeraCifra}
          />
        )}
      </aside>

      {quitado && (
        <Toast
          key={quitado.clave}
          ms={6000}
          alIrse={() => setQuitado(null)}
          className="right-6 bottom-6 w-96 justify-between py-1 pr-1 pl-5"
        >
          <span className="line-clamp-2">{quitado.nombre}, fuera</span>
          <button
            type="button"
            onClick={() => {
              cambiar((x) => reponerInsumo(x, quitado.antes, quitado.clave));
              setQuitado(null);
            }}
            className="h-12 rounded-[8px] px-4 underline underline-offset-4 active:bg-tostado-pulsado"
          >
            Deshacer
          </button>
        </Toast>
      )}

      {pregunta && (
        <Preguntas
          pregunta={pregunta}
          nombre={f.nombre.trim()}
          alCerrar={() => setPregunta(null)}
          alSeguir={(sobre) => void escribir(pregunta.tipo === "ocultar" ? "ocultar" : "despues" in pregunta ? pregunta.despues : "guardar", sobre)}
          alEditarOtra={alEditarOtra}
          alVerOtra={alVerOtra}
        />
      )}
    </div>
  );
}

/** Lista de las ocho secciones (pantalla 45). */
function Seccion({ f, falta, alElegir }: { f: Datos; falta: boolean; alElegir: (c: Categoria) => void }) {
  const [abierta, setAbierta] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abierta) return;
    const fuera = (e: PointerEvent) => !caja.current?.contains(e.target as Node) && setAbierta(false);
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAbierta(false);
    document.addEventListener("pointerdown", fuera);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("pointerdown", fuera);
      document.removeEventListener("keydown", tecla);
    };
  }, [abierta]);
  // «Filtrado», «Frío» y «Sin café» solo las usan recetas de ejemplo ocultas.
  const secciones = CATEGORIAS.slice(0, 8);
  return (
    <div ref={caja} className="relative shrink-0 cel:w-full">
      <button
        id="f-seccion"
        type="button"
        aria-expanded={abierta}
        aria-label={f.categoria ? `Sección: ${nombreCategoria(f.categoria)}` : undefined}
        onClick={() => setAbierta((v) => !v)}
        className={`flex h-tactil items-center gap-2.5 rounded-m bg-superficie text-etiqueta active:bg-pulsado chica:h-12 cel:w-full cel:[&>svg]:ml-auto ${
          falta ? "border-2 border-falta pr-[13px] pl-[14px]" : "border border-borde-control pr-[14px] pl-[15px]"
        }`}
      >
        {f.categoria && (
          <span aria-hidden className="h-1 w-4 rounded-full" style={{ background: colorCategoria(f.categoria) }} />
        )}
        {f.categoria ? nombreCategoria(f.categoria) : <span className="pr-1.5">Elige la sección</span>}
        <IconoDesplegar className="size-6" />
      </button>
      {abierta && (
        <ul className="absolute top-16 left-0 z-20 w-70 rounded-m bg-control py-3 chica:top-14 cel:w-full">
          {secciones.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                aria-current={c.id === f.categoria || undefined}
                onClick={() => {
                  setAbierta(false);
                  alElegir(c.id);
                }}
                className={`flex h-tamano w-full items-center gap-3 px-6 text-left text-etiqueta active:bg-pulsado ${c.id === f.categoria ? "bg-pulsado" : ""}`}
              >
                <span aria-hidden className="h-1 w-4 rounded-full" style={{ background: c.color }} />
                {c.nombre}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Los nueve vasos, con lo que lleva la bebida en los que se sirve. */
function Estante({
  f,
  alto,
  falta,
  alElegir,
}: {
  f: Datos;
  alto: number;
  falta: boolean;
  alElegir: (id: VasoId) => void;
}) {
  const grupo = (titulo: string, servicio: "aqui" | "llevar", x: number): ReactNode => (
    <div role="group" aria-label={titulo} className="absolute" style={{ left: x, top: alto - 140 }}>
      <p className={`text-secundario ${falta ? "text-falta" : "text-acero"}`}>{titulo}</p>
      <div className={`mt-1 flex gap-1 rounded-m ${falta ? "outline-2 outline-falta" : ""}`}>
        {VASOS.filter((v) => v.servicio === servicio && dibujoDe(v.id)).map((v) => {
          const incluido = f.vasos.includes(v.id);
          return (
            <HuecoVaso
              key={v.id}
              id={v.id}
              grupos={incluido ? gruposEnVista(f, v.id).map((g) => g.opciones) : []}
              elegido={f.vista === v.id}
              incluido={incluido}
              accesible={`${v.nombre}${incluido && f.vista !== v.id ? ", en la receta" : ""}`}
              alPulsar={() => alElegir(v.id)}
            />
          );
        })}
      </div>
    </div>
  );
  return (
    <div id="f-vaso" tabIndex={-1} className="outline-none">
      {grupo("Tomar aquí", "aqui", 32)}
      {grupo("Para llevar", "llevar", 568)}
    </div>
  );
}

/** Lo que hay que decidir antes de seguir (pantallas 29, 49 y 50, y ocultar). */
function Preguntas({
  pregunta: p,
  nombre,
  alCerrar,
  alSeguir,
  alEditarOtra,
  alVerOtra,
}: {
  pregunta: Pregunta;
  nombre: string;
  alCerrar: () => void;
  alSeguir: (sobre?: string) => void;
  alEditarOtra: (r: Receta) => void;
  alVerOtra: (r: Receta) => void;
}) {
  const boton = "h-tactil px-6";
  if (p.tipo === "codigo") return <DialogoCodigo caducado alCancelar={alCerrar} alEntrar={() => alSeguir()} />;
  if (p.tipo === "repetida")
    return (
      <Dialogo titulo={`Ya hay ${articulo(p.receta.nombre)} ${p.receta.nombre}`} arriba={220} alCerrar={alCerrar}>
        <p className="mt-3.5 text-cuerpo text-acero">Puedes editar esa receta o volver y ponerle otro nombre a esta.</p>
        <Botones>
          <button
            type="button"
            onClick={() => {
              alCerrar();
              requestAnimationFrame(() => document.getElementById("f-nombre")?.focus());
            }}
            className={`${boton} ${SECUNDARIO}`}
          >
            Cambiar el nombre
          </button>
          <button type="button" autoFocus onClick={() => alEditarOtra(p.receta)} className={`${boton} ${PRIMARIO}`}>
            Editar la que existe
          </button>
        </Botones>
      </Dialogo>
    );
  if (p.tipo === "cambio") {
    const ocultar = p.despues === "ocultar";
    return (
      <Dialogo titulo="Otra tablet cambió esta receta" arriba={220} alCerrar={alCerrar}>
        <p className="mt-3.5 text-cuerpo text-acero">
          Se guardó un cambio a las {horaCorta(new Date(p.receta.actualizada_en))}, mientras la editabas.{" "}
          {ocultar ? "Si la eliminas, se quita igualmente." : "Si guardas la tuya, la sustituye."}
        </p>
        <Botones>
          <button type="button" onClick={() => alSeguir(p.receta.actualizada_en)} className={`${boton} ${SECUNDARIO}`}>
            {ocultar ? "Eliminarla" : "Guardar la mía"}
          </button>
          <button type="button" autoFocus onClick={() => alVerOtra(p.receta)} className={`w-40 ${boton} ${PRIMARIO}`}>
            Ver la otra
          </button>
        </Botones>
      </Dialogo>
    );
  }
  return <DialogoEliminar nombre={nombre} alCancelar={alCerrar} alEliminar={() => alSeguir()} />;
}
