"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Categoria, Receta, Temperatura } from "@shared/tipos";
import { guardarCopia, leerCopia } from "./cache";
import {
  aplicarCambio,
  cargarDeSupabase,
  fuentePrincipal,
  recetasSeed,
  supabaseConfigurado,
  suscribirCambios,
  visibles,
  type Fuente,
} from "./recetas";

/* ───────────────────────── Recetas ───────────────────────── */

interface EstadoRecetas {
  /** Recetas activas en orden de catálogo; null mientras carga por primera vez. */
  recetas: Receta[] | null;
  /** También las ocultas: al crear, para no repetir dirección. */
  todas: Receta[];
  /** Lo que acaba de guardar esta tablet, sin esperar a que vuelva por Realtime. */
  aplicar: (receta: Receta) => void;
  fuente: Fuente;
  sinConexion: boolean;
  /** Cuándo se guardó la copia local que se está mostrando. */
  guardadasEn: Date | null;
}

const ContextoRecetas = createContext<EstadoRecetas | null>(null);

export function useRecetas(): EstadoRecetas {
  const ctx = useContext(ContextoRecetas);
  if (!ctx) throw new Error("useRecetas fuera de <ProveedorRecetas>");
  return ctx;
}

function avisarServiceWorker(recetas: Receta[]) {
  if (!("serviceWorker" in navigator)) return;
  const urls = [
    "/",
    "/nueva",
    "/editar",
    ...recetas.map((r) => `/receta/${r.slug}`),
    ...recetas.map((r) => r.foto_url).filter(Boolean),
  ];
  navigator.serviceWorker.ready
    .then((reg) => reg.active?.postMessage({ tipo: "precachear", urls }))
    .catch(() => {});
}

/** Espera antes de volver a pedir las recetas si la red falla. */
const REINTENTO_MS = 15_000;

