/**
 * Lo que hay en el formulario de añadir y editar, sin interfaz: cada gesto es una función que
 * recibe un formulario y devuelve otro. Aquí se decide qué se guarda; se prueba en
 * pruebas/formulario.test.mjs.
 *
 * Tres estados que no se pueden confundir en la cantidad de un insumo en un vaso:
 *  - sin rellenar: no hay clave en `cifras`. No se puede guardar.
 *  - no lleva: `null`. Se guarda como null en `cantidades_por_vaso`.
 *  - sin cifra («alargar», «pizca», o solo se nombra): `sinCifra`. Vale para todos los vasos.
 */
import type { Categoria, Ingrediente, Receta, Temperatura, TipoCapa, Unidad, VarianteConcentrado } from "@shared/tipos";
import {
  alinearVasos,
  capacidadMl,
  ordenarVasos,
  proponerVasos,
  vasoPorId,
  type VasoId,
} from "@shared/vasos";
import type { Opcion } from "./capas";
import { normalizar } from "./texto";

/** Clave de `cifras` mientras la receta no tiene vaso (comida, extras o aún sin elegir). */
export const SIN_VASO = "sin";
export type Vista = VasoId | typeof SIN_VASO;

export interface InsumoF {
  clave: string;
  nombre: string;
  tipo_capa: TipoCapa;
  variante?: VarianteConcentrado;
  /** Alternativas («Elige jarabe»): el formulario no lo enseña, pero lo respeta y lo conserva. */
  opcion?: string;
  unidad: Unidad | null;
  /** Por vaso. Sin clave = sin rellenar; null = en ese vaso no lleva. */
  cifras: Partial<Record<Vista, number | null>>;
  /** null = se mide con cifra. "" = el menú solo lo nombra. Si no, sus palabras. */
  sinCifra: string | null;
  /** Como llegó de la base: conserva lo que el formulario no enseña (nota…). */
  original?: Ingrediente;
}

export interface Foto {
  /** Lo que se guarda en la receta. "" = sin foto. */
  url: string;
  /** Imagen nueva, ya reducida, que aún no se ha subido (data URL). */
  nueva?: string;
}

export interface Formulario {
  /** Se decide al empezar: si el guardado llega pero la respuesta se pierde, repetirlo no duplica. */
  id: string;
  /** La receta tal como se abrió para editar; null si es nueva. */
  receta: Receta | null;
  nombre: string;
  categoria: Categoria | null;
  temperatura: Temperatura | null;
  vasos: VasoId[];
  /** El vaso que se está viendo. */
  vista: Vista;
  /** Alguien eligió el vaso: ya no se propone otro. */
  vasoElegido: boolean;
  /** En orden de servido: el primero es el fondo. */
  insumos: InsumoF[];
  garnish: string;
  hielo: string;
  pasos: string[];
  notas: string;
  alergenos: string[];
  /** Los que puso la app por el nombre de un insumo, para poder quitarlos con él. */
  alergenosPuestos: string[];
  foto: Foto;
}

/** Comida y extras: sin temperatura, vaso ni dibujo. */
export const sinVaso = (c: Categoria | null): boolean => c === "comida" || c === "extras";

export function nuevoId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // randomUUID no existe si la página no es segura (http en la red local).
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/* ─────────────── Abrir ─────────────── */

export function formularioNuevo(): Formulario {
  return {
    id: nuevoId(),
    receta: null,
    nombre: "",
    categoria: null,
    temperatura: null,
    vasos: [],
    vista: SIN_VASO,
    vasoElegido: false,
    insumos: [],
    garnish: "",
    hielo: "",
    pasos: [],
    notas: "",
    alergenos: [],
    alergenosPuestos: [],
    foto: { url: "" },
  };
}

const vistasDe = (vasos: readonly VasoId[]): Vista[] => (vasos.length ? [...vasos] : [SIN_VASO]);

