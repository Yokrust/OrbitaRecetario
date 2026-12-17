/**
 * Valida un array de recetas contra el contrato (shared/tipos.ts).
 * Repite en TypeScript las restricciones de la base de datos y añade comprobaciones de coherencia
 * que en SQL serían incómodas (hielo_g = cantidad del hielo, garnish ↔ insumo garnish, etc.).
 *
 * Uso:  node supabase/scripts/validar-seed.ts [ruta.json]
 * (Node ≥ 22.18 ejecuta TypeScript directamente.)
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { cantidadPara, parametrosPara } from "../../shared/tipos.ts";
import { alinearVasos, ordenarVasos, VASOS } from "../../shared/vasos.ts";
import type { Receta } from "../../shared/tipos.ts";
import { isDeepStrictEqual } from "node:util";

const CATEGORIAS = [
  "espresso", "cold_brew", "chai", "matcha_tes", "limonadas", "cocteleria", "extras", "comida",
  "filtrado", "frio", "sin_cafe",
];
const SERVICIOS = ["aqui", "llevar"];
const TEMPERATURAS = ["caliente", "frio"];
const TAMANOS = [4, 8, 12, 16, 32];
const UNIDADES = ["ml", "g", "shot", "pza", "oz", "gotas", "sobre", "lata", "rodaja", "diente"];
const ESCALAS = ["proporcional", "fija", "por_tamano"];
const CAPAS = ["jarabe", "hielo", "leche", "espuma", "espresso", "cafe_filtrado", "agua", "concentrado", "licor", "fruta", "garnish", "otro"];
const VARIANTES = ["chai", "matcha", "cacao", "jamaica"];
const CAMPOS_RECETA = [
  "id", "slug", "nombre", "categoria", "servicio", "temperatura", "rendimiento_base_oz", "rendimiento",
  "tamanos_disponibles", "vasos", "vaso", "hielo_g", "garnish", "ingredientes", "pasos", "parametros",
  "parametros_por_tamano", "foto_url", "leches_alternativas", "alergenos", "notas", "activa", "orden", "actualizada_en",
];
const CAMPOS_INGREDIENTE = ["nombre", "cantidad", "unidad", "medida", "opcion", "tipo_capa", "variante", "escala", "cantidades_por_tamano", "cantidades_por_vaso", "nota"];
const PARAM_TEXTO = ["ratio", "molienda"];
const PARAM_NUM = [
  "dosis_g", "agua_g", "rendimiento_g", "tiempo_extraccion_s",
  "temperatura_agua_c", "temperatura_texturizado_c", "tiempo_infusion_min",
];

/** Cantidades con unidad de insumo: en los pasos no se reescalan. Tiempos, °C y cm sí se admiten. */
const CANTIDAD_EN_PASO = /\d+(?:[.,]\d+)?\s*(?:ml|l|litros?|kg|g|gr|gramos?|oz|onzas?|shots?|pzas?|piezas?|gotas?|sobres?|latas?|rodajas?|dientes?)\b/i;

const esTexto = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const esPositivo = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;
const esListaTextos = (v: unknown) => Array.isArray(v) && v.every(esTexto);

