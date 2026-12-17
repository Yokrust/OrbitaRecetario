"use client";

import { useMemo, type ReactNode, type RefObject } from "react";
import { VASOS, type VasoId } from "@shared/vasos";
import { dibujoDe } from "@/lib/forma";
import { gruposEnVista, type Formulario } from "@/lib/formulario";
import type { MotorVaso } from "@/lib/motor";
import { IconoDesplegar, IconoMas } from "../Iconos";
import { MantenerPantalla } from "../MantenerPantalla";
import { HuecoVaso } from "../VasoReal";
import { FilasComida, VasoYFilas, geometria, geometriaCel } from "./Vaso";

/*
 * El formulario por debajo de 1240 (design/v4, pantallas 55 a 72). La lógica es la de Formulario.tsx;
 * aquí solo se coloca. La barra no pasa por este archivo.
 */

interface Comunes {
  f: Formulario;
  comida: boolean;
  seleccion: string | null;
  intentado: boolean;
  animar: boolean;
  guardada: boolean;
  motor: RefObject<MotorVaso | null>;
  elegir: (clave: string | null) => void;
  verVaso: (id: VasoId) => void;
  faltaVaso: boolean;
  nombreVaso: string | null;
  quitarEsteVaso: ReactNode;
  toast: ReactNode;
  preguntas: ReactNode;
}

/** Un hueco por vaso, con lo que lleva la bebida en los que se sirve. */
function Huecos({
  f,
  servicio,
  ancho,
  alto,
  alElegir,
}: {
  f: Formulario;
  servicio: "aqui" | "llevar";
  ancho: number;
  alto: number;
  alElegir: (id: VasoId) => void;
}) {
  return VASOS.filter((v) => v.servicio === servicio && dibujoDe(v.id)).map((v) => {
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
        ancho={ancho}
        alto={alto}
      />
    );
  });
}