function desdeIngrediente(ing: Ingrediente, vasos: readonly VasoId[], clave: string): InsumoF {
  const conCifra = ing.cantidad !== null || ing.cantidades_por_vaso !== undefined;
  return {
    clave,
    nombre: ing.nombre,
    tipo_capa: ing.tipo_capa,
    ...(ing.variante ? { variante: ing.variante } : {}),
    ...(ing.opcion ? { opcion: ing.opcion } : {}),
    unidad: ing.unidad,
    cifras: !conCifra
      ? {}
      : ing.cantidades_por_vaso
        ? { ...ing.cantidades_por_vaso }
        : Object.fromEntries(vistasDe(vasos).map((v) => [v, ing.cantidad])),
    sinCifra: conCifra ? null : (ing.medida ?? ""),
    original: ing,
  };
}

/** El vaso que se ve primero: uno que esta versión sepa dibujar. */
const primeraVista = (vasos: readonly VasoId[]): Vista => vasos.find((v) => vasoPorId(v)) ?? SIN_VASO;

export function formularioDe(receta: Receta): Formulario {
  const vasos = ordenarVasos(receta.vasos ?? []);
  return {
    id: receta.id,
    receta,
    nombre: receta.nombre,
    categoria: receta.categoria,
    temperatura: receta.temperatura,
    vasos,
    vista: primeraVista(vasos),
    vasoElegido: true,
    insumos: receta.ingredientes.map((ing, i) => desdeIngrediente(ing, vasos, `o${i}`)),
    garnish: receta.garnish ?? "",
    hielo: receta.hielo_g === null ? "" : String(receta.hielo_g),
    pasos: [...receta.pasos],
    notas: receta.notas ?? "",
    alergenos: [...receta.alergenos],
    alergenosPuestos: [],
    foto: { url: receta.foto_url },
  };
}

/* ─────────────── Qué es ─────────────── */

/** Pasa las cifras de un vaso a otro: se cambia de vaso, no de cantidades. */
function renombrarVista(insumos: InsumoF[], de: Vista, a: Vista): InsumoF[] {
  if (de === a) return insumos;
  return insumos.map((i) => {
    if (!(de in i.cifras)) return i;
    const { [de]: cifra, ...resto } = i.cifras;
    return { ...i, cifras: { ...resto, [a]: cifra } };
  });
}

/** Mientras nadie elija vaso, se propone el del recetario según sección, temperatura y nombre. */
function proponer(f: Formulario): Formulario {
  if (f.vasoElegido || sinVaso(f.categoria)) return f;
  // Sin sección todavía, basta con saber si es caliente o fría.
  const propuesta = proponerVasos({ categoria: f.categoria ?? "espresso", temperatura: f.temperatura, nombre: f.nombre });
  // La coctelería no se toma aquí: se empieza por el primero de los suyos.
  const vaso = propuesta.aqui ?? (f.categoria === "cocteleria" ? propuesta.llevar[0] : undefined);
  if (!vaso || f.vista === vaso) return f;
  return { ...f, vasos: [vaso], vista: vaso, insumos: renombrarVista(f.insumos, f.vista, vaso) };
}

export const ponNombre = (f: Formulario, nombre: string): Formulario => proponer({ ...f, nombre });

export function ponSeccion(f: Formulario, categoria: Categoria): Formulario {
  // A comida o extras: se queda con las cantidades que se estaban viendo, ya sin vaso.
  if (sinVaso(categoria))
    return {
      ...f,
      categoria,
      vasos: [],
      vista: SIN_VASO,
      vasoElegido: false,
      insumos: renombrarVista(f.insumos, f.vista, SIN_VASO),
    };
  // Y al volver, la bebida todavía no tiene vaso: se propone.
  return proponer({ ...f, categoria, vasoElegido: f.vasoElegido && !sinVaso(f.categoria) });
}

export const ponTemperatura = (f: Formulario, temperatura: Temperatura): Formulario => proponer({ ...f, temperatura });

/* ─────────────── En qué se sirve ─────────────── */

export function tocarVaso(f: Formulario, id: VasoId): Formulario {
  if (f.vasos.includes(id)) return { ...f, vista: id };
  const listo = { ...f, vista: id, vasoElegido: true };
  // El primer vaso se queda con lo que ya se hubiera puesto.
  if (!f.vasos.length) return { ...listo, vasos: [id], insumos: renombrarVista(f.insumos, SIN_VASO, id) };
  const deAqui = vasoPorId(id)?.servicio === "aqui" ? f.vasos.find((v) => vasoPorId(v)?.servicio === "aqui") : undefined;
  // De tomar aquí solo hay uno: tocar otro lo cambia y conserva las cantidades.
  if (deAqui)
    return {
      ...listo,
      vasos: ordenarVasos(f.vasos.map((v) => (v === deAqui ? id : v))),
      insumos: renombrarVista(f.insumos, deAqui, id),
    };
  // Para llevar se añade con las suyas sin rellenar: no se copian solas.
  return { ...listo, vasos: ordenarVasos([...f.vasos, id]) };
}

