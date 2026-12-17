"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Receta } from "@shared/tipos";

/** Fotos que ya fallaron en esta sesión: al abrir la ficha no se reserva un hueco que luego desaparece. */
const fallidas = new Set<string>();

if (typeof window !== "undefined") {
  // Sin red fallan todas las que no estén guardadas: al volver, otra oportunidad.
  window.addEventListener("online", () => fallidas.clear());
}

/**
 * Foto del resultado montado, recortada al marco que da `className`. Si la receta no
 * tiene foto o no carga, se muestra `alternativa` (en la ficha, nada: el vaso ya está
 * en el montaje).
 */
export function FotoReceta({
  receta,
  className = "",
  prioridad = false,
  alternativa = null,
}: {
  receta: Receta;
  className?: string;
  prioridad?: boolean;
  alternativa?: ReactNode;
}) {
  const [fallo, setFallo] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  const url = receta.foto_url;

  useEffect(() => {
    const el = img.current;
    // El error puede ocurrir antes de hidratar: React no lo vería con onError.
    if (fallidas.has(url) || (el && el.complete && el.naturalWidth === 0)) {
      fallidas.add(url);
      setFallo(true);
    }
  }, [url]);

  if (url === "" || fallo) return alternativa;
  return (
    // El velo (20 % del fondo) evita que el fondo claro de las fotos deslumbre.
    <span
      className={`relative block overflow-hidden bg-linea/60 after:absolute after:inset-0 after:bg-velo-foto ${className}`}
    >
      {/* Foto local o del bucket público: <img> simple para que funcione igual sin conexión. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={img}
        src={url}
        alt=""
        loading={prioridad ? "eager" : "lazy"}
        decoding="async"
        onError={() => {
          fallidas.add(url);
          setFallo(true);
        }}
        className="h-full w-full object-cover"
      />
    </span>
  );
}
