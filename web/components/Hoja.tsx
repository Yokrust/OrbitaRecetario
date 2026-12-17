"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { IconoCerrar } from "./Iconos";

/**
 * Hoja que sale desde abajo (celular) o desde la izquierda (horizontal baja), design/v4. Es un
 * <dialog> modal: Escape y el botón Atrás la cierran, y fuera de ella no se puede tocar nada.
 */
export function Hoja({
  titulo,
  lado,
  alCerrar,
  children,
  className = "",
  conCerrar = false,
}: {
  titulo: string;
  lado: "abajo" | "izquierda";
  alCerrar: () => void;
  children: ReactNode;
  className?: string;
  /** Botón de cerrar junto al título. Sin él, se cierra tocando fuera. */
  conCerrar?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  /** El toque empezó en el velo: solo así se cierra al soltar (no al arrastrar desde dentro). */
  const enVelo = useRef(false);
  const fuera = (e: { clientX: number; clientY: number }) => {
    const r = ref.current!.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  useEffect(() => {
    const el = ref.current!;
    if (!el.open) el.showModal();
    // showModal enfoca el primer botón: lo que pide foco al abrir (el buscador) va después.
    el.querySelector<HTMLElement>("[data-enfocar]")?.focus();
    return () => el.close();
  }, []);
  const sitio =
    lado === "abajo"
      ? "inset-x-0 top-auto bottom-0 max-h-[calc(100dvh-64px)] w-full max-w-none rounded-t-[20px] pb-[env(safe-area-inset-bottom)]"
      : "inset-y-0 right-auto left-0 h-dvh max-h-none w-80 rounded-r-[20px] pl-[env(safe-area-inset-left)]";
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        alCerrar();
      }}
      // Tocar el velo la cierra. El velo es el propio <dialog>, pero también lo son la franja del asa y los
      // márgenes: cuenta solo lo que cae fuera de su caja, y solo si el toque empezó ahí.
      onPointerDown={(e) => {
        enVelo.current = e.target === e.currentTarget && fuera(e);
      }}
      onClick={(e) => {
        if (enVelo.current && e.target === e.currentTarget && fuera(e)) alCerrar();
        enVelo.current = false;
      }}
      className={`hoja fixed m-0 flex flex-col overflow-hidden bg-superficie p-0 text-tostado backdrop:bg-velo ${sitio} ${className}`}
    >
      {lado === "abajo" && <span aria-hidden className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-borde-control" />}
      <div className="flex shrink-0 items-center justify-between px-4 pt-4 pb-2">
        <h2 id={id} className="text-titulo">
          {titulo}
        </h2>
        {conCerrar && (
          <button
            type="button"
            aria-label="Cerrar"
            onClick={alCerrar}
            className="flex size-12 items-center justify-center rounded-m bg-control active:bg-pulsado"
          >
            <IconoCerrar className="size-6" />
          </button>
        )}
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">{children}</div>
    </dialog>
  );
}