/** ¿En algún vaso lleva, o falta decirlo? Si en todos es «no lleva», el insumo sobra. */
const sirveEnAlgunVaso = (i: InsumoF, vasos: readonly VasoId[]) =>
  i.sinCifra !== null || vistasDe(vasos).some((v) => i.cifras[v] !== null);

export function quitarVaso(f: Formulario, id: VasoId): Formulario {
  const vasos = f.vasos.filter((v) => v !== id);
  if (!vasos.length) return f;
  const insumos = f.insumos
    .map((i) => {
      const cifras = { ...i.cifras };
      delete cifras[id];
      return { ...i, cifras };
    })
    .filter((i) => sirveEnAlgunVaso(i, vasos));
  return { ...f, vasos, insumos, vista: f.vista === id ? primeraVista(vasos) : f.vista, vasoElegido: true };
}

/** ¿Falta decir cuánto lleva en ese vaso? */
export const pendiente = (i: InsumoF, vista: Vista): boolean => i.sinCifra === null && i.cifras[vista] === undefined;

/** Vaso del que se pueden copiar las cantidades: el de tomar aquí si lo hay. */
export function vasoParaCopiar(f: Formulario): VasoId | null {
  return f.vasos.find((v) => v !== f.vista && vasoPorId(v) && f.insumos.some((i) => typeof i.cifras[v] === "number")) ?? null;
}

/** Solo rellena lo que falta; lo que ya se haya puesto no se toca. */
export function copiarCantidades(f: Formulario, desde: VasoId): Formulario {
  return {
    ...f,
    insumos: f.insumos.map((i) =>
      pendiente(i, f.vista) && i.cifras[desde] !== undefined
        ? { ...i, cifras: { ...i.cifras, [f.vista]: i.cifras[desde] } }
        : i,
    ),
  };
}

/* ─────────────── Qué lleva ─────────────── */

export type Plantilla = Pick<InsumoF, "nombre" | "tipo_capa" | "variante"> & { unidad?: Unidad | null };

const mismoInsumo = (a: Pick<InsumoF, "nombre" | "tipo_capa">, b: Pick<InsumoF, "nombre" | "tipo_capa">) =>
  normalizar(a.nombre) === normalizar(b.nombre) && (a.tipo_capa === "garnish") === (b.tipo_capa === "garnish");

export const buscarInsumo = (f: Formulario, p: Pick<InsumoF, "nombre" | "tipo_capa">): InsumoF | undefined =>
  f.insumos.find((i) => mismoInsumo(i, p));

let contador = 0;

/** Alérgenos que el nombre ya dice. Solo los evidentes: la ficha sigue diciendo «sin revisar». */
export function alergenoEvidente(nombre: string): string | null {
  const n = normalizar(nombre);
  if (/\b(coco|avena|almendra|soya|soja|arroz|vegetal)\b/.test(n)) return null;
  if (/^(leche|crema|queso|mantequilla|yogur)/.test(n)) return "leche";
  if (/^(huevo|mayonesa|mayo)\b/.test(n)) return "huevo";
  return null;
}

/** Lo echa arriba del todo, sin cantidad. Si ya está, no cambia nada. */
export function anadirInsumo(f: Formulario, p: Plantilla): { f: Formulario; clave: string } {
  const ya = buscarInsumo(f, p);
  if (ya) return { f, clave: ya.clave };
  const clave = `n${Date.now().toString(36)}${contador++}`;
  const insumo: InsumoF = {
    clave,
    nombre: p.nombre.trim(),
    tipo_capa: p.tipo_capa,
    ...(p.variante ? { variante: p.variante } : {}),
    unidad: p.tipo_capa === "espresso" ? "shot" : (p.unidad ?? null),
    cifras: {},
    sinCifra: null,
  };
  const alergeno = alergenoEvidente(insumo.nombre);
  const nuevo = alergeno !== null && !f.alergenos.includes(alergeno);
  return {
    clave,
    f: {
      ...f,
      insumos: [...f.insumos, insumo],
      alergenos: nuevo ? [...f.alergenos, alergeno] : f.alergenos,
      alergenosPuestos: nuevo ? [...f.alergenosPuestos, alergeno] : f.alergenosPuestos,
    },
  };
}