export function validarReceta(r: any, i = 0): string[] {
  const e: string[] = [];
  const err = (m: string) => e.push(`[${i}] ${r?.slug ?? "?"}: ${m}`);
  if (typeof r !== "object" || r === null || Array.isArray(r)) return [`[${i}] no es un objeto`];

  for (const k of CAMPOS_RECETA) if (!(k in r)) err(`falta el campo "${k}"`);
  for (const k of Object.keys(r)) if (!CAMPOS_RECETA.includes(k)) err(`campo desconocido "${k}"`);

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(r.id)) err("id no es un uuid");
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(r.slug ?? "")) err("slug inválido (minúsculas, números y guiones)");
  if (!esTexto(r.nombre)) err("nombre vacío");
  if (!CATEGORIAS.includes(r.categoria)) err(`categoria inválida: ${r.categoria}`);
  if (!SERVICIOS.includes(r.servicio)) err(`servicio inválido: ${r.servicio}`);
  if (r.temperatura !== null && !TEMPERATURAS.includes(r.temperatura)) err(`temperatura inválida: ${r.temperatura}`);
  if (typeof r.vaso !== "string") err("vaso debe ser texto (\"\" si no se sabe)");
  if (!esTexto(r.foto_url) && r.foto_url !== "") err("foto_url debe ser texto");

  const tamanos: number[] = Array.isArray(r.tamanos_disponibles) ? r.tamanos_disponibles : [];
  const sinTamano = r.rendimiento_base_oz === null;
  if (sinTamano) {
    if (!Array.isArray(r.tamanos_disponibles) || tamanos.length) err("sin tamaño base, tamanos_disponibles debe ser []");
    if (r.rendimiento !== "") err('sin tamaño base, rendimiento debe ser ""');
  } else {
    if (!tamanos.includes(r.rendimiento_base_oz)) err("rendimiento_base_oz no está en tamanos_disponibles");
    if (!esTexto(r.rendimiento)) err("rendimiento vacío");
  }
  if (tamanos.some((t) => !TAMANOS.includes(t))) err(`tamaño no válido en ${JSON.stringify(tamanos)}`);
  if (new Set(tamanos).size !== tamanos.length) err("tamanos_disponibles repetidos");
  if ([...tamanos].sort((a, b) => a - b).join() !== tamanos.join()) err("tamanos_disponibles debe ir de menor a mayor");

  const vasos: string[] = Array.isArray(r.vasos) ? r.vasos : [];
  if (!esListaTextos(r.vasos)) err("vasos debe ser una lista ([] si no lleva)");
  for (const v of vasos) if (!VASOS.some((x) => x.id === v)) err(`vaso desconocido: ${v}`);
  if (ordenarVasos(vasos as any).join() !== vasos.join()) err("vasos repetidos o fuera del orden de VASOS");

  if (r.hielo_g !== null && !(Number.isInteger(r.hielo_g) && r.hielo_g > 0)) err("hielo_g debe ser entero > 0 o null");
  if (r.garnish !== null && !esTexto(r.garnish)) err("garnish debe ser texto o null");
  if (r.notas !== null && !esTexto(r.notas)) err("notas debe ser texto o null");
  if (!esListaTextos(r.leches_alternativas)) err("leches_alternativas debe ser lista de textos");
  if (!esListaTextos(r.alergenos)) err("alergenos debe ser lista de textos");
  if (typeof r.activa !== "boolean") err("activa debe ser booleano");
  if (!Number.isInteger(r.orden)) err("orden debe ser entero");
  if (typeof r.actualizada_en !== "string" || Number.isNaN(Date.parse(r.actualizada_en))) err("actualizada_en no es ISO 8601");

  if (!Array.isArray(r.pasos) || !r.pasos.every(esTexto)) err("pasos debe ser una lista sin textos vacíos ([] si no hay)");
  else
    r.pasos.forEach((paso: string, j: number) => {
      const c = paso.match(CANTIDAD_EN_PASO);
      if (c) err(`pasos[${j}] lleva la cantidad "${c[0]}": nombra el insumo, la cantidad va en ingredientes o parametros`);
    });

  const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
  const validarParametros = (p: unknown, donde: string) => {
    if (!esObjeto(p)) return err(`${donde} debe ser un objeto`);
    for (const [k, v] of Object.entries(p)) {
      if (PARAM_TEXTO.includes(k)) { if (!esTexto(v)) err(`${donde}.${k} debe ser texto`); }
      else if (PARAM_NUM.includes(k)) { if (!esPositivo(v)) err(`${donde}.${k} debe ser número > 0`); }
      else err(`${donde}.${k} desconocido`);
    }
  };
  validarParametros(r.parametros, "parametros");
  if (!esObjeto(r.parametros_por_tamano)) err("parametros_por_tamano debe ser un objeto ({} si nada cambia)");
  else
    for (const [t, p] of Object.entries(r.parametros_por_tamano)) {
      const donde = `parametros_por_tamano["${t}"]`;
      if (!tamanos.map(String).includes(t)) err(`${donde}: tamaño no disponible`);
      if (t === String(r.rendimiento_base_oz)) err(`${donde}: es el tamaño base, va en parametros`);
      validarParametros(p, donde);
      if (esObjeto(p) && Object.keys(p).length === 0) err(`${donde} vacío`);
    }

  const ings: any[] = Array.isArray(r.ingredientes) ? r.ingredientes : [];
  if (ings.length === 0) err("ingredientes vacío");
  ings.forEach((g, j) => {
    const q = (m: string) => err(`ingredientes[${j}] ${g?.nombre ?? ""}: ${m}`);
    if (typeof g !== "object" || g === null) return q("no es un objeto");
    for (const k of Object.keys(g)) if (!CAMPOS_INGREDIENTE.includes(k)) q(`campo desconocido "${k}"`);
    if (!esTexto(g.nombre)) q("nombre vacío");
    if (g.cantidad === null) {
      if (g.cantidades_por_vaso ? !UNIDADES.includes(g.unidad) : g.unidad !== null)
        q("sin cantidad, unidad debe ser null (salvo con cantidades_por_vaso)");
      if (g.escala !== "fija") q("sin cantidad, la escala es fija");
      if ("medida" in g && !esTexto(g.medida)) q("medida vacía");
    } else {
      if (!esPositivo(g.cantidad)) q("cantidad debe ser > 0 o null");
      if (!UNIDADES.includes(g.unidad)) q(`unidad inválida: ${g.unidad}`);
      if ("medida" in g) q("medida solo va sin cantidad");
    }
    if (sinTamano && g.escala !== "fija") q("receta sin tamaño: la escala es fija");
    if ("opcion" in g) {
      const grupo = ings.flatMap((x, k) => (x?.opcion === g.opcion ? [k] : []));
      if (!esTexto(g.opcion)) q("opcion vacía");
      else if (grupo.length < 2) q(`opcion "${g.opcion}" no tiene alternativa`);
      else if (grupo[grupo.length - 1] - grupo[0] !== grupo.length - 1) q(`los insumos de opcion "${g.opcion}" deben ir seguidos`);
    }
    if (!CAPAS.includes(g.tipo_capa)) q(`tipo_capa inválido: ${g.tipo_capa}`);
    if ("variante" in g && !VARIANTES.includes(g.variante)) q(`variante inválida: ${g.variante}`);
    if ("variante" in g && g.tipo_capa !== "concentrado") q("variante solo va con tipo_capa concentrado");
    if (!ESCALAS.includes(g.escala)) q(`escala inválida: ${g.escala}`);
    if ("nota" in g && !esTexto(g.nota)) q("nota vacía");
    if (g.escala === "por_tamano") {
      const cpt = g.cantidades_por_tamano;
      if (typeof cpt !== "object" || cpt === null) return q("por_tamano sin cantidades_por_tamano");
      for (const t of tamanos) if (!esPositivo(cpt[String(t)])) q(`falta cantidad para ${t} oz`);
      for (const k of Object.keys(cpt)) if (!tamanos.includes(Number(k))) q(`cantidad para tamaño no disponible: ${k}`);
      if (cpt[String(r.rendimiento_base_oz)] !== g.cantidad) q("cantidad no coincide con cantidades_por_tamano del tamaño base");
    } else if ("cantidades_por_tamano" in g) q("cantidades_por_tamano solo va con escala por_tamano");
    if ("cantidades_por_vaso" in g) {
      const cpv = g.cantidades_por_vaso ?? {};
      if (Object.keys(cpv).sort().join() !== [...vasos].sort().join()) q("cantidades_por_vaso debe traer una clave por cada vaso");
      const cifras = Object.values(cpv);
      if (!cifras.every((c) => c === null || esPositivo(c)) || cifras.every((c) => c === null)) q("cantidades_por_vaso: cifras > 0 o null, y alguna cifra");
      if (cpv[vasos[0]] !== g.cantidad) q("cantidad debe ser la del primer vaso");
      for (const [t, c] of Object.entries(g.cantidades_por_tamano ?? {}))
        if (cpv[`llevar_${t}`] !== c) q(`cantidades_por_vaso y cantidades_por_tamano no coinciden en ${t} oz`);
    } else if (vasos.length && "cantidades_por_tamano" in g) q("cambia por tamaño pero no trae cantidades_por_vaso");
    // El espresso, solo en shots: 1 = sencillo, 2 = doble. Las ocultas de ejemplo aún van en gramos.
    if (r.activa && g.tipo_capa === "espresso") {
      if (g.unidad !== null && g.unidad !== "shot") q("el espresso se mide en shots, no en ml ni g");
      for (const c of [g.cantidad, ...Object.values(g.cantidades_por_vaso ?? {})])
        if (c !== null && c !== 1 && c !== 2) q(`shots: 1 (sencillo) o 2 (doble), no ${c}`);
    }
    if (g.tipo_capa === "garnish" && g.escala !== "fija") q("el garnish es fijo");
  });

  // Lo que guardaría la app es lo mismo que ya hay: los campos de tamaño antiguos no contradicen a los vasos.
  if (r.activa && vasos.length && e.length === 0 && !isDeepStrictEqual(alinearVasos(r), r)) err("vasos y tamaños no cuadran (alinearVasos la cambiaría)");

  // El rendimiento de cada tamaño debe ser el espresso que se sirve en ese tamaño.
  const espresso = ings.find((g) => g?.tipo_capa === "espresso" && g.unidad === "g");
  if (espresso && e.length === 0)
    for (const t of r.tamanos_disponibles) {
      const servido = cantidadPara(espresso, r.rendimiento_base_oz, t);
      const { rendimiento_g } = parametrosPara(r, t);
      if (rendimiento_g !== undefined && rendimiento_g !== servido)
        err(`en ${t} oz rendimiento_g es ${rendimiento_g} pero se sirven ${servido} g de espresso`);
    }

  const hielo = ings.filter((g) => g?.tipo_capa === "hielo");
  if (hielo.length > 1) err("más de un insumo de hielo");
  if ((r.hielo_g ?? null) !== (hielo[0]?.cantidad ?? null)) err("hielo_g no coincide con el insumo de hielo");
  if (hielo.length && r.temperatura !== "frio") err("lleva hielo pero no es fría");
  const garnish = ings.some((g) => g?.tipo_capa === "garnish");
  if (garnish !== (r.garnish !== null)) err("garnish y el insumo garnish no coinciden");
  return e;
}

export function validarRecetas(lista: unknown): string[] {
  if (!Array.isArray(lista)) return ["el seed debe ser un array"];
  const e = lista.flatMap((r, i) => validarReceta(r, i));
  for (const campo of ["id", "slug"] as const) {
    const vistos = new Set<string>();
    for (const r of lista as Receta[]) {
      if (vistos.has(r[campo])) e.push(`${campo} repetido: ${r[campo]}`);
      vistos.add(r[campo]);
    }
  }
  return e;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ruta = process.argv[2] ?? new URL("../../shared/seed/recetas.json", import.meta.url);
  const recetas = JSON.parse(readFileSync(ruta, "utf8"));
  const errores = validarRecetas(recetas);
  if (errores.length) {
    console.error(errores.join("\n"));
    process.exit(1);
  }
  const porCat = Object.groupBy(recetas as Receta[], (r) => r.categoria);
  console.log(`OK · ${recetas.length} recetas válidas ·`, Object.entries(porCat).map(([c, l]) => `${c}: ${l!.length}`).join(", "));
}
