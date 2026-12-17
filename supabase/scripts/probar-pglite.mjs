// Prueba las migraciones y el seed sin Docker: los aplica sobre PGlite (Postgres en WASM) con un
// stub mínimo de Supabase (roles anon/authenticated, auth.uid(), storage, publicación
// supabase_realtime) y comprueba restricciones, RLS, búsqueda y que select * == recetas.json.
// La base principal se migra con datos dentro (fixtures/), como en un proyecto en marcha: las 21 recetas
// antiguas antes del menú, y las 65 del 2026-12-12 (lo que hay en la nube) antes de los vasos. Aparte se
// comprueba el mismo camino sobre una base vacía.
//   cd supabase/scripts && npm install && npm run probar
import { PGlite } from "@electric-sql/pglite";
import { unaccent } from "@electric-sql/pglite/contrib/unaccent";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { readFileSync, readdirSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { fileURLToPath } from "node:url";

const RAIZ = fileURLToPath(new URL("../..", import.meta.url)).replace(/\/$/, "");
const db = new PGlite({ extensions: { unaccent, pg_trgm } });

let fallos = 0;
const ok = (cond, msg) => { console.log(`${cond ? "✔" : "✘"} ${msg}`); if (!cond) fallos++; };
async function falla(sql, patron, msg) {
  try { await db.exec(sql); ok(false, `${msg} (no falló)`); }
  catch (e) { ok(patron.test(e.message), `${msg} → ${e.message.split("\n")[0]}`); }
}
const q = async (sql, params) => (await db.query(sql, params)).rows;

// ── Stub de Supabase ──
const STUB = `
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
  grant all on storage.objects to anon, authenticated; grant select on storage.buckets to anon, authenticated;
  create publication supabase_realtime;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`;
await db.exec(STUB);

// ── Migraciones ──
const dir = `${RAIZ}/supabase/migrations`;
const migraciones = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
const antiguas = JSON.parse(readFileSync(new URL("fixtures/recetas-2026-12-11.json", import.meta.url), "utf8"));
const enLaNube = JSON.parse(readFileSync(new URL("fixtures/recetas-2026-12-12.json", import.meta.url), "utf8"));
const insertar = (r) =>
  `insert into public.recetas select * from jsonb_populate_record(null::public.recetas, '${JSON.stringify(r).replaceAll("'", "''")}'::jsonb)`;
for (const f of migraciones) {
  if (f.includes("menu_anticafe")) {
    for (const r of antiguas) await db.exec(insertar(r));
    ok(true, `${antiguas.length} recetas antiguas cargadas antes de ${f}`);
  }
  if (f.includes("vasos_y_edicion")) {
    const [tras] = await q("select count(*)::int n, count(*) filter (where servicio = 'aqui' and activa)::int aqui from public.recetas");
    ok(tras.n === 21 && tras.aqui === 21, "tras la migración del menú siguen las 21 antiguas, con servicio = aqui");
    await db.exec("delete from public.recetas");
    for (const r of enLaNube) await db.exec(insertar(r));
    ok(true, `${enLaNube.length} recetas del 2026-12-12 cargadas antes de ${f}`);
  }
  try { await db.exec(readFileSync(`${dir}/${f}`, "utf8")); ok(true, `migración ${f}`); }
  catch (e) { ok(false, `migración ${f}: ${e.message}`); process.exit(1); }
}

// ── Vasos: la base en marcha queda igual que el seed nuevo, sin cargarlo, y solo cambia lo pedido ──
const json = JSON.parse(readFileSync(`${RAIZ}/shared/seed/recetas.json`, "utf8"));
const TOTAL = json.length;
const sinFecha = ({ actualizada_en, ...resto }) => resto;
const migradas = (await q("select to_jsonb(r) as r from public.recetas r order by orden")).map((f) => f.r);
const desiguales = json.filter((r, i) => !isDeepStrictEqual(sinFecha(r), sinFecha(migradas[i] ?? {})));
ok(desiguales.length === 0, `migrar con datos = recetas.json, sin volver a cargar el seed (distintas: ${desiguales.map((r) => r.slug).join(", ") || "ninguna"})`);
const cambios = new Map();
for (const antes of enLaNube) {
  const ahora = migradas.find((r) => r.id === antes.id);
  for (const k of Object.keys(ahora))
    if (k !== "actualizada_en" && !isDeepStrictEqual(antes[k], ahora[k])) cambios.set(k, [...(cambios.get(k) ?? []), antes.slug]);
}
const americanos = "americano,americano-frio";
ok([...cambios.keys()].sort().join() === "categoria,ingredientes,rendimiento,rendimiento_base_oz,tamanos_disponibles,vasos", `solo cambian: ${[...cambios.keys()].join(", ")}`);
ok(cambios.get("categoria").join() === "limonada", "de sección solo cambia la limonada");
ok(["rendimiento", "rendimiento_base_oz", "tamanos_disponibles"].every((k) => cambios.get(k).join() === americanos), "los tamaños solo cambian en los dos americanos");
ok(cambios.get("ingredientes").join() === americanos + ",gin-tonic-raspberry,gin-tonic-toronja,pink-lemonade,dirty-lemonade", `insumos cambiados: ${cambios.get("ingredientes").join(", ")}`);
// Repetir la migración de datos no pisa lo que ya haya editado el equipo.
const datos = readFileSync(`${dir}/${migraciones.find((f) => f.includes("datos_vasos"))}`, "utf8").split("-- ── El espresso, solo en shots")[0];
await db.exec("begin");
await db.exec(`update public.recetas set vasos = '{taza_8}' where slug = 'latte'`);
await db.exec(datos);
const [edit] = await q("select vasos from public.recetas where slug = 'latte'");
ok(edit.vasos.join() === "taza_8", "repetir la migración de datos no pisa un vaso ya elegido");
await db.exec("rollback");

// ── Seed (dos veces: debe ser idempotente) ──
const seed = readFileSync(`${RAIZ}/supabase/seed.sql`, "utf8");
await db.exec(seed); await db.exec(seed);
const [{ n }] = await q("select count(*)::int as n from public.recetas");
ok(n === TOTAL, `seed aplicado dos veces sobre esa base, sin duplicar: ${n} recetas`);

const limpia = new PGlite({ extensions: { unaccent, pg_trgm } });
await limpia.exec(STUB);
for (const f of migraciones) await limpia.exec(readFileSync(`${dir}/${f}`, "utf8"));
await limpia.exec(seed);
ok((await limpia.query("select count(*)::int n from public.recetas")).rows[0].n === TOTAL, "lo mismo sobre una base vacía");

// ── La salida de la tabla es exactamente recetas.json (salvo actualizada_en) ──
const filas = await q("select to_jsonb(r) as r from public.recetas r order by orden");
const distintas = json.filter((r, i) => !isDeepStrictEqual(sinFecha(r), sinFecha(filas[i]?.r ?? {})));
ok(distintas.length === 0, `to_jsonb(fila) == recetas.json para las ${TOTAL} (distintas: ${distintas.map((r) => r.slug).join(", ") || "ninguna"})`);
ok(Object.keys(filas[0].r).sort().join() === Object.keys(json[0]).sort().join(), "mismas columnas que campos de Receta");

// ── Restricciones ──
// Receta de referencia con tamaños y parámetros por tamaño: el latte antiguo (8, 12 y 16 oz).
const ref = { ...antiguas.find((r) => r.slug === "latte"), servicio: "aqui", vasos: [], activa: false };
const base = (cambios) => insertar({ ...ref, id: "00000000-0000-0000-0000-000000000001", slug: "prueba", ...cambios });
const vale = async (cambios, msg) => {
  await db.exec("begin");
  try { await db.exec(base(cambios)); ok(true, msg); } catch (e) { ok(false, `${msg} → ${e.message}`); }
  await db.exec("rollback");
};
await vale({}, "insert válido de referencia");
await falla(base({ categoria: "te" }), /invalid input value for enum/, "categoría fuera del enum");
await falla(base({ ingredientes: [] }), /recetas_ingredientes_validos/, "ingredientes vacíos");
await falla(base({ tamanos_disponibles: [10, 12], ingredientes: [ref.ingredientes[1]], parametros_por_tamano: {} }), /recetas_tamanos_validos/, "tamaño 10 oz");
await falla(base({ tamanos_disponibles: [8, 16] }), /recetas_tamanos_validos/, "rendimiento base fuera de los tamaños");
await falla(base({ ingredientes: [{ nombre: "Espresso", cantidad: 36, unidad: "g", tipo_capa: "espresso", escala: "por_tamano" }] }),
  /recetas_ingredientes_validos/, "por_tamano sin cantidades_por_tamano");
await falla(base({ ingredientes: [{ nombre: "Espresso", cantidad: 36, unidad: "g", tipo_capa: "espresso", escala: "por_tamano", cantidades_por_tamano: { 8: 36, 12: 36 } }] }),
  /recetas_ingredientes_validos/, "por_tamano sin cantidad para 16 oz");
await falla(base({ ingredientes: [{ nombre: "Leche", cantidad: "mucha", unidad: "ml", tipo_capa: "leche", escala: "proporcional" }] }),
  /recetas_ingredientes_validos/, "cantidad no numérica");
await falla(base({ ingredientes: [{ nombre: "Leche", cantidad: 100, unidad: "taza", tipo_capa: "leche", escala: "proporcional" }] }),
  /recetas_ingredientes_validos/, "unidad desconocida");
await falla(base({ parametros: { ratio: "1:2", temperatura: 90 } }), /recetas_parametros_validos/, "parámetro desconocido");
await falla(base({ ingredientes: { nombre: "x" } }), /recetas_ingredientes_validos/, "ingredientes como objeto (no array)");
await falla(base({ ingredientes: ["Leche"] }), /recetas_ingredientes_validos/, "ingrediente como texto");
await falla(base({ parametros: [1, 2] }), /recetas_parametros_validos/, "parametros como array");
const PPT = /recetas_parametros_por_tamano_validos/;
await falla(base({ parametros_por_tamano: { 4: { dosis_g: 9 } } }), PPT, "parámetros para un tamaño no disponible");
await falla(base({ parametros_por_tamano: { 12: { dosis_g: 18 } } }), PPT, "parámetros por tamaño para el tamaño base");
await falla(base({ parametros_por_tamano: { 16: {} } }), PPT, "parámetros por tamaño vacíos");
await falla(base({ parametros_por_tamano: { 16: { dosis_g: "27" } } }), PPT, "parámetro por tamaño no numérico");
await falla(base({ parametros_por_tamano: { 16: { dosis: 27 } } }), PPT, "parámetro por tamaño desconocido");
await falla(base({ parametros_por_tamano: [] }), PPT, "parámetros por tamaño como array");
const conc = (c) => [{ nombre: "Matcha", cantidad: 3, unidad: "g", tipo_capa: "concentrado", escala: "fija", ...c }];
for (const c of [{ variante: "matcha" }, {}]) {
  await vale({ ingredientes: conc(c) }, `concentrado ${c.variante ? "con" : "sin"} variante`);
}
await falla(base({ ingredientes: conc({ variante: "te" }) }), /recetas_ingredientes_validos/, "variante desconocida");
await falla(base({ ingredientes: conc({ variante: null }) }), /recetas_ingredientes_validos/, "variante null");
await falla(base({ ingredientes: conc({ variante: "cacao", tipo_capa: "garnish" }) }), /recetas_ingredientes_validos/, "variante fuera de un concentrado");
// Menú del anticafé: sin tamaño, sin cifra, alternativas y 32 oz
const ING = /recetas_ingredientes_validos/, TAM = /recetas_tamanos_validos/;
const sinTam = { rendimiento_base_oz: null, rendimiento: "", tamanos_disponibles: [], parametros_por_tamano: {} };
const uno = (c) => [{ nombre: "Tónica", cantidad: null, unidad: null, tipo_capa: "agua", escala: "fija", ...c }];
await vale({ ...sinTam, ingredientes: uno({}), pasos: [], vaso: "", temperatura: null, servicio: "llevar" }, "sin tamaño, temperatura, vaso ni pasos; para llevar");
await vale({ ingredientes: uno({ medida: "alargar", opcion: "agua" }) }, "ingrediente sin cifra con medida y opcion");
await vale({ rendimiento_base_oz: 16, rendimiento: "16 oz / 32 oz", tamanos_disponibles: [16, 32], parametros_por_tamano: {},
  ingredientes: uno({ cantidad: 30, unidad: "ml", escala: "por_tamano", cantidades_por_tamano: { 16: 30, 32: 50 } }) }, "16 y 32 oz con cifras por tamaño");
for (const unidad of ["sobre", "lata", "rodaja", "diente"]) await vale({ ingredientes: uno({ cantidad: 1, unidad }) }, `unidad ${unidad}`);
for (const tipo_capa of ["licor", "fruta"]) await vale({ ingredientes: uno({ cantidad: 30, unidad: "ml", tipo_capa }) }, `capa ${tipo_capa}`);
await vale({ ingredientes: conc({ variante: "jamaica" }) }, "concentrado de jamaica");
await falla(base({ ingredientes: conc({ variante: "jamaica", tipo_capa: "fruta" }) }), ING, "variante jamaica fuera de un concentrado");
await falla(base({ ingredientes: uno({ tipo_capa: "alcohol" }) }), ING, "capa desconocida");
// Vasos: recetas como las que guardará la app
const VAS = /recetas_vasos_validos/, CPV = /recetas_cantidades_por_vaso_validas/, VYT = /recetas_vasos_y_tamanos/, SHOT = /recetas_espresso_en_shots/;
const lecheEn = (c) => ({ nombre: "Leche", cantidad: 180, unidad: "ml", tipo_capa: "leche", escala: "fija", ...c });
const shot = (c) => ({ nombre: "Espresso", cantidad: 1, unidad: "shot", tipo_capa: "espresso", escala: "fija", ...c });
const nuevaCon = (vasos, ingredientes, c) => ({ ...sinTam, activa: true, vaso: "", pasos: [], parametros: {}, vasos, ingredientes, ...c });
const DOS = ["taza_6_7", "llevar_12"];
await vale(nuevaCon(["taza_6_7"], [lecheEn(), shot()]), "nueva: un vaso, misma cantidad");
await vale(nuevaCon(DOS, [lecheEn({ cantidades_por_vaso: { taza_6_7: 180, llevar_12: 260 } }), shot({ cantidades_por_vaso: { taza_6_7: 1, llevar_12: 2 } })]), "nueva: aquí y llevar, con cifras y shots por vaso");
await vale(nuevaCon(DOS, [lecheEn({ cantidades_por_vaso: { taza_6_7: 180, llevar_12: null } }), shot()]), "insumo que no va en el segundo vaso");
await vale(nuevaCon(DOS, [lecheEn({ cantidad: null, cantidades_por_vaso: { taza_6_7: null, llevar_12: 260 } })]), "insumo que no va en el primer vaso: cantidad null y conserva la unidad");
await vale(nuevaCon(["vaso_largo"], uno({ medida: "alargar" })), "insumo sin cifra en un vaso sin capacidad conocida");
await vale(nuevaCon([], [lecheEn()], { categoria: "comida", temperatura: null }), "comida sin vaso");
await falla(base(nuevaCon(["taza_9"], [lecheEn()])), VAS, "vaso fuera del catálogo");
await falla(base(nuevaCon(["taza_8", "taza_8"], [lecheEn()])), VAS, "vaso repetido");
await falla(base(nuevaCon(DOS, [lecheEn({ cantidades_por_vaso: { taza_6_7: 180 } })])), CPV, "falta la cantidad de un vaso");
await falla(base(nuevaCon(["taza_6_7"], [lecheEn({ cantidades_por_vaso: { taza_6_7: 180, llevar_12: 260 } })])), CPV, "cantidad para un vaso que la receta no tiene");
await falla(base(nuevaCon([], [lecheEn({ cantidades_por_vaso: { taza_6_7: 180 } })])), CPV, "cantidades por vaso en una receta sin vasos");
for (const [c, m] of [[0, "cero"], [-5, "negativa"], ["260", "como texto"]])
  await falla(base(nuevaCon(DOS, [lecheEn({ cantidades_por_vaso: { taza_6_7: 180, llevar_12: c } })])), CPV, `cantidad ${m} en un vaso`);
await falla(base(nuevaCon(DOS, [lecheEn({ cantidad: null, cantidades_por_vaso: { taza_6_7: null, llevar_12: null } })])), CPV, "insumo que no va en ningún vaso");
await falla(base(nuevaCon(DOS, [lecheEn({ cantidad: 200, cantidades_por_vaso: { taza_6_7: 180, llevar_12: 260 } })])), CPV, "cantidad distinta de la del primer vaso");
await falla(base(nuevaCon(DOS, [lecheEn({ cantidad: null, unidad: null, cantidades_por_vaso: { taza_6_7: null, llevar_12: 260 } })])), ING, "cifra en otro vaso, pero sin unidad");
await falla(base(nuevaCon(["taza_6_7"], [lecheEn({ cantidades_por_vaso: [180] })])), CPV, "cantidades_por_vaso como array");
const coctel = { ...json.find((r) => r.slug === "pink-lemonade"), id: "00000000-0000-0000-0000-000000000002", slug: "coctel" };
const fresa = (c) => coctel.ingredientes.map((i) => (i.nombre === "Fresa" ? { ...i, ...c } : i));
await vale(coctel, "cóctel de 16 y 32 oz");
await falla(base({ ...coctel, ingredientes: fresa({ cantidades_por_vaso: { llevar_16: 30, llevar_32: 60 } }) }), CPV, "cantidades por vaso y por tamaño en desacuerdo");
await falla(base({ ...coctel, ingredientes: fresa({ cantidades_por_vaso: undefined }) }), CPV, "cambia por tamaño pero no por vaso");
await falla(base({ ...coctel, vasos: ["vaso_corto", "llevar_16"], ingredientes: [lecheEn()] }), VYT, "tamaños antiguos que no son los de sus vasos");
await falla(base(nuevaCon(["taza_5"], [shot({ cantidad: 40, unidad: "ml" })])), SHOT, "espresso en ml");
await falla(base(nuevaCon(["taza_5"], [shot({ cantidad: 3 })])), SHOT, "tres shots");
await falla(base(nuevaCon(["taza_5"], [shot({ cantidad: 1.5 })])), SHOT, "shot y medio");
await falla(base(nuevaCon(DOS, [shot({ cantidades_por_vaso: { taza_6_7: 1, llevar_12: 3 } })])), SHOT, "tres shots en un vaso");
await vale(nuevaCon(["taza_espresso"], [{ ...shot({ cantidad: null, unidad: null }) }]), "espresso sin cifra (cortado)");
await falla("update public.recetas set activa = true where slug = 'v60'", VYT, "mostrar el V60 oculto sin corregir el tamaño");
await falla("update public.recetas set activa = true where slug = 'espresso-tonic'", SHOT, "mostrar una oculta con el espresso en gramos");
await falla(base({ servicio: "domicilio" }), /invalid input value for enum/, "servicio desconocido");
await falla(base({ ...sinTam, rendimiento: "12 oz", ingredientes: uno({}) }), TAM, "sin tamaño base pero con rendimiento");
await falla(base({ ...sinTam, tamanos_disponibles: [12], ingredientes: uno({}) }), TAM, "sin tamaño base pero con tamaños");
await falla(base({ tamanos_disponibles: [], parametros_por_tamano: {}, ingredientes: uno({}) }), TAM, "con tamaño base pero sin tamaños");
await falla(base({ rendimiento: "" }), TAM, "con tamaño base y rendimiento vacío");
await falla(base({ ...sinTam, ingredientes: uno({ cantidad: 1, unidad: "ml", escala: "proporcional" }) }), ING, "proporcional en una receta sin tamaño");
await falla(base({ ...sinTam, ingredientes: uno({}), parametros_por_tamano: { 12: { dosis_g: 18 } } }), PPT, "parámetros por tamaño en una receta sin tamaño");
await falla(base({ ingredientes: uno({ unidad: "ml" }) }), ING, "unidad sin cantidad");
await falla(base({ ingredientes: uno({ cantidad: 5 }) }), ING, "cantidad sin unidad");
await falla(base({ ingredientes: uno({ cantidad: 5, unidad: "ml", medida: "pizca" }) }), ING, "medida junto a una cifra");
await falla(base({ ingredientes: uno({ medida: " " }) }), ING, "medida en blanco");
await falla(base({ ingredientes: uno({ opcion: "" }) }), ING, "opcion vacía");
await falla(base({ ingredientes: uno({ escala: "proporcional" }) }), ING, "sin cifra pero proporcional");
await falla(base({ ingredientes: [{ nombre: "Tónica", tipo_capa: "agua", escala: "fija" }] }), ING, "sin la clave cantidad");
await falla(base({ pasos: [""] }), /recetas_pasos_no_vacios/, "paso vacío");
await falla(base({ slug: "Latte Vainilla" }), /recetas_slug_formato/, "slug con mayúsculas y espacio");
await falla(base({ slug: "latte" }), /recetas_slug_unico/, "slug repetido");

// ── Trigger actualizada_en ──
await db.exec("update public.recetas set actualizada_en = '2000-01-01' where slug = 'latte'");
const [{ hoy }] = await q("select actualizada_en > now() - interval '1 minute' as hoy from public.recetas where slug = 'latte'");
ok(hoy, "trigger pone actualizada_en = now() en cada update");

// ── Índices y búsqueda ──
const idx = (await q("select indexname from pg_indexes where tablename = 'recetas'")).map((r) => r.indexname);
ok(["recetas_nombre_busqueda_idx", "recetas_categoria_orden_idx", "recetas_orden_idx"].every((i) => idx.includes(i)), `índices: ${idx.join(", ")}`);
await db.exec("set enable_seqscan = off");
const plan = (await q(`explain select * from public.recetas where public.f_unaccent(lower(nombre)) like '%cafe%'`)).map((r) => r["QUERY PLAN"]).join(" ");
ok(/recetas_nombre_busqueda_idx/.test(plan), "LIKE sin acentos usa el índice trigram");
const plan2 = (await q(`explain select * from public.recetas where categoria = 'cold_brew' order by orden`)).map((r) => r["QUERY PLAN"]).join(" ");
ok(/recetas_categoria_orden_idx/.test(plan2), "filtro por categoría usa recetas_categoria_orden_idx");
await db.exec("reset enable_seqscan");
const buscar = async (t) => (await q("select nombre from public.buscar_recetas($1)", [t])).map((r) => r.nombre);
let r;
r = await buscar("CAFE"); ok(r.includes("Café de filtro del día"), `buscar «CAFE» → ${r.join(" · ")}`);
r = await buscar("capuchino"); ok(r[0] === "Cappuccino", `buscar «capuchino» (errata) → ${r.join(" · ")}`);
r = await buscar("latte"); ok(r[0] === "Latte" && r.length >= 4, `buscar «latte» → ${r.join(" · ")}`);
const [lat] = await q("select servicio, activa from public.buscar_recetas('mezcalita maracuya')");
ok(lat?.servicio === "aqui" && lat.activa, `buscar_recetas devuelve la columna servicio → ${JSON.stringify(lat)}`);
r = await buscar("limon"); ok(r.includes("Limonada"), `buscar «limon» → ${r.join(" · ")}`);
r = await buscar("70 %"); ok(r.length === 0 || !r.includes("Latte"), `buscar «70 %» no actúa como comodín → ${r.join(" · ") || "(nada)"}`);
r = await buscar("   "); ok(r.length === 0, "buscar vacío → nada");

// ── Realtime ──
const pub = await q("select tablename from pg_publication_tables where pubname = 'supabase_realtime'");
ok(pub.some((p) => p.tablename === "recetas"), "recetas está en la publicación supabase_realtime");

// ── RLS ──
const ENC = "11111111-1111-1111-1111-111111111111", OTRO = "22222222-2222-2222-2222-222222222222";
await db.exec(`insert into auth.users values ('${ENC}'), ('${OTRO}');
               insert into public.encargados (user_id, nombre) values ('${ENC}', 'Encargada')`);
const como = async (rol, sub, fn) => {
  await db.exec(`set role ${rol}; select set_config('request.jwt.claim.sub', '${sub ?? ""}', false)`);
  try { return await fn(); } finally { await db.exec("reset role"); }
};
const nueva = base(nuevaCon(["taza_6_7"], [lecheEn(), shot()], { id: "00000000-0000-0000-0000-0000000000aa", slug: "nueva", actualizada_en: "2001-01-01T00:00:00+00:00" }));

await como("anon", null, async () => {
  const [{ n }] = await q("select count(*)::int n from public.recetas");
  ok(n === TOTAL, `anon lee las ${n} recetas`);
  await falla(nueva, /permission denied/, "anon no inserta");
  await falla("update public.recetas set nombre = 'x'", /permission denied/, "anon no edita");
  await falla("delete from public.recetas", /permission denied/, "anon no borra");
  await falla("truncate public.recetas", /permission denied/, "anon no trunca");
  await falla("select * from public.encargados", /permission denied/, "anon no ve encargados");
  const [{ e }] = await q("select public.es_encargado() e"); ok(e === false, "es_encargado() = false para anon");
  await falla("insert into storage.objects (bucket_id, name) values ('fotos-recetas', 'x.jpg')", /row-level security/, "anon no sube fotos");
});

await como("authenticated", OTRO, async () => {
  const [{ n }] = await q("select count(*)::int n from public.recetas"); ok(n === TOTAL, "autenticado no encargado lee");
  await falla(nueva, /row-level security/, "autenticado no encargado no inserta");
  const upd = await db.query("update public.recetas set nombre = 'x' where slug = 'latte'");
  ok(upd.affectedRows === 0, "autenticado no encargado: update no afecta filas");
  await falla("delete from public.recetas", /permission denied/, "autenticado no encargado no borra");
  await falla(`insert into public.encargados (user_id) values ('${OTRO}')`, /permission denied/, "no puede hacerse encargado por la API");
  await falla("insert into storage.objects (bucket_id, name) values ('fotos-recetas', 'x.jpg')", /row-level security/, "no encargado no sube fotos");
  const foto = await db.query("update storage.objects set name = 'y.jpg' where bucket_id = 'fotos-recetas'");
  ok(foto.affectedRows === 0, "no encargado no reemplaza fotos");
  const [{ e }] = await q("select public.es_encargado() e"); ok(e === false, "es_encargado() = false");
});

await como("authenticated", ENC, async () => {
  const [{ e }] = await q("select public.es_encargado() e"); ok(e === true, "es_encargado() = true para la encargada");
  await db.exec(nueva); ok(true, "encargada inserta receta");
  const [leida] = await q("select actualizada_en::text f, extract(year from actualizada_en)::int a from public.recetas where slug = 'nueva'");
  ok(leida.a > 2001, "la fecha al crear la pone la base, no la tablet");
  // Como lo hará la app: solo guarda si nadie la cambió desde que la leyó.
  const guardar = (nombre) => db.query(`update public.recetas set nombre = $1 where slug = 'nueva' and actualizada_en = $2::timestamptz`, [nombre, leida.f]);
  ok((await guardar("Nueva bebida")).affectedRows === 1, "encargada edita con la fecha que leyó");
  ok((await guardar("Pisada")).affectedRows === 0, "si otra tablet la cambió, la misma fecha ya no guarda nada");
  const oculta = await db.query("update public.recetas set activa = false where slug = 'nueva'");
  ok(oculta.affectedRows === 1, "encargada oculta");
  await falla("delete from public.recetas where slug = 'nueva'", /permission denied/, "encargada no borra por la API");
  await falla(`insert into public.encargados (user_id) values ('${OTRO}')`, /permission denied/, "encargada no nombra a otros encargados");
  await db.exec("insert into storage.objects (bucket_id, name) values ('fotos-recetas', 'latte.jpg')"); ok(true, "encargada sube foto a fotos-recetas");
  const foto = await db.query("update storage.objects set owner = auth.uid() where bucket_id = 'fotos-recetas' and name = 'latte.jpg'");
  ok(foto.affectedRows === 1, "encargada reemplaza una foto");
  await falla("insert into storage.objects (bucket_id, name) values ('otro-bucket', 'x.jpg')", /row-level security|foreign key/, "encargada no escribe en otros buckets");
  const own = await q("select count(*)::int n from public.encargados"); ok(own[0].n === 1, "encargada ve solo su fila de encargados");
});

const [bucket] = await q("select public, allowed_mime_types from storage.buckets where id = 'fotos-recetas'");
ok(bucket?.public === true, `bucket fotos-recetas público (${bucket?.allowed_mime_types})`);

console.log(fallos ? `\n${fallos} comprobaciones fallaron` : "\nTodo OK");
process.exit(fallos ? 1 : 0);