export function quitarInsumo(f: Formulario, clave: string): Formulario {
  const insumos = f.insumos.filter((i) => i.clave !== clave);
  // Se va con él el alérgeno que puso la app, si nadie más lo lleva.
  const sobran = f.alergenosPuestos.filter((a) => !insumos.some((i) => alergenoEvidente(i.nombre) === a));
  return {
    ...f,
    insumos,
    alergenos: f.alergenos.filter((a) => !sobran.includes(a)),
    alergenosPuestos: f.alergenosPuestos.filter((a) => !sobran.includes(a)),
  };
}

/** Deshace `quitarInsumo`: vuelve a su sitio y no toca lo que se haya cambiado después. */
export function reponerInsumo(f: Formulario, antes: Formulario, clave: string): Formulario {
  const sitio = antes.insumos.findIndex((i) => i.clave === clave);
  if (sitio < 0 || f.insumos.some((i) => i.clave === clave)) return f;
  const insumos = [...f.insumos];
  insumos.splice(sitio, 0, antes.insumos[sitio]);
  const puestos = antes.alergenosPuestos.filter((a) => !f.alergenos.includes(a));
  return {
    ...f,
    insumos,
    alergenos: [...f.alergenos, ...puestos],
    alergenosPuestos: [...f.alergenosPuestos, ...puestos],
  };
}

/**
 * Sube (+1) o baja (−1) una posición. Las alternativas son un bloque: dentro se ordenan entre
 * ellas y hacia fuera se mueven juntas, porque separadas dejarían de ser alternativas.
 */
export function moverInsumo(f: Formulario, clave: string, hacia: 1 | -1): Formulario {
  const bloques: InsumoF[][] = [];
  for (const i of f.insumos) {
    const ultimo = bloques[bloques.length - 1];
    if (i.opcion && ultimo?.[0].opcion === i.opcion) ultimo.push(i);
    else bloques.push([i]);
  }
  const b = bloques.findIndex((x) => x.some((i) => i.clave === clave));
  if (b < 0) return f;
  const dentro = bloques[b].findIndex((i) => i.clave === clave);
  if (bloques[b][dentro + hacia]) {
    const bloque = [...bloques[b]];
    [bloque[dentro], bloque[dentro + hacia]] = [bloque[dentro + hacia], bloque[dentro]];
    bloques[b] = bloque;
  } else if (bloques[b + hacia]) {
    [bloques[b], bloques[b + hacia]] = [bloques[b + hacia], bloques[b]];
  } else return f;
  return { ...f, insumos: bloques.flat() };
}

const cambiarInsumo = (f: Formulario, clave: string, con: (i: InsumoF) => InsumoF): Formulario => ({
  ...f,
  insumos: f.insumos.map((i) => (i.clave === clave ? con(i) : i)),
});

/**
 * Pone la cifra en el vaso que se ve. La unidad es una para todos los vasos: si cambia, lo que
 * hubiera en los demás deja de valer (150 ml no son 150 g) y queda sin rellenar.
 */
export function ponCantidad(f: Formulario, clave: string, cantidad: number, unidad: Unidad): Formulario {
  return cambiarInsumo(f, clave, (i) => {
    const mismaUnidad = i.unidad === unidad || i.unidad === null;
    const otras = mismaUnidad
      ? i.cifras
      : (Object.fromEntries(Object.entries(i.cifras).filter(([, c]) => c === null)) as InsumoF["cifras"]);
    return { ...i, unidad, sinCifra: null, cifras: { ...otras, [f.vista]: cantidad } };
  });
}

