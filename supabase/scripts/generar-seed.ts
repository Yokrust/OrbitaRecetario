/**
 * Genera supabase/seed.sql a partir de shared/seed/recetas.json (la única fuente de verdad).
 *
 *   node supabase/scripts/generar-seed.ts           → valida el JSON y reescribe seed.sql
 *   node supabase/scripts/generar-seed.ts --check   → falla si seed.sql no está al día
 *
 * El seed es un upsert por id: se puede volver a ejecutar sin duplicar recetas.
 * `actualizada_en` no se copia: la pone la base de datos.
 */
import { readFileSync, writeFileSync } from "node:fs";
import type { Receta } from "../../shared/tipos.ts";
import { validarRecetas } from "./validar-seed.ts";

const JSON_PATH = new URL("../../shared/seed/recetas.json", import.meta.url);
const SQL_PATH = new URL("../seed.sql", import.meta.url);

const texto = (v: string | null) => (v === null ? "null" : `'${v.replaceAll("'", "''")}'`);
const numero = (v: number | null) => (v === null ? "null" : String(v));
const jsonb = (v: unknown) => `${texto(JSON.stringify(v))}::jsonb`;
const textos = (v: string[]) => (v.length ? `array[${v.map(texto).join(", ")}]::text[]` : `'{}'::text[]`);
const enteros = (v: number[]) => !v.length ? `'{}'::smallint[]` : `array[${v.join(", ")}]::smallint[]`;

const COLUMNAS = [
  "id", "slug", "nombre", "categoria", "servicio", "temperatura", "rendimiento_base_oz", "rendimiento",
  "tamanos_disponibles", "vasos", "vaso", "hielo_g", "garnish", "ingredientes", "pasos", "parametros",
  "parametros_por_tamano", "foto_url", "leches_alternativas", "alergenos", "notas", "activa", "orden",
] as const;

function fila(r: Receta): string {
  const valores = [
    `${texto(r.id)}::uuid`,
    texto(r.slug),
    texto(r.nombre),
    `${texto(r.categoria)}::public.categoria_receta`,
    `${texto(r.servicio)}::public.servicio_receta`,
    `${texto(r.temperatura)}::public.temperatura_receta`,
    numero(r.rendimiento_base_oz),
    texto(r.rendimiento),
    enteros(r.tamanos_disponibles),
    textos(r.vasos),
    texto(r.vaso),
    numero(r.hielo_g),
    texto(r.garnish),
    jsonb(r.ingredientes),
    textos(r.pasos),
    jsonb(r.parametros),
    jsonb(r.parametros_por_tamano ?? {}),
    texto(r.foto_url),
    textos(r.leches_alternativas),
    textos(r.alergenos),
    texto(r.notas),
    String(r.activa),
    numero(r.orden),
  ];
  return `  -- ${r.nombre}\n  (\n    ${valores.join(",\n    ")}\n  )`;
}

export function generarSeed(recetas: Receta[]): string {
  const actualizar = COLUMNAS.filter((c) => c !== "id").map((c) => `  ${c} = excluded.${c}`).join(",\n");
  return `-- ─────────────────────────────────────────────────────────────────────────────
-- GENERADO por supabase/scripts/generar-seed.ts a partir de shared/seed/recetas.json.
-- No lo edites a mano: cambia el JSON y ejecuta  node supabase/scripts/generar-seed.ts
-- ${recetas.length} recetas. Upsert por id: se puede ejecutar varias veces.
-- OJO: sobrescribe lo que el equipo haya editado en ellas desde la app. Solo para una base nueva.
-- ─────────────────────────────────────────────────────────────────────────────

insert into public.recetas (
  ${COLUMNAS.join(", ")}
)
values
${recetas.map(fila).join(",\n")}
on conflict (id) do update set
${actualizar};
`;
}

const recetas = JSON.parse(readFileSync(JSON_PATH, "utf8"));
const errores = validarRecetas(recetas);
if (errores.length) {
  console.error("shared/seed/recetas.json no cumple el contrato:\n" + errores.join("\n"));
  process.exit(1);
}
const sql = generarSeed(recetas);

if (process.argv.includes("--check")) {
  let actual = "";
  try { actual = readFileSync(SQL_PATH, "utf8"); } catch {}
  if (actual !== sql) {
    console.error("supabase/seed.sql no está al día: ejecuta  node supabase/scripts/generar-seed.ts");
    process.exit(1);
  }
  console.log(`seed.sql al día (${recetas.length} recetas)`);
} else {
  writeFileSync(SQL_PATH, sql);
  console.log(`seed.sql generado con ${recetas.length} recetas`);
}
