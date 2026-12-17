/**
 * Contrato de datos de Órbita · Recetario de barra.
 * Lo comparten la sesión de base de datos (supabase/) y la del front (web/).
 * Dueña de este archivo: la sesión de datos. Cualquier cambio se anota en docs/contrato-datos.md.
 */
import type { VasoId } from "./vasos";

/** Secciones del menú. Las tres últimas solo las usan las recetas de ejemplo ocultas. */
export type Categoria =
  | "espresso"
  | "cold_brew"
  | "chai"
  | "matcha_tes" // matcha, tés y chocolate
  | "limonadas" // sin alcohol; las de coctelería siguen en la suya
  | "cocteleria"
  | "extras"
  | "comida"
  | "filtrado"
  | "frio"
  | "sin_cafe";

/** Para tomar aquí o para llevar. Lo da el vaso (shared/vasos.ts), no `Receta.servicio`. */
export type Servicio = "aqui" | "llevar";

export type Temperatura = "caliente" | "frio";

export type Unidad = "ml" | "g" | "shot" | "pza" | "oz" | "gotas" | "sobre" | "lata" | "rodaja" | "diente";

/** Tamaños de servicio en onzas. 4 = formato corto; 32 = cócteles. */
export type Tamano = 4 | 8 | 12 | 16 | 32;

export const TAMANOS: readonly Tamano[] = [4, 8, 12, 16, 32];

/** Cómo se comporta la cantidad al cambiar de tamaño. */
export type Escala =
  | "proporcional" // cantidad × (tamaño elegido / rendimiento_base_oz)
  | "fija" // no cambia; obligatoria si no hay cifra o la receta no tiene tamaño
  | "por_tamano"; // usa cantidades_por_tamano (p. ej. doble shot en 12 oz, triple en 16 oz)

/** Qué capa dibuja este insumo en el diagrama del vaso. */
export type TipoCapa =
  | "jarabe"
  | "hielo"
  | "leche"
  | "espuma"
  | "espresso"
  | "cafe_filtrado"
  | "agua"
  | "concentrado" // chai, matcha, chocolate, jamaica
  | "licor" // gin, vodka, tequila, mezcal, Licor 43, Controy
  | "fruta" // fresa, berries, maracuyá, higo, naranja, toronja
  | "garnish"
  | "otro"; // lo demás; incluye el limón y su concentrado

/**
 * Qué concentrado es, para el color de su capa (design/tokens.json → capa.concentrado).
 * "chai" usa el color base de "concentrado"; "matcha", "cacao" y "jamaica", los de `variantes`.
 */
export type VarianteConcentrado = "chai" | "matcha" | "cacao" | "jamaica"; // jamaica = hibisco

export interface Ingrediente {
  nombre: string; // "Jarabe de vainilla"
  /** Cifra para rendimiento_base_oz (o la única, si la receta no tiene tamaño). null = el menú no da cifra. */
  cantidad: number | null;
  /**
   * null si `cantidad` es null, salvo con `cantidades_por_vaso`: ahí se conserva, porque `cantidad` null quiere decir
   * que en el primer vaso no va. El espresso, siempre "shot": 1 = sencillo, 2 = doble.
   */
  unidad: Unidad | null;
  /** Solo sin cifra: las palabras del menú («pizca», «alargar», «½»). Sin cifra ni medida: solo se nombra. */
  medida?: string;
  /**
   * Grupo de alternativas: de los insumos seguidos con el mismo valor se usa UNO. El valor dice qué se
   * elige («jarabe», «café», «agua»).
   */
  opcion?: string;
  tipo_capa: TipoCapa;
  /** Solo si tipo_capa = "concentrado". Sin variante: color base de "concentrado". */
  variante?: VarianteConcentrado;
  escala: Escala;
  /** Solo si escala = "por_tamano" (y entonces es obligatorio). Una cifra por tamaño disponible: {"16": 30, "32": 50}. */
  cantidades_por_tamano?: Partial<Record<`${Tamano}`, number>>;
  /**
   * Cifra en cada vaso de `Receta.vasos` (una clave por vaso, misma `unidad`); null = en ese vaso no va.
   * Sin este campo, la cantidad es la misma en todos. Se lee con `medidaEnVaso()` (shared/vasos.ts).
   */
  cantidades_por_vaso?: Partial<Record<VasoId, number | null>>;
  nota?: string; // "agitar 10 s", "verter por el borde"
}

export interface ParametrosTecnicos {
  ratio?: string; // "1:2"
  dosis_g?: number; // café molido (o producto seco a infusionar)
  agua_g?: number; // agua total vertida (filtrados, cold brew)
  rendimiento_g?: number; // bebida en taza / líquido extraído
  tiempo_extraccion_s?: number; // 28
  temperatura_agua_c?: number; // 93
  temperatura_texturizado_c?: number; // 62
  molienda?: string; // "fina", "media-gruesa", "12 en EK43"
  tiempo_infusion_min?: number; // cold brew, chai
}