/** Deja la cantidad sin rellenar: se ha borrado lo escrito. */
export const vaciarCantidad = (f: Formulario, clave: string): Formulario =>
  cambiarInsumo(f, clave, (i) => {
    const cifras = { ...i.cifras };
    delete cifras[f.vista];
    return { ...i, sinCifra: null, cifras };
  });

export function ponUnidad(f: Formulario, clave: string, unidad: Unidad): Formulario {
  const i = f.insumos.find((x) => x.clave === clave);
  const cifra = i?.cifras[f.vista];
  if (typeof cifra === "number") return ponCantidad(f, clave, cifra, unidad);
  // Sin cifra aquí pero sí en otro vaso, cambiarla borraría aquella sin avisar: se pone al escribir.
  if (i && Object.values(i.cifras).some((c) => typeof c === "number")) return f;
  return cambiarInsumo(f, clave, (x) => ({ ...x, unidad }));
}

/** Con qué se mide mientras nadie lo diga. */
export function unidadDe(i: InsumoF, comida: boolean): Unidad {
  if (i.unidad) return i.unidad;
  if (i.tipo_capa === "espresso") return "shot";
  if (comida || i.tipo_capa === "garnish") return "pza";
  return i.tipo_capa === "hielo" ? "g" : "ml";
}

export const ponSinCifra = (f: Formulario, clave: string, texto: string): Formulario =>
  cambiarInsumo(f, clave, (i) => ({ ...i, sinCifra: texto }));

/** «No lleva» solo tiene sentido si en otro vaso sí lleva, con cifra. */
export const puedeNoLlevar = (f: Formulario, i: InsumoF): boolean =>
  f.vasos.some((v) => v !== f.vista && typeof i.cifras[v] === "number");

export const ponNoLleva = (f: Formulario, clave: string): Formulario =>
  cambiarInsumo(f, clave, (i) => ({ ...i, sinCifra: null, cifras: { ...i.cifras, [f.vista]: null } }));

/** De 5 en 5; de 1 en 1 por debajo de 10 y en lo que se cuenta. */
export function pasoCantidad(actual: number | null | undefined, unidad: Unidad, hacia: 1 | -1): number {
  const seMide = unidad === "ml" || unidad === "g";
  if (actual === null || actual === undefined) return seMide ? 10 : 1;
  if (!seMide) {
    if (hacia > 0) return Math.floor(actual) + 1;
    return actual <= 1 ? 0.5 : Math.ceil(actual) - 1;
  }
  if (hacia > 0) return actual < 10 ? Math.floor(actual) + 1 : Math.floor(actual / 5) * 5 + 5;
  return actual <= 10 ? Math.max(1, Math.ceil(actual) - 1) : Math.ceil(actual / 5) * 5 - 5;
}

/* ─────────────── Dibujar ─────────────── */

/** Lo que se ve en un vaso, con el mismo formato que lee el dibujo de la ficha. */
export function gruposEnVista(f: Formulario, vista: Vista = f.vista): { opciones: Opcion[]; claves: string[] }[] {
  const grupos: { opciones: Opcion[]; claves: string[] }[] = [];
  for (const i of f.insumos) {
    const cifra = i.cifras[vista];
    if (i.sinCifra === null && cifra === null) continue;
    const falta = pendiente(i, vista);
    const opcion: Opcion = {
      ingrediente: {
        nombre: i.nombre,
        cantidad: i.sinCifra === null ? (cifra ?? null) : null,
        unidad: i.unidad,
        tipo_capa: i.tipo_capa,
        variante: i.variante,
        opcion: i.opcion,
        escala: "fija",
      },
      medida:
        i.sinCifra === null && typeof cifra === "number" && i.unidad
          ? { cantidad: cifra, unidad: i.unidad, texto: null }
          : { cantidad: null, unidad: null, texto: i.sinCifra ?? "" },
      ...(falta ? { pendiente: true } : {}),
    };
    const anterior = grupos[grupos.length - 1];
    if (i.opcion && anterior?.opciones[0].ingrediente.opcion === i.opcion) {
      anterior.opciones.push(opcion);
      anterior.claves.push(i.clave);
    } else grupos.push({ opciones: [opcion], claves: [i.clave] });
  }
  return grupos;
}

/**
 * Mililitros que pasan de lo que cabe, si la capacidad se conoce. Solo lo medido en ml: el
 * volumen del shot es un supuesto del dibujo y aquí no cuenta. Avisa, no bloquea.
 */
