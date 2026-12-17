"use client";

import { useMemo, useState, type ReactNode } from "react";
import type { Receta } from "@shared/tipos";
import { vasoPorId, type VasoId } from "@shared/vasos";
import { QUE_ES, buscarEnDespensa, plantillaNueva } from "@/lib/despensa";
import {
  buscarInsumo,
  copiarCantidades,
  delVaso,
  pendiente,
  sinVaso,
  vasoParaCopiar,
  type Formulario,
  type Plantilla,
} from "@/lib/formulario";
import { normalizar, unidadesDuras } from "@/lib/texto";
import { SECUNDARIO } from "../Dialogo";
import { IconoCerrar, IconoCheck, IconoMas, IconoSinConexion, IconoAviso, IconoVolver } from "../Iconos";
import { Ajuste, Muestra, Teclado } from "./Ajuste";

const INSUMO = "flex h-tamano w-full items-center gap-3 rounded-m bg-superficie px-3.5 text-left text-etiqueta active:bg-pulsado";
const LISTA = "-mx-6 -mb-4 min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-6";

/** Por qué no se ha guardado (pantalla 40). */
export type Aviso = { tipo: "sin-red" } | { tipo: "fallo"; detalle: string };

export function Insumos({
  f,
  recetas,
  cambiar,
  seleccion,
  alElegir,
  alEchar,
  alQuitar,
  escribiendo,
  alEscribir,
  aviso,
  falta,
  partes = "todo",
  primeraCifra = null,
  buscarAlAbrir = false,
}: {
  f: Formulario;
  recetas: readonly Receta[];
  cambiar: (con: (f: Formulario) => Formulario) => void;
  seleccion: string | null;
  alElegir: (clave: string | null) => void;
  alEchar: (p: Plantilla) => void;
  alQuitar: (clave: string) => void;
  /** El teclado propio está abierto. */
  escribiendo: boolean;
  alEscribir: (abierto: boolean) => void;
  aviso: Aviso | null;
  /** Falta al menos un insumo. */
  falta: boolean;
  /**
   * Por debajo de 1240 se reparte: «ajuste» (aviso, ajuste, cantidades por copiar y teclado) y «lista»
   * (buscador e insumos). En la barra, todo junto.
   */
  partes?: "todo" | "ajuste" | "lista";
  /** Cifra tecleada antes de abrir el teclado propio (ordenador). */
  primeraCifra?: string | null;
  /** Celular: la hoja se abre con el buscador enfocado. */
  buscarAlAbrir?: boolean;
}) {
  const [texto, setTexto] = useState("");
  const [creando, setCreando] = useState<string | null>(null);
  const comida = sinVaso(f.categoria);
  const encontrados = useMemo(() => buscarEnDespensa(recetas, comida, texto), [recetas, comida, texto]);
  const insumo = f.insumos.find((i) => i.clave === seleccion);
  const buscado = texto.trim();
  const exacto = encontrados.some((i) => normalizar(i.nombre) === normalizar(buscado));

  const echar = (p: Plantilla) => {
    setTexto("");
    setCreando(null);
    (document.activeElement as HTMLElement | null)?.blur();
    alEchar(p);
  };

  if (creando !== null && partes !== "ajuste")
    return (
      <InsumoNuevo nombre={creando} alCambiar={setCreando} alVolver={() => setCreando(null)} alElegir={echar} />
    );

  const desde = insumo ? null : vasoParaCopiar(f);
  const faltanAqui = f.vasos.length > 1 && desde !== null && f.insumos.some((i) => pendiente(i, f.vista));

  const conAjuste = partes !== "lista";
  const conLista = partes !== "ajuste";
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {!conAjuste ? null : aviso ? (
        <NoGuardada aviso={aviso} />
      ) : insumo ? (
        <Ajuste
          // Al pasar a otro insumo o a otro vaso, empieza de cero.
          key={`${insumo.clave}/${f.vista}`}
          f={f}
          insumo={insumo}
          recetas={recetas}
          cambiar={cambiar}
          alQuitar={() => alQuitar(insumo.clave)}
          escribiendo={escribiendo}
          alEscribir={() => alEscribir(!escribiendo)}
        />
      ) : (
        faltanAqui && <FaltanCantidades f={f} desde={desde} alCopiar={() => cambiar((x) => copiarCantidades(x, desde))} />
      )}

      {insumo && escribiendo && !aviso && conAjuste ? (
        <Teclado
          key={`teclado/${insumo.clave}/${f.vista}`}
          f={f}
          insumo={insumo}
          cambiar={cambiar}
          primeraCifra={primeraCifra}
        />
      ) : !conLista ? null : (
        <>
          <div className="relative shrink-0">
            <label htmlFor="f-insumos" className="sr-only">
              Buscar o crear insumo
            </label>
            <input
              id="f-insumos"
              type="text"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              placeholder="Buscar o crear insumo"
              value={texto}
              data-enfocar={buscarAlAbrir || undefined}
              // Con el teclado de Android solo caben el buscador y los resultados: el ajuste se aparta.
              onFocus={() => partes === "todo" && alElegir(null)}
              onChange={(e) => setTexto(e.target.value)}
              // Enter echa el primero que se ve, o crea el insumo si no hay ninguno.
              onKeyDown={(e) => {
                if (e.key !== "Enter" || !buscado) return;
                e.preventDefault();
                if (encontrados[0]) echar(encontrados[0]);
                else if (comida) echar(plantillaNueva(buscado, QUE_ES[12]));
                else setCreando(buscado);
              }}
              className={`block h-tactil w-full rounded-m bg-superficie pr-14 text-cuerpo chica:h-12 outline-none placeholder:text-acero placeholder:opacity-100 focus:border-2 focus:border-tostado focus:pl-[18px] ${
                falta ? "border-2 border-falta pl-[18px]" : "border border-borde-control pl-[19px]"
              }`}
            />
            {texto && (
              <button
                type="button"
                aria-label="Vaciar el buscador"
                onClick={() => setTexto("")}
                className="absolute top-0 right-0 flex size-tactil items-center justify-center rounded-m active:bg-pulsado"
              >
                <IconoCerrar className="size-6" />
              </button>
            )}
          </div>

          <div className={LISTA}>
            <ul className="grid grid-cols-2 gap-3 min-[1408px]:grid-cols-3">
              {encontrados.map((i) => {
                const puesto = buscarInsumo(f, i);
                return (
                  <li key={i.nombre}>
                    <button type="button" aria-pressed={Boolean(puesto)} onClick={() => echar(i)} className={INSUMO}>
                      <Muestra insumo={i} neutra={comida} />
                      <span className="line-clamp-2 min-w-0 flex-1">{unidadesDuras(i.nombre)}</span>
                      {puesto && <IconoCheck className="-mr-1 size-6 shrink-0" />}
                    </button>
                  </li>
                );
              })}
              {buscado && !exacto && (
                <li className="col-span-2">
                  <button
                    type="button"
                    // En comida no hay capas: no hace falta decir qué es.
                    onClick={() => (comida ? echar(plantillaNueva(buscado, QUE_ES[12])) : setCreando(buscado))}
                    className={INSUMO}
                  >
                    <IconoMas className="size-5 shrink-0" />
                    <span className="truncate">Crear «{buscado}»</span>
                  </button>
                </li>
              )}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}

/** Insumo nuevo (pantalla 36): decir qué es le da el color y lo echa. */
function InsumoNuevo({
  nombre,
  alCambiar,
  alVolver,
  alElegir,
}: {
  nombre: string;
  alCambiar: (nombre: string) => void;
  alVolver: () => void;
  alElegir: (p: Plantilla) => void;
}) {
  const vacio = !nombre.trim();
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-4">
        <button
          type="button"
          aria-label="Volver a los insumos"
          onClick={alVolver}
          className="flex size-tactil items-center justify-center rounded-m bg-control active:bg-pulsado"
        >
          <IconoVolver className="size-6" />
        </button>
        <h2 className="text-insumo">Insumo nuevo</h2>
      </div>
      <input
        aria-label="Nombre del insumo"
        type="text"
        autoComplete="off"
        value={nombre}
        onChange={(e) => alCambiar(e.target.value)}
        className={`mt-4 h-tactil w-full shrink-0 rounded-m border bg-superficie px-[19px] text-cuerpo outline-none focus:border-2 focus:px-[18px] ${vacio ? "border-falta" : "border-borde-control focus:border-tostado"}`}
      />
      <p className="mt-3.5 mb-3.5 text-cuerpo">{vacio ? "Escribe cómo se llama." : "¿Qué es? Al tocarlo, cae en el vaso."}</p>
      <div className={LISTA}>
        <ul className="grid grid-cols-2 gap-x-3 gap-y-2">
          {QUE_ES.map((q) => (
            <li key={q.nombre}>
              <button type="button" aria-disabled={vacio} onClick={() => !vacio && alElegir(plantillaNueva(nombre, q))} className={INSUMO}>
                <Muestra insumo={q} />
                <span className="line-clamp-2">{q.nombre}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Tarjeta({ titulo, icono, className = "", children }: { titulo: string; icono?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`shrink-0 rounded-m bg-superficie p-4 ${className}`}>
      <div className="flex gap-3">
        {icono}
        <h2 className="text-insumo text-pretty">{unidadesDuras(titulo)}</h2>
      </div>
      {children}
    </section>
  );
}

/** Vaso recién añadido (pantalla 37). Las cantidades no se copian solas: es un botón. */
function FaltanCantidades({ f, desde, alCopiar }: { f: Formulario; desde: VasoId; alCopiar: () => void }) {
  const deAqui = vasoPorId(desde)?.servicio === "aqui";
  return (
    <Tarjeta titulo={`Faltan las cantidades ${delVaso(f.vista as VasoId)}`} className="flex min-h-57 flex-col">
      <p className="mt-1 text-cuerpo text-acero">
        Toca cada insumo para poner la suya, o parte de las {deAqui ? "de tomar aquí" : delVaso(desde)} y corrígelas.
      </p>
      <button type="button" onClick={alCopiar} className={`-mx-1 mt-auto -mb-1 h-tactil ${SECUNDARIO}`}>
        Copiar las {delVaso(desde)}
      </button>
    </Tarjeta>
  );
}

function NoGuardada({ aviso }: { aviso: Aviso }) {
  return (
    <div role="alert" className="shrink-0">
      {aviso.tipo === "sin-red" ? (
        <Tarjeta titulo="Sin internet, no se ha guardado" icono={<IconoSinConexion className="mt-0.5 size-6 shrink-0" />} className="min-h-45">
          <p className="mt-8 text-cuerpo text-pretty text-acero">
            Nada se pierde: la bebida queda en esta tablet. Toca Guardar cuando vuelva la conexión.
          </p>
        </Tarjeta>
      ) : (
        <Tarjeta titulo="No se ha guardado" icono={<IconoAviso className="mt-0.5 size-6 shrink-0" />}>
          <p className="mt-3 text-cuerpo text-pretty text-acero">
            Nada se pierde: la bebida queda en esta tablet. Vuelve a intentarlo en un momento.
          </p>
          <p className="mt-2 line-clamp-3 text-secundario text-acero">{aviso.detalle}</p>
        </Tarjeta>
      )}
    </div>
  );
}
