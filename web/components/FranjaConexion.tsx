"use client";

import { useEffect, useState } from "react";
import { useRecetas } from "@/lib/estado";
import { horaCorta } from "@/lib/texto";
import { IconoCheck, IconoSinConexion } from "./Iconos";

/**
 * Franja de conexión (Figma 34:113): neutra, 40 dp, sin color de alerta. Al volver la
 * red dice «Conexión recuperada» durante unos segundos.
 */
export function FranjaConexion() {
  const { sinConexion, guardadasEn } = useRecetas();
  const [anterior, setAnterior] = useState(sinConexion);
  const [recuperada, setRecuperada] = useState(false);

  // Detecta el paso de sin conexión a conectado durante el render (patrón de React
  // para derivar estado de un cambio de props, sin efecto).
  if (anterior !== sinConexion) {
    setAnterior(sinConexion);
    setRecuperada(anterior && !sinConexion);
  }

  useEffect(() => {
    if (!recuperada) return;
    const t = setTimeout(() => setRecuperada(false), 4000);
    return () => clearTimeout(t);
  }, [recuperada]);

  if (!sinConexion && !recuperada) return null;
  return (
    <div
      role="status"
      data-franja
      className={`flex h-10 shrink-0 items-center gap-3 px-margen text-secundario font-medium ${
        sinConexion ? "bg-linea" : "bg-superficie"
      }`}
    >
      {sinConexion ? <IconoSinConexion className="size-6 shrink-0" /> : <IconoCheck className="size-6 shrink-0" />}
      {!sinConexion
        ? "Conexión recuperada. Las recetas están al día."
        : guardadasEn
          ? `Sin conexión. Se muestran las recetas guardadas a las ${horaCorta(guardadasEn)}.`
          : "Sin conexión. Se muestran las recetas incluidas en la app."}
    </div>
  );
}
