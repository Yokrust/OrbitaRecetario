"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState, type ReactNode } from "react";
import type { Receta } from "@shared/tipos";
import type { VasoId } from "@shared/vasos";
import { NUEVA, borrarBorrador, leerBorrador, type Borrador } from "@/lib/borrador";
import { entrar, tieneCodigo, type Entrada } from "@/lib/equipo";
import { SIN_VASO, gruposEnVista } from "@/lib/formulario";
import { dibujoDe } from "@/lib/forma";
import { cuandoFue } from "@/lib/texto";
import { Dialogo, PRIMARIO, SECUNDARIO } from "./Dialogo";
import { VasoQuieto } from "./VasoReal";

const ERROR_CODIGO: Record<Exclude<Entrada, "ok">, string> = {
  mal: "Ese código no es. Revísalo y vuelve a intentarlo.",
  "sin-red": "Hace falta internet para entrar la primera vez.",
  "sin-permiso": "El código es correcto, pero el equipo aún no tiene permiso para editar. Falta darlo de alta en Supabase.",
  espera: "Demasiados intentos. Espera un minuto y vuelve a intentarlo.",
};

/** Código del equipo (pantalla 29). Se pone una vez en cada tablet. */
export function DialogoCodigo({
  alEntrar,
  alCancelar,
  caducado = false,
}: {
  alEntrar: () => void;
  alCancelar: () => void;
  /** Se vuelve a pedir al guardar, con la receta a medias. */
  caducado?: boolean;
}) {
  const [codigo, setCodigo] = useState("");
  const [visible, setVisible] = useState(false);
  const [probando, setProbando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <Dialogo titulo="Código del equipo" arriba={44} alCerrar={alCancelar}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (probando || !codigo.trim()) return;
          setProbando(true);
          const r = await entrar(codigo);
          setProbando(false);
          if (r === "ok") return alEntrar();
          setError(r === "sin-red" && caducado ? "Sin internet no se puede comprobar el código." : ERROR_CODIGO[r]);
        }}
      >
        <p className="mt-3.5 text-cuerpo text-acero">
          {caducado
            ? "Hay que volver a ponerlo en esta tablet para guardar. Lo que llevas no se pierde."
            : "Se pone una sola vez en esta tablet. Para ver las recetas no hace falta."}
        </p>
        <div className="mt-4 flex gap-3">
          <label className="sr-only" htmlFor="codigo">
            Código del equipo
          </label>
          <input
            id="codigo"
            type={visible ? "text" : "password"}
            autoFocus
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            value={codigo}
            aria-invalid={error !== null}
            aria-describedby="codigo-error"
            onChange={(e) => {
              setCodigo(e.target.value);
              setError(null);
            }}
            className={`h-tactil min-w-0 flex-1 rounded-m border-2 chica:h-12 bg-superficie px-[18px] text-cuerpo outline-none ${error ? "border-falta" : "border-tostado"}`}
          />
          <button type="button" onClick={() => setVisible((v) => !v)} className={`h-tactil w-28 chica:h-12 cel:w-24 ${SECUNDARIO}`}>
            {visible ? "Ocultar" : "Mostrar"}
          </button>
        </div>
        <p id="codigo-error" role="alert" className="mt-1 min-h-6 text-secundario text-falta">
          {error}
        </p>
        <div className="flex justify-between">
          <button type="button" onClick={alCancelar} className={`h-tactil w-35 chica:h-12 cel:w-[calc(50%-6px)] ${SECUNDARIO}`}>
            Cancelar
          </button>
          <button type="submit" aria-disabled={probando} className={`h-tactil w-35 chica:h-12 cel:w-[calc(50%-6px)] ${PRIMARIO}`}>
            {probando ? "Entrando…" : "Entrar"}
          </button>
        </div>
      </form>
    </Dialogo>
  );
}

/** Bebida a medias (pantalla 30). */
function DialogoBorrador({
  borrador: { formulario: f, guardadoEn },
  alEmpezar,
  alSeguir,
  alCerrar,
}: {
  borrador: Borrador;
  alEmpezar: () => void;
  alSeguir: () => void;
  alCerrar: () => void;
}) {
  const n = f.insumos.length;
  const vaso = f.vista === SIN_VASO ? null : dibujoDe(f.vista) && f.vista;
  return (
    <Dialogo titulo="Tienes una bebida a medias" arriba={160} alCerrar={alCerrar}>
      <div className="mt-10 flex min-h-42 items-center gap-7 cel:mt-5 cel:gap-4">
        {vaso && (
          <span className="flex w-44 shrink-0 justify-center cel:w-24 cel:[&>svg]:max-w-24 cel:[&>svg]:h-auto">
            <VasoQuieto
              id={vaso}
              grupos={gruposEnVista(f).map((g) => g.opciones)}
              escala={Math.min(164 / dibujoDe(vaso)!.caja.alto, 168 / dibujoDe(vaso)!.caja.ancho)}
            />
          </span>
        )}
        <div className="min-w-0">
          <p className="text-insumo text-balance">{f.nombre.trim() || "Sin nombre todavía"}</p>
          <p className="mt-1.5 text-cuerpo text-acero">
            {n === 1 ? "1 insumo" : `${n} insumos`}. Guardada en esta tablet {cuandoFue(new Date(guardadoEn))}.
          </p>
        </div>
      </div>
      <div className="mt-7 flex flex-wrap justify-between gap-4 cel:flex-nowrap cel:gap-3">
        <button type="button" onClick={alEmpezar} className={`h-tactil w-50 chica:h-12 cel:w-auto cel:flex-1 ${SECUNDARIO}`}>
          Empezar de cero
        </button>
        <button type="button" autoFocus onClick={alSeguir} className={`h-tactil w-50 chica:h-12 cel:w-auto cel:flex-1 ${PRIMARIO}`}>
          Seguir con ella
        </button>
      </div>
    </Dialogo>
  );
}

/**
 * Antes de añadir o editar: el código si esta tablet aún no lo tiene y, si quedó algo a medias,
 * qué hacer con ello. `abrir(null)` es una receta nueva. `vaso`: el que se quiere completar al editar.
 */
export function usePuerta(vaso?: VasoId): { abrir: (receta: Receta | null) => void; puerta: ReactNode } {
  const router = useRouter();
  const [destino, setDestino] = useState<{ receta: Receta | null; borrador: Borrador | null } | null>(null);

  const ir = useCallback(
    (receta: Receta | null) => {
      setDestino(null);
      router.push(receta ? `/editar?receta=${receta.slug}&de=ficha${vaso ? `&vaso=${vaso}` : ""}` : "/nueva");
    },
    [router, vaso],
  );
  const seguir = useCallback(
    (receta: Receta | null) => {
      const borrador = leerBorrador(receta?.id ?? NUEVA);
      if (borrador) setDestino({ receta, borrador });
      else ir(receta);
    },
    [ir],
  );
  const abrir = useCallback(
    (receta: Receta | null) => (tieneCodigo() ? seguir(receta) : setDestino({ receta, borrador: null })),
    [seguir],
  );

  const cerrar = () => setDestino(null);
  return {
    abrir,
    puerta:
      destino &&
      (destino.borrador ? (
        <DialogoBorrador
          borrador={destino.borrador}
          alCerrar={cerrar}
          alSeguir={() => ir(destino.receta)}
          alEmpezar={() => {
            borrarBorrador(destino.receta?.id ?? NUEVA);
            ir(destino.receta);
          }}
        />
      ) : (
        <DialogoCodigo alCancelar={cerrar} alEntrar={() => seguir(destino.receta)} />
      )),
  };
}
