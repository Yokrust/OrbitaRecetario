"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import type { Receta } from "@shared/tipos";
import type { VasoId } from "@shared/vasos";
import { dejarAviso } from "@/lib/aviso";
import { NUEVA, leerBorrador } from "@/lib/borrador";
import { useRecetas } from "@/lib/estado";
import { abrirEnVaso, formularioDe, formularioNuevo } from "@/lib/formulario";
import { avisoEliminada } from "./Eliminar";
import { Ficha } from "./Ficha";
import { Formulario } from "./formulario/Formulario";

/**
 * /nueva y /editar?receta=slug. Van sin la receta en la ruta porque la app se publica como
 * archivos: una página por receta no existiría para las creadas después.
 *
 * Al guardar, la dirección pasa a ser la de la ficha sin recargar (`replaceState`), y aquí mismo
 * se enseña: así sigue valiendo sin internet y con una receta recién creada.
 */
export function RutaFormulario({ modo }: { modo: "nueva" | "editar" }) {
  const ficha = usePathname().match(/^\/receta\/([a-z0-9-]+)\/?$/)?.[1];
  if (ficha) return <Ficha slug={ficha} />;
  return <Suspense fallback={<Cargando />}>{modo === "nueva" ? <Nueva /> : <Editar />}</Suspense>;
}

const GUARDADA = "Guardada. Ya está en todas las tablets.";

function useSalidas() {
  return (receta: Receta, vaso: VasoId | null, conAviso: boolean) => {
    if (conAviso) dejarAviso({ slug: receta.slug, texto: GUARDADA, vaso: vaso ?? undefined });
    window.history.replaceState(null, "", `/receta/${receta.slug}`);
  };
}

function useVolver() {
  const router = useRouter();
  return () => (window.history.length > 1 ? router.back() : router.replace("/"));
}

function Nueva() {
  const { recetas } = useRecetas();
  // La copia local se lee en el navegador; hasta entonces no hay ni recetas ni borrador.
  if (!recetas) return <Cargando />;
  return <FormularioNuevo />;
}

function FormularioNuevo() {
  const router = useRouter();
  const volver = useVolver();
  const aFicha = useSalidas();
  const [inicial] = useState(() => leerBorrador(NUEVA)?.formulario ?? formularioNuevo());
  return (
    <Formulario
      inicial={inicial}
      alSalir={volver}
      alGuardar={(r, vaso) => aFicha(r, vaso, true)}
      alEditarOtra={(r) => router.replace(`/editar?receta=${r.slug}`)}
      alVerOtra={(r) => aFicha(r, null, false)}
      alOcultar={() => router.replace("/")}
    />
  );
}

function Editar() {
  const { recetas, todas } = useRecetas();
  const slug = useSearchParams().get("receta");
  if (!recetas) return <Cargando />;
  const receta = todas.find((r) => r.slug === slug);
  // La ficha ya sabe decir que una receta no está.
  if (!receta) return <Ficha slug={slug ?? ""} />;
  return <FormularioEditar key={receta.id} receta={receta} />;
}

function FormularioEditar({ receta }: { receta: Receta }) {
  const router = useRouter();
  const parametros = useSearchParams();
  const desdeFicha = parametros.get("de") === "ficha";
  const volver = useVolver();
  const aFicha = useSalidas();
  // «Poner cantidades» en la ficha lleva derecho al vaso al que le faltan.
  const [inicial] = useState(() =>
    abrirEnVaso(leerBorrador(receta.id)?.formulario ?? formularioDe(receta), parametros.get("vaso")),
  );
  // Si se venía de la ficha se vuelve a ella: si no, quedaría dos veces en el historial.
  const aSuFicha = (r: Receta, vaso: VasoId | null, conAviso: boolean) => {
    if (!desdeFicha || window.history.length <= 1) return aFicha(r, vaso, conAviso);
    if (conAviso) dejarAviso({ slug: r.slug, texto: GUARDADA, vaso: vaso ?? undefined });
    router.back();
  };
  return (
    <Formulario
      inicial={inicial}
      alSalir={volver}
      // Sin cambios no se ha escrito nada: se vuelve sin decir que se ha guardado.
      alGuardar={(r, vaso) => aSuFicha(r, vaso, r !== inicial.receta)}
      alEditarOtra={(r) => router.replace(`/editar?receta=${r.slug}`)}
      alVerOtra={(r) => aSuFicha(r, null, false)}
      alOcultar={(r) => {
        avisoEliminada(r);
        router.replace("/");
      }}
    />
  );
}

function Cargando() {
  return (
    <div aria-busy className="fixed inset-0 bg-superficie">
      <span className="sr-only">Cargando</span>
      <div className="absolute top-0 right-0 bottom-0 w-108 bg-porcelana" />
    </div>
  );
}
