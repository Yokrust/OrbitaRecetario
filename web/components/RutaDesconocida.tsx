"use client";

import { useSyncExternalStore } from "react";
import { Ficha } from "./Ficha";

const sinSuscripcion = () => () => {};

/**
 * La app se publica como archivos estáticos: una receta creada en Supabase después de
 * publicar no tiene página propia y el servidor responde con esta. El slug se lee de la
 * dirección y la ficha sale de los datos ya sincronizados.
 */
export function RutaDesconocida() {
  const ruta = useSyncExternalStore(
    sinSuscripcion,
    () => window.location.pathname,
    () => "",
  );
  const slug = ruta.match(/^\/receta\/([a-z0-9-]+)\/?$/)?.[1] ?? "";
  return <Ficha slug={slug} />;
}
