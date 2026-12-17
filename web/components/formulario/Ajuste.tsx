"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Receta, Unidad } from "@shared/tipos";
import { COLOR_CAPA, partesMedida, tonoDe } from "@/lib/capas";
import { usuales } from "@/lib/despensa";
import {
  moverInsumo,
  pasoCantidad,
  ponCantidad,
  ponNoLleva,
  ponSinCifra,
  ponUnidad,
  puedeNoLlevar,
  sinVaso,
  unidadDe,
  vaciarCantidad,
  type Formulario,
  type InsumoF,
} from "@/lib/formulario";
import { capitalizar, formatearCantidad, normalizar } from "@/lib/texto";
import { IconoBajar, IconoBorrar, IconoMas, IconoMenos, IconoQuitar, IconoSubir } from "../Iconos";

/** Muestra de color del insumo: el mismo de su capa. En comida, neutra. */
export function Muestra({ insumo, neutra = false }: { insumo: Pick<InsumoF, "tipo_capa" | "variante">; neutra?: boolean }) {
  const adorno = insumo.tipo_capa === "garnish";
  const tono = tonoDe({ ...insumo, nombre: "", cantidad: null, unidad: null, escala: "fija" });
  return (
    <span
      aria-hidden
      className={`h-7 w-5 shrink-0 rounded-s ${adorno && !neutra ? "border border-borde-control" : ""}`}
      style={{ background: neutra ? "var(--color-linea)" : adorno ? undefined : COLOR_CAPA[tono] }}
    />
  );
}

const CHIP = "h-tactil min-w-14 flex-auto rounded-m px-1.5 text-etiqueta whitespace-nowrap";

function Chip({ puesto, alPulsar, children }: { puesto: boolean; alPulsar: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={puesto}
      onClick={alPulsar}
      className={`${CHIP} border ${
        puesto
          ? "border-tostado bg-tostado text-superficie active:bg-tostado-pulsado"
          : "border-borde-control active:bg-pulsado"
      }`}
    >
      {children}
    </button>
  );
}

const ESPERA_MS = 400;
const REPITE_MS = 80;

/** − y +: un toque, un paso; manteniendo pulsado, se repite. */
function BotonPaso({ etiqueta, alPulsar, children }: { etiqueta: string; alPulsar: () => void; children: ReactNode }) {
  const accion = useRef(alPulsar);
  const reloj = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    accion.current = alPulsar;
  });
  const parar = () => clearTimeout(reloj.current);
  useEffect(() => parar, []);
  return (
    <button
      type="button"
      aria-label={etiqueta}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        accion.current();
        const repetir = () => {
          accion.current();
          reloj.current = setTimeout(repetir, REPITE_MS);
        };
        parar();
        reloj.current = setTimeout(repetir, ESPERA_MS);
      }}
      onPointerUp={parar}
      onPointerLeave={parar}
      onPointerCancel={parar}
      onContextMenu={(e) => e.preventDefault()}
      // Teclado o lector de pantalla: no hay pointerdown.
      onClick={(e) => e.detail === 0 && accion.current()}
      className="flex size-18 shrink-0 touch-none items-center justify-center rounded-m bg-control active:bg-pulsado"
    >
      {children}
    </button>
  );
}

const SIN_CIFRA: [string, string][] = [
  ["Alargar", "alargar"],
  ["Pizca", "pizca"],
  ["½", "½"],
  ["Sin medida", ""],
];

