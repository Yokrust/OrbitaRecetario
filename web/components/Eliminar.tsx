"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Receta } from "@shared/tipos";
import { dejarAviso } from "@/lib/aviso";
import { borrarBorrador } from "@/lib/borrador";
import { clienteEquipo, tieneCodigo } from "@/lib/equipo";
import { useRecetas } from "@/lib/estado";
import { mostrar, type Resultado } from "@/lib/guardar";
import { Botones, Dialogo, PRIMARIO, SECUNDARIO } from "./Dialogo";
import { IconoQuitar } from "./Iconos";
import { DialogoCodigo } from "./Puerta";

/** Lo que se dice en el catálogo al eliminar, con «Deshacer». */
export const avisoEliminada = (r: Receta) =>
  dejarAviso({ slug: null, texto: `${r.nombre}, eliminada.`, ocultada: r.id });

/** Confirmación, en la ficha y en el formulario. */
export function DialogoEliminar({
  nombre,
  ocupado = false,
  error = null,
  alCancelar,
  alEliminar,
}: {
  nombre: string;
  ocupado?: boolean;
  error?: string | null;
  alCancelar: () => void;
  alEliminar: () => void;
}) {
  return (
    <Dialogo titulo={`¿Eliminar ${nombre}?`} arriba={220} alCerrar={alCancelar}>
      <p className="mt-3.5 text-cuerpo text-acero">Se quita de todas las tablets.</p>
      <p role="alert" className="mt-2 text-secundario text-falta empty:hidden">
        {error}
      </p>
      <Botones>
        <button type="button" autoFocus onClick={alCancelar} className={`h-tactil px-6 ${SECUNDARIO}`}>
          Cancelar
        </button>
        <button type="button" aria-disabled={ocupado} onClick={alEliminar} className={`h-tactil w-40 px-6 ${PRIMARIO}`}>
          {ocupado ? "Eliminando…" : "Eliminar"}
        </button>
      </Botones>
    </Dialogo>
  );
}

const ERROR: Record<Exclude<Resultado["tipo"], "guardada" | "codigo">, string> = {
  "sin-red": "Sin internet no se puede eliminar. Vuelve a intentarlo cuando haya conexión.",
  fallo: "No se ha podido eliminar. Vuelve a intentarlo.",
  repetida: "No se ha podido eliminar. Vuelve a intentarlo.",
  cambio: "Otra tablet acaba de cambiar esta receta. Cancela para verla, o elimínala igualmente.",
};

/**
 * Junto a Editar. La receta se oculta (`activa = false`), no se borra de la base: si fue un error,
 * se puede recuperar.
 */
export function BotonEliminar({ receta }: { receta: Receta }) {
  const router = useRouter();
  const { aplicar } = useRecetas();
  const [paso, setPaso] = useState<"codigo" | "confirmar" | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const eliminar = async () => {
    if (ocupado) return;
    setOcupado(true);
    setError(null);
    let r: Resultado;
    try {
      r = navigator.onLine ? await mostrar(await clienteEquipo(), receta, false) : { tipo: "sin-red" };
    } catch {
      r = { tipo: "sin-red" };
    }
    setOcupado(false);
    if (r.tipo === "codigo") return setPaso("codigo");
    if (r.tipo !== "guardada") {
      // Con la versión de la otra tablet ya puesta, el segundo intento vale.
      if (r.tipo === "cambio") aplicar(r.receta);
      return setError(ERROR[r.tipo]);
    }
    borrarBorrador(receta.id);
    avisoEliminada(r.receta);
    // Como Volver: con el historial se conserva el sitio en el catálogo.
    if (window.history.length > 1) router.back();
    else router.replace("/");
    aplicar(r.receta);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setPaso(tieneCodigo() ? "confirmar" : "codigo");
        }}
        className="h-tactil shrink-0 rounded-m border border-borde-control px-4 text-etiqueta active:bg-pulsado chica:flex chica:items-center chica:gap-2 cel:h-12 cel:w-full cel:justify-center"
      >
        <IconoQuitar className="hidden size-6 chica:block" />
        Eliminar
      </button>
      {paso === "codigo" && <DialogoCodigo alCancelar={() => setPaso(null)} alEntrar={() => setPaso("confirmar")} />}
      {paso === "confirmar" && (
        <DialogoEliminar
          nombre={receta.nombre}
          ocupado={ocupado}
          error={error}
          alCancelar={() => setPaso(null)}
          alEliminar={() => void eliminar()}
        />
      )}
    </>
  );
}
