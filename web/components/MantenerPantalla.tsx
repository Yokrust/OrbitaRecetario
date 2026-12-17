"use client";

import { useEffect } from "react";

/** Wake Lock: la pantalla no se apaga mientras la ficha está abierta. */
export function MantenerPantalla() {
  useEffect(() => {
    if (!("wakeLock" in navigator)) return;
    let bloqueo: WakeLockSentinel | null = null;
    let activo = true;

    const pedir = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        bloqueo = await navigator.wakeLock.request("screen");
        if (!activo) bloqueo.release();
      } catch {
        // Sin permiso o batería baja: la ficha funciona igual.
      }
    };
    // El sistema suelta el bloqueo al ocultar la pestaña: se vuelve a pedir al volver.
    const alCambiarVisibilidad = () => {
      if (document.visibilityState === "visible") pedir();
    };

    pedir();
    document.addEventListener("visibilitychange", alCambiarVisibilidad);
    return () => {
      activo = false;
      document.removeEventListener("visibilitychange", alCambiarVisibilidad);
      bloqueo?.release().catch(() => {});
    };
  }, []);
  return null;
}