export function Ajuste({
  f,
  insumo,
  recetas,
  cambiar,
  alQuitar,
  escribiendo,
  alEscribir,
}: {
  f: Formulario;
  insumo: InsumoF;
  recetas: readonly Receta[];
  cambiar: (con: (f: Formulario) => Formulario) => void;
  alQuitar: () => void;
  escribiendo: boolean;
  alEscribir: () => void;
}) {
  const [eligeSinCifra, setEligeSinCifra] = useState(false);
  const comida = sinVaso(f.categoria);
  const espresso = insumo.tipo_capa === "espresso";
  const unidad = unidadDe(insumo, comida);
  const cifra = insumo.sinCifra === null ? insumo.cifras[f.vista] : undefined;
  const { clave } = insumo;
  const opciones = useMemo(
    () => (espresso ? [] : usuales(recetas, { nombre: insumo.nombre }, f.temperatura, f.vista)),
    [recetas, insumo.nombre, f.temperatura, f.vista, espresso],
  );
  const noLleva = puedeNoLlevar(f, insumo) && (
    <Chip puesto={cifra === null} alPulsar={() => cambiar((x) => ponNoLleva(x, clave))}>
      No lleva
    </Chip>
  );
  const poner = (cantidad: number, u: Unidad) => {
    setEligeSinCifra(false);
    cambiar((x) => ponCantidad(x, clave, cantidad, u));
  };
  // Con el botón pulsado, cada paso parte de lo que haya en ese momento.
  const paso = (hacia: 1 | -1) => {
    setEligeSinCifra(false);
    cambiar((x) => {
      const i = x.insumos.find((y) => y.clave === clave);
      return i
        ? ponCantidad(x, clave, pasoCantidad(i.sinCifra === null ? i.cifras[x.vista] : null, unidad, hacia), unidad)
        : x;
    });
  };
  // En el vaso, arriba es lo último que entra; en la comida, lo primero de la lista.
  const arriba = comida ? -1 : 1;

  return (
    <section aria-label={`Ajustar ${insumo.nombre}`} className="h-57 shrink-0 rounded-m bg-superficie p-3 ancha:w-96 cel:h-auto">
      <div className="flex h-tactil items-center gap-1 pl-1">
        <Muestra insumo={insumo} neutra={comida} />
        <h2 className="line-clamp-2 min-w-0 flex-1 pl-2 text-insumo leading-6">{insumo.nombre}</h2>
        {(
          [
            ["Subir", IconoSubir, () => cambiar((x) => moverInsumo(x, clave, arriba))],
            ["Bajar", IconoBajar, () => cambiar((x) => moverInsumo(x, clave, arriba === 1 ? -1 : 1))],
            ["Quitar", IconoQuitar, alQuitar],
          ] as const
        ).map(([nombre, Icono, accion]) => (
          <button
            key={nombre}
            type="button"
            aria-label={`${nombre} ${insumo.nombre}`}
            onClick={accion}
            className="-mr-0.5 flex size-tactil shrink-0 items-center justify-center rounded-m bg-control active:bg-pulsado first-of-type:ml-1"
          >
            <Icono className="size-6" />
          </button>
        ))}
      </div>

      {espresso ? (
        <>
          <div className="mt-3 flex gap-2">
            {([1, 2] as const).map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={cifra === n}
                onClick={() => poner(n, "shot")}
                className={`h-tamano flex-1 rounded-m border text-etiqueta ${
                  cifra === n
                    ? "border-tostado bg-tostado text-superficie active:bg-tostado-pulsado"
                    : "border-borde-control active:bg-pulsado"
                }`}
              >
                {n === 1 ? "Sencillo" : "Doble"}
              </button>
            ))}
          </div>
          <div className="mt-4 flex gap-2 [&>*]:w-28 [&>*]:flex-none">
            <Chip puesto={insumo.sinCifra === ""} alPulsar={() => cambiar((x) => ponSinCifra(x, clave, ""))}>
              Sin medida
            </Chip>
            {noLleva}
          </div>
        </>
      ) : (
        <>
          <div className="mt-2 flex items-center justify-between gap-2">
            <BotonPaso etiqueta="Menos" alPulsar={() => paso(-1)}>
              <IconoMenos className="size-7" />
            </BotonPaso>
            <button
              type="button"
              aria-expanded={escribiendo}
              aria-label={`${leerEnVoz(insumo, cifra, unidad)}. Escribir la cantidad`}
              onClick={alEscribir}
              className={`flex h-18 min-w-0 flex-1 flex-col items-center justify-center rounded-m active:bg-pulsado ${escribiendo ? "outline-2 outline-borde-control" : ""}`}
            >
              <Valor insumo={insumo} cifra={cifra} varios={f.vasos.length > 1} />
            </button>
            <BotonPaso etiqueta="Más" alPulsar={() => paso(1)}>
              <IconoMas className="size-7" />
            </BotonPaso>
          </div>
          <div className="mt-3 flex gap-2">
            {eligeSinCifra || insumo.sinCifra !== null ? (
              SIN_CIFRA.map(([nombre, texto]) => (
                <Chip
                  key={nombre}
                  puesto={insumo.sinCifra !== null && normalizar(insumo.sinCifra) === texto}
                  alPulsar={() => cambiar((x) => ponSinCifra(x, clave, texto))}
                >
                  {nombre}
                </Chip>
              ))
            ) : (
              <>
                {opciones.slice(0, noLleva ? 2 : 3).map((o) => (
                  <Chip
                    key={`${o.cantidad}${o.unidad}`}
                    puesto={cifra === o.cantidad && insumo.unidad === o.unidad}
                    alPulsar={() => poner(o.cantidad, o.unidad)}
                  >
                    {formatearCantidad(o.cantidad, o.unidad)}
                    {o.unidad !== "pza" && ` ${partesMedida(o.cantidad, o.unidad).unidad}`}
                  </Chip>
                ))}
                <Chip puesto={false} alPulsar={() => setEligeSinCifra(true)}>
                  Sin cifra
                </Chip>
                {noLleva}
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function leerEnVoz(i: InsumoF, cifra: number | null | undefined, unidad: Unidad): string {
  if (i.sinCifra !== null) return i.sinCifra || "Sin medida";
  if (cifra === null) return "No lleva";
  if (cifra === undefined) return "Sin cantidad";
  const p = partesMedida(cifra, unidad);
  return `${p.cifra} ${p.unidad}`;
}

function Valor({ insumo, cifra, varios }: { insumo: InsumoF; cifra: number | null | undefined; varios: boolean }) {
  if (insumo.sinCifra !== null)
    return (
      <>
        <span className={insumo.sinCifra.length > 9 ? "text-etiqueta" : "text-medida leading-9"}>
          {capitalizar(insumo.sinCifra) || "Sin medida"}
        </span>
        {varios && <span className="text-secundario text-acero">en todos los vasos</span>}
      </>
    );
  if (cifra === null) return <span className="text-marca font-medium text-acero">No lleva</span>;
  if (cifra === undefined || !insumo.unidad) return <span className="text-marca font-normal text-acero">¿Cuánto?</span>;
  const p = partesMedida(cifra, insumo.unidad);
  return (
    <span className="flex items-baseline gap-2.5">
      <span className="text-cantidad-grande">{p.cifra}</span>
      <span className="text-insumo font-normal text-acero">{p.unidad}</span>
    </span>
  );
}

/* ─────────────── Teclado propio (pantalla 34) ─────────────── */

const PRINCIPALES: [Unidad, string][] = [
  ["ml", "ml"],
  ["g", "g"],
  ["pza", "piezas"],
];
const MAS_UNIDADES: [Unidad, string][] = [
  ["sobre", "sobres"],
  ["lata", "latas"],
  ["rodaja", "rodajas"],
  ["diente", "dientes"],
  ["gotas", "gotas"],
  ["oz", "oz"],
];
const MAX_CIFRAS = 4;

/** Para no abrir el de Android, que tapa el vaso. La capa sube con cada número. */
export function Teclado({
  f,
  insumo,
  cambiar,
  primeraCifra = null,
}: {
  f: Formulario;
  insumo: InsumoF;
  cambiar: (con: (f: Formulario) => Formulario) => void;
  /** La cifra que abrió el teclado, tecleada en el ordenador. */
  primeraCifra?: string | null;
}) {
  const unidad = unidadDe(insumo, sinVaso(f.categoria));
  /** null = aún no se ha tocado: el primer número sustituye a lo que había. */
  const [escrito, setEscrito] = useState<{ entero: string; medio: boolean } | null>(null);
  const [masUnidades, setMasUnidades] = useState(false);
  const { clave } = insumo;
  const otra = MAS_UNIDADES.find(([u]) => u === unidad);

  // Lo escrito también en una ref: al teclear rápido, la tecla siguiente llega antes de volver a pintar.
  const escritoAhora = useRef(escrito);
  const poner = (entero: string, medio: boolean) => {
    escritoAhora.current = { entero, medio };
    setEscrito({ entero, medio });
    const n = Number(entero || 0) + (medio ? 0.5 : 0);
    cambiar((x) => (n > 0 ? ponCantidad(x, clave, n, unidad) : vaciarCantidad(x, clave)));
  };
  const cifra = (d: string) => {
    const ya = escritoAhora.current;
    const entero = ya?.entero ?? "";
    if (entero.length < MAX_CIFRAS) poner(`${entero}${d}`.replace(/^0+/, ""), ya?.medio ?? false);
  };
  const borrar = () => {
    const ya = escritoAhora.current;
    if (!ya) return poner("", false);
    if (ya.medio) return poner(ya.entero, false);
    poner(ya.entero.slice(0, -1), false);
  };
  const tecla = "flex h-full max-h-21 w-full items-center justify-center rounded-m bg-control text-parametro font-medium active:bg-pulsado";
  // En el ordenador, las cifras del teclado físico escriben aquí.
  const medio = () => poner(escritoAhora.current?.entero ?? "", true);
  const teclas = useRef({ cifra, borrar, medio });
  useEffect(() => {
    teclas.current = { cifra, borrar, medio };
  });
  // Una sola vez por teclado: en desarrollo, React monta los efectos dos veces y la ref se conserva.
  const cifraPuesta = useRef(false);
  useEffect(() => {
    if (primeraCifra && !cifraPuesta.current) {
      cifraPuesta.current = true;
      teclas.current.cifra(primeraCifra);
    }
    const alTeclear = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea") || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^\d$/.test(e.key)) teclas.current.cifra(e.key);
      else if (e.key === "Backspace") teclas.current.borrar();
      else if (e.key === "," || e.key === ".") teclas.current.medio();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [primeraCifra]);
  const elegirUnidad = (u: Unidad) => {
    setMasUnidades(false);
    cambiar((x) => ponUnidad(x, clave, u));
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div role="group" aria-label="Unidad" className="flex gap-2">
        {PRINCIPALES.map(([u, nombre]) => (
          <Chip key={u} puesto={u === unidad && !masUnidades} alPulsar={() => elegirUnidad(u)}>
            {nombre}
          </Chip>
        ))}
        <Chip puesto={Boolean(otra) || masUnidades} alPulsar={() => setMasUnidades((v) => !v)}>
          {otra && !masUnidades ? otra[1] : "Más"}
        </Chip>
      </div>
      {masUnidades ? (
        <div className="mt-4 grid grid-cols-2 gap-3">
          {MAS_UNIDADES.map(([u, nombre]) => (
            <button
              key={u}
              type="button"
              aria-pressed={u === unidad}
              onClick={() => elegirUnidad(u)}
              className={`h-tamano rounded-m text-etiqueta ${u === unidad ? "bg-tostado text-superficie" : "bg-control active:bg-pulsado"}`}
            >
              {nombre}
            </button>
          ))}
        </div>
      ) : (
        <div className="mt-4 grid min-h-0 flex-1 auto-rows-[minmax(56px,84px)] grid-cols-3 gap-3 cel:mt-3 cel:auto-rows-[48px] cel:gap-2">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
            <button key={d} type="button" onClick={() => cifra(d)} className={tecla}>
              {d}
            </button>
          ))}
          <button type="button" aria-label="Y medio" onClick={medio} className={tecla}>
            ½
          </button>
          <button type="button" onClick={() => cifra("0")} className={tecla}>
            0
          </button>
          <button type="button" aria-label="Borrar" onClick={borrar} className={tecla}>
            <IconoBorrar className="size-6" />
          </button>
        </div>
      )}
    </div>
  );
}