export function ProveedorRecetas({ children }: { children: ReactNode }) {
  // Con el seed hay datos desde el primer render (también en el servidor).
  const [todas, setTodas] = useState<Receta[] | null>(
    supabaseConfigurado ? null : recetasSeed,
  );
  const [fuente, setFuente] = useState<Fuente>(fuentePrincipal);
  const [enLinea, setEnLinea] = useState(true);
  const [falloRed, setFalloRed] = useState(false);
  const [guardadasEn, setGuardadasEn] = useState<Date | null>(null);
  const todasRef = useRef<Receta[] | null>(todas);
  /** Cuántos cambios sueltos han llegado: si entra uno mientras se pide la lista, esa lista ya es vieja. */
  const cambios = useRef(0);

  const reemplazar = useCallback((recetas: Receta[], origen: Fuente, guardar: boolean) => {
    todasRef.current = recetas;
    setTodas(recetas);
    setFuente(origen);
    if (guardar) {
      const copia = guardarCopia(recetas, origen);
      setGuardadasEn(new Date(copia.guardadasEn));
    }
  }, []);

  const aplicar = useCallback(
    (receta: Receta) => {
      cambios.current++;
      reemplazar(aplicarCambio(todasRef.current ?? [], { tipo: "upsert", receta }), fuentePrincipal, true);
    },
    [reemplazar],
  );

  // Arranque: copia local → red. Sin Supabase, el seed empaquetado.
  useEffect(() => {
    const copia = leerCopia();
    const online = navigator.onLine;
    // Sincroniza con el estado real de la red al montar (no existe en el servidor).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEnLinea(online);

    if (!supabaseConfigurado) {
      if (online || !copia) reemplazar(recetasSeed, "seed", true);
      else setGuardadasEn(new Date(copia.guardadasEn));
      return;
    }

    if (copia) {
      reemplazar(copia.recetas, copia.fuente, false);
      setGuardadasEn(new Date(copia.guardadasEn));
    }

    let vivo = true;
    let reintento: ReturnType<typeof setTimeout> | undefined;
    const cargar = (): Promise<void> => {
      clearTimeout(reintento);
      const alPedir = cambios.current;
      return cargarDeSupabase()
        .then((recetas) => {
          if (!vivo) return;
          clearTimeout(reintento);
          setFalloRed(false);
          if (cambios.current !== alPedir) return cargar();
          reemplazar(recetas, "supabase", true);
        })
        .catch(() => {
          if (!vivo) return;
          setFalloRed(true);
          // Sin red y sin copia: el seed empaquetado es mejor que una pantalla vacía.
          if (!todasRef.current) reemplazar(recetasSeed, "seed", false);
          clearTimeout(reintento);
          reintento = setTimeout(cargar, REINTENTO_MS);
        });
    };
    cargar();

    const cancelar = suscribirCambios(
      (cambio) => {
        cambios.current++;
        const actuales = todasRef.current ?? [];
        reemplazar(aplicarCambio(actuales, cambio), "supabase", true);
      },
      // Realtime no reenvía lo que cambió mientras el canal estuvo caído (internet cortado con
      // el wifi encendido, tablet dormida): al (re)conectar se pide la lista completa.
      (conectado) => {
        if (conectado) cargar();
      },
    );
    const alVolver = () => cargar();
    const alMostrar = () => {
      if (document.visibilityState === "visible") cargar();
    };
    window.addEventListener("online", alVolver);
    document.addEventListener("visibilitychange", alMostrar);

    return () => {
      vivo = false;
      clearTimeout(reintento);
      cancelar();
      window.removeEventListener("online", alVolver);
      document.removeEventListener("visibilitychange", alMostrar);
    };
  }, [reemplazar]);

  useEffect(() => {
    const on = () => setEnLinea(true);
    const off = () => setEnLinea(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  const recetas = useMemo(() => (todas ? visibles(todas) : null), [todas]);

  useEffect(() => {
    if (!recetas?.length) return;
    const avisar = () => avisarServiceWorker(recetas);
    avisar();
    // Al actualizarse la app, el service worker nuevo empieza sin fichas guardadas: se le piden a él.
    navigator.serviceWorker?.addEventListener("controllerchange", avisar);
    return () => navigator.serviceWorker?.removeEventListener("controllerchange", avisar);
  }, [recetas]);

  const valor = useMemo<EstadoRecetas>(
    () => ({ recetas, todas: todas ?? [], aplicar, fuente, sinConexion: !enLinea || falloRed, guardadasEn }),
    [recetas, todas, aplicar, fuente, enLinea, falloRed, guardadasEn],
  );

  return <ContextoRecetas.Provider value={valor}>{children}</ContextoRecetas.Provider>;
}

/* ───────────────────────── Filtros ─────────────────────────
 * Viven por encima de las páginas para que, al volver de una ficha,
 * el catálogo siga como lo dejó el barista.
 */

export interface Filtros {
  categoria: Categoria | null;
  temperatura: Temperatura | null;
  busqueda: string;
}

const FILTROS_VACIOS: Filtros = { categoria: null, temperatura: null, busqueda: "" };

interface ContextoFiltrosValor {
  filtros: Filtros;
  cambiar: (parcial: Partial<Filtros>) => void;
  /** Quita categoría y temperatura; la búsqueda se queda. */
  quitarFiltros: () => void;
}

const ContextoFiltros = createContext<ContextoFiltrosValor | null>(null);

export function useFiltros(): ContextoFiltrosValor {
  const ctx = useContext(ContextoFiltros);
  if (!ctx) throw new Error("useFiltros fuera de <ProveedorFiltros>");
  return ctx;
}

export function ProveedorFiltros({ children }: { children: ReactNode }) {
  const [filtros, setFiltros] = useState<Filtros>(FILTROS_VACIOS);
  const cambiar = useCallback((p: Partial<Filtros>) => setFiltros((f) => ({ ...f, ...p })), []);
  const quitarFiltros = useCallback(
    () => setFiltros((f) => ({ ...FILTROS_VACIOS, busqueda: f.busqueda })),
    [],
  );
  const valor = useMemo(() => ({ filtros, cambiar, quitarFiltros }), [filtros, cambiar, quitarFiltros]);
  return <ContextoFiltros.Provider value={valor}>{children}</ContextoFiltros.Provider>;
}