/** Celular y horizontal baja: «Tomar aquí» (6) y «Para llevar» (3) en dos filas. */
function EstanteDosFilas({
  f,
  ancho,
  falta,
  alElegir,
}: {
  f: Formulario;
  ancho: number;
  falta: boolean;
  alElegir: (id: VasoId) => void;
}) {
  const hueco = Math.floor((ancho - 20) / 6);
  return (
    <div id="f-vaso" tabIndex={-1} className="flex flex-col gap-3 outline-none">
      {(
        [
          ["Tomar aquí", "aqui"],
          ["Para llevar", "llevar"],
        ] as const
      ).map(([titulo, servicio]) => (
        <div key={servicio} role="group" aria-label={titulo}>
          <p className={`text-secundario ${falta ? "text-falta" : "text-acero"}`}>{titulo}</p>
          <div className={`mt-1 flex gap-1 rounded-m ${falta ? "outline-2 outline-falta" : ""}`}>
            <Huecos f={f} servicio={servicio} ancho={hueco} alto={76} alElegir={alElegir} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Tablet vertical y horizontal: una fila de nueve, con huecos más estrechos si no caben de 80. */
function EstanteUnaFila({
  f,
  ancho,
  margen,
  arriba,
  falta,
  alElegir,
}: {
  f: Formulario;
  ancho: number;
  margen: number;
  arriba: number;
  falta: boolean;
  alElegir: (id: VasoId) => void;
}) {
  const hueco = Math.min(80, Math.floor((ancho - 2 * margen - 64) / 9));
  const alto = Math.min(96, hueco + 16);
  const grupo = (titulo: string, servicio: "aqui" | "llevar", x: number) => (
    <div role="group" aria-label={titulo} className="absolute" style={{ left: x, top: arriba }}>
      <p className={`text-secundario ${falta ? "text-falta" : "text-acero"}`}>{titulo}</p>
      <div className={`mt-1 flex gap-1 rounded-m ${falta ? "outline-2 outline-falta" : ""}`}>
        <Huecos f={f} servicio={servicio} ancho={hueco} alto={alto} alElegir={alElegir} />
      </div>
    </div>
  );
  return (
    <div id="f-vaso" tabIndex={-1} className="outline-none">
      {grupo("Tomar aquí", "aqui", margen)}
      {grupo("Para llevar", "llevar", margen + 6 * (hueco + 4) + 32)}
    </div>
  );
}

/** Tablet vertical, horizontal y horizontal baja (pantallas 69 y 72). */
export function LadoAdaptable({
  f,
  comida,
  seleccion,
  intentado,
  animar,
  guardada,
  motor,
  elegir,
  verVaso,
  faltaVaso,
  nombreVaso,
  quitarEsteVaso,
  toast,
  preguntas,
  margen,
  anchoLado,
  altoLado,
  baja,
  vertical,
  estanteAbierto,
  alAbrirEstante,
  cabecera,
  despensa,
}: Comunes & {
  margen: number;
  anchoLado: number;
  altoLado: number;
  baja: boolean;
  vertical: boolean;
  estanteAbierto: boolean;
  alAbrirEstante: () => void;
  cabecera: ReactNode;
  despensa: ReactNode;
}) {
  // En horizontal baja el estante se pliega tras el nombre del vaso: el vaso gana su sitio.
  const geo = useMemo(
    () => geometria(anchoLado, baja ? altoLado + 124 : altoLado, margen),
    [anchoLado, altoLado, baja, margen],
  );
  return (
    <div className={`formulario zona-segura fixed inset-0 overflow-hidden bg-superficie ${guardada ? "pointer-events-none" : ""}`}>
      <MantenerPantalla />
      <h1 className="sr-only">{f.receta ? `Editar ${f.receta.nombre}` : "Añadir receta"}</h1>
      <div
        className={`absolute top-0 left-0 ${baja ? "bottom-0 overflow-x-hidden overflow-y-auto overscroll-contain" : ""}`}
        style={{ width: anchoLado, height: baja ? undefined : altoLado }}
      >
        <div className="relative" style={{ height: altoLado }}>
          {cabecera}
          {comida ? (
            <FilasComida f={f} seleccion={seleccion} faltan={intentado} alElegir={elegir} />
          ) : (
            <>
              <VasoYFilas
                f={f}
                alto={altoLado}
                geo={geo}
                seleccion={seleccion}
                faltan={intentado}
                animar={animar}
                guardada={guardada}
                motorRef={motor}
                alElegir={elegir}
              />
              <div
                className="absolute flex items-center justify-between gap-3"
                style={{ top: geo.techo - 40, left: geo.xFilas + 12, width: geo.anchoFilas - 12 }}
              >
                {baja ? (
                  <button
                    type="button"
                    aria-expanded={estanteAbierto}
                    onClick={alAbrirEstante}
                    className={`-ml-3 flex h-12 items-center gap-1.5 rounded-m px-3 text-titulo active:bg-pulsado ${faltaVaso ? "text-falta" : ""}`}
                  >
                    {nombreVaso ?? "Elige el vaso"}
                    <IconoDesplegar className="size-5" />
                  </button>
                ) : (
                  <p className="text-titulo">{nombreVaso}</p>
                )}
                {quitarEsteVaso}
              </div>
              {!f.insumos.length && (
                <div className="absolute" style={{ top: geo.suelo - 264, left: geo.xFilas + 12, width: geo.anchoFilas - 12 }}>
                  <p className="text-insumo">Toca un insumo y cae en el vaso.</p>
                  {!nombreVaso && (
                    <p className="mt-3 text-cuerpo text-acero">El vaso se propone solo al decir si es caliente o fría.</p>
                  )}
                </div>
              )}
              {baja ? (
                estanteAbierto && (
                  <div
                    className="absolute z-10 rounded-m bg-control p-4 shadow-lg"
                    style={{ top: geo.techo + 12, left: margen, width: anchoLado - 2 * margen }}
                  >
                    <EstanteDosFilas f={f} ancho={anchoLado - 2 * margen - 32} falta={faltaVaso} alElegir={verVaso} />
                  </div>
                )
              ) : (
                <EstanteUnaFila
                  f={f}
                  ancho={anchoLado}
                  margen={margen}
                  arriba={altoLado - (vertical ? 132 : 140)}
                  falta={faltaVaso}
                  alElegir={verVaso}
                />
              )}
            </>
          )}
        </div>
      </div>
      {despensa}
      {toast}
      {preguntas}
    </div>
  );
}

/** Celular (pantallas 55 a 66). */
export function FormularioCel({
  f,
  comida,
  pestana,
  seleccion,
  intentado,
  animar,
  guardada,
  motor,
  desplazable,
  panelCel,
  ventana,
  elegir,
  verVaso,
  faltaVaso,
  nombreVaso,
  quitarEsteVaso,
  toast,
  preguntas,
  cabecera,
  arriba,
  detalles,
  ajuste,
  abrirInsumos,
  hojaInsumos,
}: Comunes & {
  pestana: "insumos" | "detalles";
  desplazable: RefObject<HTMLDivElement | null>;
  panelCel: RefObject<HTMLDivElement | null>;
  ventana: { ancho: number; alto: number };
  cabecera: ReactNode;
  arriba: ReactNode;
  detalles: ReactNode;
  /** Aviso, ajuste o cantidades por poner: la hoja de abajo. */
  ajuste: ReactNode;
  abrirInsumos: () => void;
  hojaInsumos: ReactNode;
}) {
  const ancho = ventana.ancho - 32;
  const geo = useMemo(() => geometriaCel(f, ancho), [f, ancho]);
  return (
    <div className={`formulario zona-segura fixed inset-0 flex flex-col bg-superficie ${guardada ? "pointer-events-none" : ""}`}>
      <MantenerPantalla />
      <h1 className="sr-only">{f.receta ? `Editar ${f.receta.nombre}` : "Añadir receta"}</h1>
      {cabecera}
      <div ref={desplazable} className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-4 pb-6">
        {arriba}
        {pestana === "detalles" ? (
          detalles
        ) : comida ? (
          <FilasComida f={f} seleccion={seleccion} faltan={intentado} alElegir={elegir} enFlujo />
        ) : (
          <>
            <div className="mt-6 flex min-h-6 items-center justify-between gap-3">
              <p className="text-titulo">{nombreVaso}</p>
              {quitarEsteVaso}
            </div>
            <div id="f-lienzo" className="relative mt-3" style={{ height: geo.fondoFilas }}>
              <VasoYFilas
                f={f}
                alto={geo.fondoFilas}
                geo={geo}
                seleccion={seleccion}
                faltan={intentado}
                animar={animar}
                guardada={guardada}
                motorRef={motor}
                alElegir={elegir}
              />
              {!f.insumos.length && (
                <p
                  className="absolute text-insumo text-pretty"
                  style={{ left: geo.xFilas, width: geo.anchoFilas, top: geo.fondoFilas / 2 - 44 }}
                >
                  Toca «Añadir insumo» y cae en el vaso.
                </p>
              )}
            </div>
            <div className="mt-6">
              <EstanteDosFilas f={f} ancho={ancho} falta={faltaVaso} alElegir={verVaso} />
            </div>
          </>
        )}
      </div>
      {pestana === "insumos" && (
        <div
          ref={panelCel}
          className="relative shrink-0 rounded-t-[20px] bg-porcelana px-4 pt-3 pb-[calc(16px+env(safe-area-inset-bottom))]"
        >
          {ajuste && (
            <>
              <span aria-hidden className="mx-auto mb-3 block h-1 w-10 rounded-full bg-borde-control" />
              <div className="flex max-h-[min(600px,72dvh)] min-h-0 flex-col">{ajuste}</div>
            </>
          )}
          {!seleccion && (
            <button
              type="button"
              onClick={abrirInsumos}
              className={`flex h-12 w-full items-center gap-3 rounded-m border border-borde-control px-4 text-etiqueta font-normal active:bg-pulsado ${ajuste ? "mt-3" : ""}`}
            >
              <IconoMas className="size-6" />
              Añadir insumo
            </button>
          )}
        </div>
      )}
      {hojaInsumos}
      {toast}
      {preguntas}
    </div>
  );
}
