// La base de verdad sin Supabase: las migraciones de supabase/ sobre PGlite (Postgres en WASM),
// con los roles y los esquemas mínimos que pone Supabase. Nada sale de este ordenador.
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { unaccent } from "@electric-sql/pglite/contrib/unaccent";
import { readFileSync, readdirSync } from "node:fs";

const supabase = new URL("../../supabase/", import.meta.url);
export const EQUIPO = "00000000-0000-4000-8000-000000000001";
export const OTRO = "00000000-0000-4000-8000-000000000002";

export async function levantarBase() {
  const db = new PGlite({ extensions: { unaccent, pg_trgm } });
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create schema auth; create schema storage; create schema extensions;
    grant usage on schema public, auth, storage, extensions to anon, authenticated, service_role;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant execute on function auth.uid() to anon, authenticated;
    create table storage.buckets (id text primary key, name text not null, public boolean default false,
      file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid primary key default gen_random_uuid(),
      bucket_id text references storage.buckets(id), name text, owner uuid);
    alter table storage.objects enable row level security;
    grant all on storage.objects to anon, authenticated;
    create publication supabase_realtime;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  `);
  const dir = new URL("migrations/", supabase);
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) await db.exec(readFileSync(new URL(f, dir), "utf8"));
  await db.exec(readFileSync(new URL("seed.sql", supabase), "utf8"));
  await db.exec(`insert into auth.users values ('${EQUIPO}'), ('${OTRO}');
    insert into public.encargados (user_id, nombre) values ('${EQUIPO}', 'Equipo de barra');`);
  return db;
}

/** Ejecuta una sentencia como lo haría la API: con el rol y el usuario de la petición. */
export async function como(db, usuario, sql, parametros = []) {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [usuario ?? ""]);
    await tx.exec(`set local role ${usuario ? "authenticated" : "anon"}`);
    return (await tx.query(sql, parametros)).rows;
  });
}

const JSONB = ["ingredientes", "parametros", "parametros_por_tamano"];
const LISTAS = { vasos: "text[]", pasos: "text[]", alergenos: "text[]", leches_alternativas: "text[]", tamanos_disponibles: "smallint[]" };
const literal = (k, v) => (v === null ? null : JSONB.includes(k) ? JSON.stringify(v) : v);
const tipo = (k) => (JSONB.includes(k) ? "::jsonb" : LISTAS[k] ? `::${LISTAS[k]}` : "");
const conDatos = (filas) => filas.map((f) => ({ ...f, actualizada_en: f.actualizada_en }));
const COLUMNAS = "to_jsonb(r) as fila";

/** insert … returning *, como PostgREST. */
export async function insertar(db, usuario, fila) {
  const claves = Object.keys(fila);
  const filas = await como(
    db, usuario,
    `insert into public.recetas as r (${claves.join(", ")}) values (${claves.map((k, i) => `$${i + 1}${tipo(k)}`).join(", ")}) returning ${COLUMNAS}`,
    claves.map((k) => literal(k, fila[k])),
  );
  return conDatos(filas.map((f) => f.fila));
}

/** update … where <filtros> returning *. */
export async function actualizar(db, usuario, filtros, cambios) {
  const c = Object.keys(cambios), w = Object.keys(filtros);
  const filas = await como(
    db, usuario,
    `update public.recetas as r set ${c.map((k, i) => `${k} = $${i + 1}${tipo(k)}`).join(", ")}
     where ${w.map((k, i) => `r.${k} = $${c.length + i + 1}`).join(" and ")} returning ${COLUMNAS}`,
    [...c.map((k) => literal(k, cambios[k])), ...w.map((k) => filtros[k])],
  );
  return filas.map((f) => f.fila);
}

export async function leer(db, donde = "true", parametros = []) {
  return (await db.query(`select ${COLUMNAS} from public.recetas r where ${donde} order by orden`, parametros)).rows.map((f) => f.fila);
}
