"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Aviso que se va solo (pantalla 48). Sube 16 dp al entrar. */
export function Toast({
  children,
  ms,
  alIrse,
  className = "",
}: {
  children: ReactNode;
  ms: number;
  alIrse: () => void;
  className?: string;
}) {
  const irse = useRef(alIrse);
  useEffect(() => {
    irse.current = alIrse;
  });
  useEffect(() => {
    const t = setTimeout(() => irse.current(), ms);
    return () => clearTimeout(t);
  }, [ms]);
  return (
    <div
      role="status"
      className={`toast fixed z-20 flex items-center gap-3 rounded-m bg-tostado text-etiqueta text-superficie ${className}`}
    >
      {children}
    </div>
  );
}