export function pasaDeLoQueCabe(f: Formulario, vista: Vista = f.vista): { capacidad: number } | null {
  if (vista === SIN_VASO || sinVaso(f.categoria)) return null;
  const capacidad = vasoPorId(vista) ? capacidadMl(vista) : null;
  if (capacidad === null) return null;
  const ml = gruposEnVista(f, vista).reduce(
    (suma, { opciones }) =>
      suma + Math.max(...opciones.map((o) => (o.medida.unidad === "ml" ? o.medida.cantidad : 0))),
    0,
  );
  return ml > capacidad ? { capacidad } : null;
}

/* ─────────────── Guardar ─────────────── */

/** Columnas que escribe el formulario. Las demás (slug, orden, parámetros…) no se tocan al editar. */
export type Campos = Pick<
  Receta,
  | "nombre"
  | "categoria"
  | "temperatura"
  | "vasos"
  | "ingredientes"
  | "tamanos_disponibles"
  | "rendimiento_base_oz"
  | "rendimiento"
  | "parametros_por_tamano"
  | "hielo_g"
  | "garnish"
  | "pasos"
  | "notas"
  | "alergenos"
  | "foto_url"
>;

/** Igualdad por contenido, sin que importe el orden de las claves ni un `undefined` de más. */
export function iguales(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && a.length !== (b as unknown[]).length) return false;
  const claves = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...claves].every((k) =>
    iguales((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]),
  );
}

function aIngrediente(i: InsumoF, f: Formulario, vasos: readonly VasoId[]): Ingrediente | null {
  const { original } = i;
  const deAntes = ordenarVasos(f.receta?.vasos ?? []);
  const mismosVasos = iguales(deAntes, vasos);
  if (original && mismosVasos && iguales({ ...desdeIngrediente(original, deAntes, i.clave) }, i)) return original;

  const comun = {
    nombre: i.nombre,
    // En comida y extras nada lleva capa. El espresso sigue siéndolo: solo se mide en shots.
    tipo_capa: sinVaso(f.categoria) && i.tipo_capa !== "espresso" ? ("otro" as const) : i.tipo_capa,
    ...(i.variante && !sinVaso(f.categoria) ? { variante: i.variante } : {}),
    ...(i.opcion ? { opcion: i.opcion } : {}),
    ...(original?.nota !== undefined ? { nota: original.nota } : {}),
  };
  if (i.sinCifra !== null)
    return {
      ...comun,
      cantidad: null,
      unidad: null,
      ...(i.sinCifra ? { medida: i.sinCifra } : {}),
      escala: "fija",
    };

  const vistas = vistasDe(vasos);
  const cifras = vistas.map((v) => i.cifras[v]);
  if (cifras.every((c) => c === null)) return null;
  const primera = cifras[0] ?? null;
  // Con más de un vaso, una cifra por cada uno. La que falte se deja fuera para que la base la
  // rechace: nunca se guarda como null, que significa «no lleva».
  if (vasos.length > 1 || primera === null)
    return {
      ...comun,
      cantidad: primera,
      unidad: i.unidad,
      escala: "fija",
      cantidades_por_vaso: Object.fromEntries(vistas.flatMap((v, n) => (cifras[n] === undefined ? [] : [[v, cifras[n]]]))),
    };
  // Sin vaso y con tamaños (carajillo): se respeta cómo escalaba.
  const escala = vasos.length || !original || sinVaso(f.categoria) ? "fija" : original.escala;
  const base = f.receta?.rendimiento_base_oz;
  return {
    ...comun,
    cantidad: primera,
    unidad: i.unidad,
    escala,
    ...(escala === "por_tamano" && base
      ? { cantidades_por_tamano: { ...original?.cantidades_por_tamano, [`${base}`]: primera } }
      : {}),
  };
}

const oNull = (t: string) => t.trim() || null;