/**
 * Lo que cambia en `parametros` para cada tamaño distinto del base: {"16": {dosis_g: 27, rendimiento_g: 54}}.
 * Solo tamaños de `tamanos_disponibles`, nunca `rendimiento_base_oz` (ese ya es `parametros`).
 */
export type ParametrosPorTamano = Partial<Record<`${Tamano}`, Partial<ParametrosTecnicos>>>;

export interface Receta {
  id: string; // uuid
  slug: string; // "latte-vainilla"
  nombre: string;
  categoria: Categoria;
  servicio: Servicio; // ya no decide nada: queda en "aqui"; el servicio lo da cada vaso
  temperatura: Temperatura | null; // null en comida y extras
  /** Tamaño para el que están escritas las cantidades. null = sin tamaño: cantidades exactas, sin escalar. */
  rendimiento_base_oz: Tamano | null;
  /** Texto libre que se muestra: "12 oz". "" si no tiene tamaño. */
  rendimiento: string;
  tamanos_disponibles: Tamano[]; // [] si no tiene tamaño
  /**
   * Vasos en que se sirve, de aquí y para llevar, en el orden de `VASOS`. [] = sin vaso (comida, extras) o por
   * confirmar. La API lo devuelve siempre; una copia guardada antes de 2026-12-13 no lo trae.
   */
  vasos: VasoId[];
  vaso: string; // texto libre del menú, anterior a `vasos`: "Vaso PET 16 oz", "Taza cerámica 8 oz"; "" si el menú no lo dice
  hielo_g: number | null; // hielo para el tamaño base; null = sin dato (NO significa «sin hielo»)
  garnish: string | null; // "Canela en polvo", "Rodaja de naranja"; null = sin dato (NO significa «sin garnish»)
  /** En orden de servido: el índice 0 es lo primero que entra al vaso. */
  ingredientes: Ingrediente[];
  /** Sin cantidades (g, ml, oz, shots): no se reescalan. Nombran el insumo; tiempos, °C y cm sí pueden ir. [] si el menú no da pasos. */
  pasos: string[];
  /** Valores para `rendimiento_base_oz`; {} si el menú no los da. Para otro tamaño, usar `parametrosPara()`. */
  parametros: ParametrosTecnicos;
  /** La API lo devuelve siempre ({} si nada cambia); opcional por las copias guardadas antes de existir. */
  parametros_por_tamano?: ParametrosPorTamano;
  /** Foto del resultado montado. URL pública de Storage (bucket fotos-recetas) o ruta relativa servida por el front ("/fotos/latte.jpg"). "" = sin foto. */
  foto_url: string;
  leches_alternativas: string[]; // "avena", "almendra", "deslactosada"; [] = sin dato
  /** Solo los evidentes por el nombre del insumo. [] = sin revisar: nunca mostrar «Sin alérgenos». */
  alergenos: string[];
  notas: string | null;
  activa: boolean;
  orden: number; // orden en el catálogo
  actualizada_en: string; // ISO 8601, la pone la base de datos en cada cambio
}

/**
 * Cantidad de un ingrediente para un tamaño, o null si el menú no da cifra (entonces usar `medidaPara`).
 * En recetas sin tamaño (`base` null) devuelve la cantidad tal cual. Lógica de referencia para el front.
 */
export function cantidadPara(ing: Ingrediente, base: Tamano | null, tamano: Tamano | null): number | null {
  if (ing.cantidad === null || base === null || tamano === null || ing.escala === "fija") return ing.cantidad;
  if (ing.escala === "por_tamano") {
    return ing.cantidades_por_tamano?.[`${tamano}`] ?? ing.cantidad;
  }
  const valor = (ing.cantidad * tamano) / base;
  return ing.unidad === "g" || ing.unidad === "ml" ? Math.round(valor) : Math.round(valor * 2) / 2;
}

/** Lo que se muestra de un ingrediente: cifra con unidad, o el texto del menú. */
export type Medida =
  | { cantidad: number; unidad: Unidad; texto: null }
  | { cantidad: null; unidad: null; texto: string }; // "" = el menú solo nombra el insumo

/** Cantidad y unidad para un tamaño o, si no hay cifra, las palabras del menú («alargar», «pizca»). */
export function medidaPara(ing: Ingrediente, base: Tamano | null, tamano: Tamano | null): Medida {
  const cantidad = cantidadPara(ing, base, tamano);
  return cantidad === null || ing.unidad === null
    ? { cantidad: null, unidad: null, texto: ing.medida ?? "" }
    : { cantidad, unidad: ing.unidad, texto: null };
}

/**
 * Parámetros técnicos para un tamaño: los base con los cambios de ese tamaño encima.
 * Sin tamaño (null), los base. Lógica de referencia.
 */
export function parametrosPara(
  receta: Pick<Receta, "parametros" | "parametros_por_tamano">,
  tamano: Tamano | null,
): ParametrosTecnicos {
  return { ...receta.parametros, ...(tamano === null ? {} : receta.parametros_por_tamano?.[`${tamano}`]) };
}
