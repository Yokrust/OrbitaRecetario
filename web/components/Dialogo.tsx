"use client";

import { useEffect, useId, useRef, type CSSProperties, type ReactNode } from "react";

/** Botón de los avisos y del formulario: primario en `tostado`, secundario con borde. */
export const PRIMARIO =
  "rounded-m border border-tostado bg-tostado text-etiqueta text-superficie active:border-tostado-pulsado active:bg-tostado-pulsado";
export const SECUNDARIO = "rounded-m border border-borde-control text-etiqueta active:bg-pulsado";

/**
 * Aviso que pide una decisión (Figma v3: pantallas 29, 30, 49 y 50). `arriba` es su sitio en la
 * pantalla: el del código va a 44 para que el teclado de Android, que tapa desde 400, no lo cubra.
 */
export function Dialogo({
  titulo,
  arriba,
  alCerrar,
  children,
}: {
  titulo: string;
  arriba: number;
  /** Escape o el botón Atrás de Android. */
  alCerrar: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const el = ref.current!;
    if (!el.open) el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        alCerrar();
      }}
      // A 800 de alto, donde dice el diseño; en pantallas más bajas, en proporción. Por debajo de 1240
      // (v4): arriba en celular y en horizontal baja, para que el teclado no lo tape; centrado en tablet.
      className="fixed inset-x-0 top-(--arriba) bottom-auto mx-auto w-140 max-w-[calc(100%-32px)] rounded-m bg-control p-7 text-tostado backdrop:bg-velo cel:top-[calc(40px+env(safe-area-inset-top))] cel:p-5 vertical:top-1/2 vertical:-translate-y-1/2 horizontal:top-1/2 horizontal:-translate-y-1/2 baja:top-4 baja:max-h-[calc(100dvh-32px)] baja:overflow-y-auto baja:p-5"
      style={{ "--arriba": `min(${arriba}px, ${arriba / 8}dvh)` } as CSSProperties}
    >
      <h2 id={id} className="text-marca font-medium">
        {titulo}
      </h2>
      {children}
    </dialog>
  );
}

/** Los dos botones de abajo: a la izquierda el secundario, a la derecha el que se recomienda. */
export function Botones({ children }: { children: ReactNode }) {
  return <div className="mt-11 flex flex-wrap justify-between gap-4 cel:mt-6 cel:flex-nowrap cel:gap-3 cel:[&>*]:flex-1 cel:[&>*]:px-2">{children}</div>;
}