/** Lo que se escribe en la base. Solo tiene sentido si `queFalta` no encuentra nada. */
export function camposDe(f: Formulario): Campos {
  const seSirveEnVaso = !sinVaso(f.categoria);
  const vasos = seSirveEnVaso ? ordenarVasos(f.vasos) : [];
  const hielo = Number.parseInt(f.hielo, 10);
  const { receta } = f;
  const campos: Campos = {
    nombre: f.nombre.trim().replace(/\s+/g, " "),
    categoria: f.categoria!,
    temperatura: seSirveEnVaso ? f.temperatura : null,
    vasos,
    ingredientes: f.insumos.flatMap((i) => aIngrediente(i, f, vasos) ?? []),
    tamanos_disponibles: seSirveEnVaso ? (receta?.tamanos_disponibles ?? []) : [],
    rendimiento_base_oz: seSirveEnVaso ? (receta?.rendimiento_base_oz ?? null) : null,
    rendimiento: seSirveEnVaso ? (receta?.rendimiento ?? "") : "",
    parametros_por_tamano: seSirveEnVaso ? (receta?.parametros_por_tamano ?? {}) : {},
    hielo_g: hielo > 0 ? hielo : null,
    garnish: oNull(f.garnish),
    pasos: f.pasos.map((p) => p.trim()).filter(Boolean),
    notas: oNull(f.notas),
    alergenos: f.alergenos,
    foto_url: f.foto.url,
  };
  return alinearVasos(campos);
}

/** ¿Se ha cambiado algo respecto a la receta que se abrió? */
export function sinCambios(f: Formulario): boolean {
  if (!f.receta || f.foto.nueva) return false;
  const campos = camposDe(f);
  return (Object.keys(campos) as (keyof Campos)[]).every((k) =>
    // Las copias guardadas antes de existir `vasos` o `parametros_por_tamano` no los traen.
    iguales(campos[k], f.receta![k] ?? (k === "vasos" ? [] : k === "parametros_por_tamano" ? {} : null)),
  );
}

/** Vasos añadidos a una receta que ya existía y en los que aún no se ha puesto nada. */
const sinEstrenar = (f: Formulario): VasoId[] =>
  f.vasos.filter((v) => !f.receta?.vasos?.includes(v) && f.insumos.every((i) => i.cifras[v] === undefined));

/** Abre el formulario en un vaso para llevar; si la receta no lo tenía, con las cantidades vacías. */
export const abrirEnVaso = (f: Formulario, id: string | null): Formulario => {
  const vaso = id ? vasoPorId(id) : undefined;
  return vaso?.servicio === "llevar" && !sinVaso(f.categoria) ? tocarVaso(f, vaso.id) : f;
};

/** ¿Hay algo que guardar como borrador? Abrir un vaso nuevo y salir sin tocar nada no cuenta. */
export function tieneContenido(f: Formulario): boolean {
  if (f.receta) return Boolean(f.foto.nueva) || !sinCambios(sinEstrenar(f).reduce(quitarVaso, f));
  return Boolean(
    f.nombre.trim() ||
      f.insumos.length ||
      f.garnish.trim() ||
      f.hielo.trim() ||
      f.notas.trim() ||
      f.pasos.some((p) => p.trim()) ||
      f.foto.nueva,
  );
}

/* ─────────────── Qué falta ─────────────── */

export type Campo = "nombre" | "seccion" | "temperatura" | "vaso" | "insumos" | "cantidades";

export interface Falta {
  campos: Campo[];
  texto: string;
  /** Vaso que hay que enseñar, e insumo que hay que elegir, cuando faltan cantidades. */
  vista?: Vista;
  insumo?: string;
}

const enFrase = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

/** «del vaso de 16 oz», «de la taza de 5 oz». */
export function delVaso(id: VasoId): string {
  const nombre = vasoPorId(id)?.nombre ?? "vaso";
  return nombre.startsWith("Taza") ? `de la ${enFrase(nombre)}` : `del ${enFrase(nombre)}`;
}

const NOMBRE_FALTA: Record<Exclude<Campo, "cantidades">, string> = {
  nombre: "el nombre",
  seccion: "la sección",
  temperatura: "la temperatura",
  vaso: "el vaso",
  insumos: "un insumo",
};

const SOLO_FALTA: Record<Exclude<Campo, "cantidades">, string> = {
  nombre: "Falta el nombre.",
  seccion: "Falta la sección del menú.",
  temperatura: "Falta decir si es caliente o fría.",
  vaso: "Falta el vaso.",
  insumos: "Falta al menos un insumo.",
};

