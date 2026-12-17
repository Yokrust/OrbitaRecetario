"use client";

import { useRef, useState, type ReactNode } from "react";
import type { Formulario } from "@/lib/formulario";
import { reducirFoto } from "@/lib/foto";
import { sirveFoto } from "@/lib/insumos";
import { capitalizar, normalizar } from "@/lib/texto";
import { SECUNDARIO } from "../Dialogo";
import { IconoQuitar } from "../Iconos";

/** Los frecuentes. Como se guardan en la base: en minúscula. */
const FRECUENTES = ["leche", "huevo", "gluten", "soya", "cacahuate", "frutos secos"];

const CAMPO =
  "w-full rounded-m border border-borde-control bg-superficie px-[19px] text-cuerpo outline-none placeholder:text-acero placeholder:opacity-100 focus:border-2 focus:border-tostado focus:px-[18px]";

function Bloque({ titulo, para, children }: { titulo: string; para?: string; children: ReactNode }) {
  const Titulo = para ? "label" : "h2";
  return (
    <section>
      <Titulo {...(para ? { htmlFor: para } : {})} className="mb-1.5 block text-secundario font-medium">
        {titulo}
      </Titulo>
      {children}
    </section>
  );
}

/** Más detalles (pantalla 38). Todo es opcional. */
export function Detalles({
  f,
  cambiar,
  alOcultar,
}: {
  f: Formulario;
  cambiar: (con: (f: Formulario) => Formulario) => void;
  /** Solo al editar. */
  alOcultar?: () => void;
}) {
  const caja = useRef<HTMLDivElement>(null);
  // Sitio al final para poder subir cualquier campo. No se quita al salir de él: la lista se
  // movería bajo el dedo y el toque siguiente se perdería.
  const [escribiendo, setEscribiendo] = useState(false);
  const alergenos = [...FRECUENTES, ...f.alergenos.filter((a) => !FRECUENTES.includes(normalizar(a)))];

  return (
    <div
      ref={caja}
      // Con el teclado de Android, que tapa media pantalla, el campo sube al borde de arriba.
      onFocus={(e) => {
        if (!e.target.matches("input[type=text], textarea")) return;
        setEscribiendo(true);
        const campo = e.target;
        requestAnimationFrame(() => {
          const c = caja.current;
          if (c) c.scrollTop += campo.getBoundingClientRect().top - c.getBoundingClientRect().top - 24;
        });
      }}
      className={`-mx-6 -mb-4 flex min-h-0 flex-1 flex-col gap-5.5 overflow-y-auto overscroll-contain px-6 ${escribiendo ? "pb-[60vh]" : "pb-6"}`}
    >
      <Foto f={f} cambiar={cambiar} />

      <Bloque titulo="Adorno" para="d-adorno">
        <input
          id="d-adorno"
          type="text"
          autoComplete="off"
          value={f.garnish}
          placeholder="Canela, rodaja de naranja…"
          onChange={(e) => cambiar((x) => ({ ...x, garnish: e.target.value }))}
          className={`h-tactil ${CAMPO}`}
        />
      </Bloque>

      <Bloque titulo="Hielo" para="d-hielo">
        <div className="flex items-center gap-3">
          <input
            id="d-hielo"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={f.hielo}
            placeholder="Sin dato"
            onChange={(e) => {
              const hielo = e.target.value.replace(/\D/g, "").slice(0, 4);
              cambiar((x) => ({ ...x, hielo }));
            }}
            className={`h-tactil max-w-[186px] ${CAMPO}`}
          />
          <span className="text-cuerpo text-acero">gramos</span>
        </div>
      </Bloque>

      <Bloque titulo="Pasos">
        <ol className="flex flex-col gap-2">
          {f.pasos.map((paso, i) => (
            <li key={i} className="flex gap-2">
              <textarea
                aria-label={`Paso ${i + 1}`}
                rows={1}
                value={paso}
                autoFocus={paso === ""}
                placeholder={`Paso ${i + 1}`}
                onChange={(e) => cambiar((x) => ({ ...x, pasos: x.pasos.map((p, n) => (n === i ? e.target.value : p)) }))}
                className={`field-sizing-content min-h-tactil flex-1 resize-none py-[13px] focus:py-3 ${CAMPO}`}
              />
              <button
                type="button"
                aria-label={`Quitar el paso ${i + 1}`}
                onClick={() => cambiar((x) => ({ ...x, pasos: x.pasos.filter((_, n) => n !== i) }))}
                className="flex size-tactil shrink-0 items-center justify-center rounded-m bg-control active:bg-pulsado"
              >
                <IconoQuitar className="size-6" />
              </button>
            </li>
          ))}
        </ol>
        <button
          type="button"
          onClick={() => cambiar((x) => ({ ...x, pasos: [...x.pasos, ""] }))}
          className={`h-tactil w-full ${SECUNDARIO} ${f.pasos.length ? "mt-2" : ""}`}
        >
          Añadir un paso
        </button>
      </Bloque>

      <Bloque titulo="Notas" para="d-notas">
        <textarea
          id="d-notas"
          rows={1}
          value={f.notas}
          placeholder="Lo que conviene recordar"
          onChange={(e) => cambiar((x) => ({ ...x, notas: e.target.value }))}
          className={`field-sizing-content block min-h-tactil resize-none py-[13px] focus:py-3 ${CAMPO}`}
        />
      </Bloque>

      <Bloque titulo="Lleva">
        <div className="flex flex-wrap gap-2">
          {alergenos.map((a) => {
            const puesto = f.alergenos.some((x) => normalizar(x) === normalizar(a));
            return (
              <button
                key={a}
                type="button"
                aria-pressed={puesto}
                onClick={() =>
                  cambiar((x) => ({
                    ...x,
                    alergenos: puesto ? x.alergenos.filter((y) => normalizar(y) !== normalizar(a)) : [...x.alergenos, a],
                    // Lo ha decidido una persona: la app ya no lo quita sola.
                    alergenosPuestos: x.alergenosPuestos.filter((y) => y !== a),
                  }))
                }
                className={`h-tactil rounded-m border px-4 text-etiqueta ${
                  puesto ? "border-tostado bg-tostado text-superficie" : "border-borde-control active:bg-pulsado"
                }`}
              >
                {capitalizar(a)}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-secundario text-acero">La ficha seguirá diciendo «lista sin revisar».</p>
      </Bloque>

      {alOcultar && (
        <button type="button" onClick={alOcultar} className={`h-tactil w-full shrink-0 ${SECUNDARIO}`}>
          Eliminar receta
        </button>
      )}
    </div>
  );
}

function Foto({ f, cambiar }: Pick<Parameters<typeof Detalles>[0], "f" | "cambiar">) {
  const camara = useRef<HTMLInputElement>(null);
  const archivo = useRef<HTMLInputElement>(null);
  const [error, setError] = useState(false);
  const [abriendo, setAbriendo] = useState(false);
  // Las de ejemplo de bebidas frías no se enseñan en la ficha: aquí tampoco.
  const url = f.foto.nueva ?? (f.receta && f.foto.url === f.receta.foto_url && !sirveFoto(f.receta) ? "" : f.foto.url);

  const elegir = async (lista: FileList | null) => {
    if (!lista?.[0]) return;
    setError(false);
    setAbriendo(true);
    try {
      const nueva = await reducirFoto(lista[0]);
      cambiar((x) => ({ ...x, foto: { url: "", nueva } }));
    } catch {
      setError(true);
    }
    setAbriendo(false);
  };

  return (
    <Bloque titulo="Foto">
      {url && (
        <div className="mb-3 flex items-center gap-3">
          {/* Local, del bucket o recién hecha: <img> simple. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="Foto de la receta" className="h-30 w-24 rounded-m object-cover" />
          <button
            type="button"
            onClick={() => cambiar((x) => ({ ...x, foto: { url: "" } }))}
            className={`h-tactil px-5 ${SECUNDARIO}`}
          >
            Quitar foto
          </button>
        </div>
      )}
      <div className="flex gap-3">
        <button type="button" onClick={() => camara.current?.click()} className={`h-tactil flex-1 ${SECUNDARIO}`}>
          {abriendo ? "Abriendo…" : "Tomar foto"}
        </button>
        <button type="button" onClick={() => archivo.current?.click()} className={`h-tactil flex-1 ${SECUNDARIO}`}>
          Elegir archivo
        </button>
      </div>
      {[
        [camara, "environment"],
        [archivo, undefined],
      ].map(([ref, capture], i) => (
        <input
          key={i}
          ref={ref as typeof camara}
          type="file"
          accept="image/*"
          capture={capture as "environment" | undefined}
          tabIndex={-1}
          aria-hidden
          className="hidden"
          onChange={(e) => {
            void elegir(e.target.files);
            e.target.value = "";
          }}
        />
      ))}
      {error && (
        <p role="alert" className="mt-2 text-secundario text-falta">
          No se ha podido abrir esa foto. Prueba con otra.
        </p>
      )}
    </Bloque>
  );
}