export function queFalta(f: Formulario): Falta | null {
  const bebida = !sinVaso(f.categoria);
  const campos: Exclude<Campo, "cantidades">[] = [];
  if (!f.nombre.trim()) campos.push("nombre");
  if (!f.categoria) campos.push("seccion");
  if (bebida && !f.temperatura) campos.push("temperatura");
  // Las que ya existían sin vaso (carajillo, por confirmar) se pueden seguir editando así.
  const yaIbaSinVaso = f.receta !== null && !f.receta.vasos?.length && !sinVaso(f.receta.categoria);
  if (bebida && f.temperatura && !f.vasos.length && !yaIbaSinVaso) campos.push("vaso");
  if (!f.insumos.length) campos.push("insumos");
  if (campos.length === 1) return { campos, texto: SOLO_FALTA[campos[0]] };
  if (campos.length === 2 && campos.includes("nombre") && campos.includes("seccion"))
    return { campos, texto: "Faltan el nombre y la sección del menú." };
  if (campos.length) {
    const nombres = campos.map((c) => NOMBRE_FALTA[c]);
    return { campos, texto: `Faltan ${nombres.slice(0, -1).join(", ")} y ${nombres.at(-1)}.` };
  }

  const vistas = vistasDe(bebida ? f.vasos : []);
  // Primero el vaso que ya se está viendo.
  const enOrden = [...vistas].sort((a, b) => Number(b === f.vista) - Number(a === f.vista));
  for (const vista of enOrden) {
    const faltan = f.insumos.filter((i) => pendiente(i, vista));
    if (!faltan.length) continue;
    if (vista !== SIN_VASO && !vasoPorId(vista))
      return {
        campos: ["cantidades"],
        texto: "Lleva un vaso que esta versión no conoce. Cierra la app y ábrela otra vez para actualizarla.",
      };
    const una = faltan.length === 1;
    const texto =
      vistas.length > 1
        ? `${una ? "Falta 1 cantidad" : `Faltan ${faltan.length} cantidades`} ${delVaso(vista as VasoId)}. ${una ? "Ponla" : "Ponlas"} o quita ese vaso.`
        : una
          ? `Falta cuánto lleva de ${faltan[0].nombre}. Si no se mide, elige «Sin cifra».`
          : `Faltan ${faltan.length} cantidades. Lo que no se mide, «Sin cifra».`;
    return { campos: ["cantidades"], texto, vista, insumo: faltan[0].clave };
  }
  return null;
}

/* ─────────────── Nombre repetido y dirección ─────────────── */

/** El nombre sin la temperatura: «Latte» frío y «Latte frío» son la misma bebida. */
const claveNombre = (nombre: string) => normalizar(nombre).replace(/\s+/g, " ").replace(/ (frio|fria|caliente)$/, "");

/** Otra receta visible con el mismo nombre y la misma temperatura. */
export function repetida(
  f: Pick<Formulario, "id" | "nombre" | "temperatura" | "categoria">,
  recetas: readonly Receta[],
): Receta | null {
  const temperatura = sinVaso(f.categoria) ? null : f.temperatura;
  return (
    recetas.find(
      (r) =>
        r.activa && r.id !== f.id && r.temperatura === temperatura && claveNombre(r.nombre) === claveNombre(f.nombre),
    ) ?? null
  );
}

/** «Ya hay un Latte frío», «Ya hay una Limonada». */
export const articulo = (nombre: string): "un" | "una" =>
  /(?:ada|ita|ata|eta|ion)$/.test(normalizar(nombre).split(/\s+/)[0] ?? "") || /^(soda|agua|tisana|horchata)\b/.test(normalizar(nombre))
    ? "una"
    : "un";

/** Direcciones posibles para una receta nueva, de la mejor a la peor. */
export function* slugs(nombre: string, temperatura: Temperatura | null): Generator<string> {
  const base =
    normalizar(nombre)
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60)
      .replace(/-+$/, "") || "receta";
  yield base;
  if (temperatura && !base.endsWith(`-${temperatura}`)) yield `${base}-${temperatura}`;
  for (let n = 2; ; n++) yield `${base}-${n}`;
}
