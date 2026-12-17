// Guardado de punta a punta: supabase-js de verdad contra un servidor local con las migraciones.
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, test } from "node:test";
import { despensa } from "@/lib/despensa";
import { crearClienteEquipo, entrarCon } from "@/lib/equipo";
import * as F from "@/lib/formulario";
import { guardar, mostrar } from "@/lib/guardar";
import { leer } from "./base.mjs";
import { CODIGO, levantarServidor } from "./servidor.mjs";

let s, sb;
const clientes = [];
const tablet = async () => {
  const c = await crearClienteEquipo(s.url, "anonima");
  clientes.push(c);
  return c;
};
const receta = async (slug) => (await leer(s.db, "slug = $1", [slug]))[0];
const todas = () => leer(s.db);
const tocar = (f, n = 1) => F.ponCantidad(f, f.insumos[0].clave, f.insumos[0].cifras[f.vista] + n, f.insumos[0].unidad);
async function bebida(nombre) {
  let f = F.ponTemperatura(F.ponSeccion(F.ponNombre(F.formularioNuevo(), nombre), "espresso"), "frio");
  const r = F.anadirInsumo(f, despensa(await todas(), false)[0]);
  return F.ponCantidad(r.f, r.clave, 150, "ml");
}

before(async () => {
  s = await levantarServidor();
  sb = await tablet();
  assert.equal(await entrarCon(sb, CODIGO), "ok");
});
beforeEach(() => Object.assign(s.fallos, { perder: 0, caducada: false, red: false, sinPermiso: false }));
after(async () => {
  for (const c of clientes) await c.auth.stopAutoRefresh();
  await s.cerrar();
});

describe("código del equipo", () => {
  test("bien, mal, con espacios, sin red y sin permiso", async () => {
    const otra = await tablet();
    assert.equal(await entrarCon(otra, "no-es-este"), "mal");
    assert.equal(await entrarCon(otra, ` ${CODIGO} `), "ok");
    s.fallos.red = true;
    assert.equal(await entrarCon(otra, CODIGO), "sin-red");
    Object.assign(s.fallos, { red: false, sinPermiso: true });
    assert.equal(await entrarCon(otra, CODIGO), "sin-permiso");
  });
});

describe("crear", () => {
  test("se guarda al final de su sección y con dirección propia", async () => {
    const antes = await todas();
    const r = await guardar(sb, await bebida("Latte de prueba"), { todas: antes });
    assert.equal(r.tipo, "guardada");
    assert.equal(r.receta.slug, "latte-de-prueba");
    assert.equal(r.receta.orden, Math.max(...antes.map((x) => x.orden)) + 1);
    assert.ok(r.receta.actualizada_en);
  });

  test("nombre repetido: lo dice y no escribe", async () => {
    const n = s.escrituras.length;
    const r = await guardar(sb, await bebida("latte FRIO"), { todas: await todas() });
    assert.deepEqual([r.tipo, r.receta.slug], ["repetida", "latte-frio"]);
    assert.equal(s.escrituras.length, n);
  });

  test("otra tablet creó la misma y esta aún no lo sabe", async () => {
    const viejas = await todas();
    assert.equal((await guardar(sb, await bebida("Horchata café"), { todas: viejas })).tipo, "guardada");
    const r = await guardar(sb, await bebida("Horchata cafe"), { todas: viejas });
    assert.deepEqual([r.tipo, r.receta?.slug], ["repetida", "horchata-cafe"]);
  });

  test("la dirección la ocupa una oculta: usa otra", async () => {
    const oculta = (await todas()).find((x) => !x.activa && x.temperatura === "frio");
    const r = await guardar(sb, await bebida(oculta.nombre), { todas: await todas() });
    assert.equal(r.tipo, "guardada");
    assert.notEqual(r.receta.slug, oculta.slug);
    // Y aunque la tablet no supiera de ella.
    const f = await bebida(oculta.nombre + " ");
    const sinElla = (await todas()).filter((x) => F.repetida(f, [x]) === null && x.slug !== oculta.slug);
    assert.equal((await guardar(sb, f, { todas: sinElla })).tipo, "repetida");
  });

  test("si la respuesta se pierde, repetir no duplica y guarda lo último", async () => {
    let f = await bebida("Se corta el wifi");
    s.fallos.perder = 1;
    assert.equal((await guardar(sb, f, { todas: await todas() })).tipo, "sin-red");
    assert.ok(await receta("se-corta-el-wifi"), "sí había llegado");
    f = tocar(f, 10);
    const r = await guardar(sb, f, { todas: await todas() });
    assert.deepEqual([r.tipo, r.receta.ingredientes[0].cantidad], ["guardada", 160]);
    assert.equal((await todas()).filter((x) => x.nombre === "Se corta el wifi").length, 1);
  });
});

describe("editar", () => {
  test("abrir y guardar sin tocar nada no escribe, en ninguna de las visibles", async () => {
    const n = s.escrituras.length;
    const lista = (await todas()).filter((r) => r.activa);
    for (const r of lista) {
      const x = await guardar(sb, F.formularioDe(r), { todas: lista });
      assert.equal(x.tipo, "guardada", r.slug);
      assert.equal(x.receta, r);
    }
    assert.equal(s.escrituras.length, n);
  });

  test("un cambio se escribe, y solo en las columnas del formulario", async () => {
    const antes = await receta("latte");
    const r = await guardar(sb, tocar(F.formularioDe(antes)), { todas: await todas() });
    assert.equal(r.tipo, "guardada");
    const ahora = await receta("latte");
    const distintas = Object.keys(ahora).filter((k) => !F.iguales(ahora[k], antes[k]));
    assert.deepEqual(distintas.sort(), ["actualizada_en", "ingredientes"]);
    assert.ok(!("slug" in s.escrituras.at(-1).cuerpo) && !("activa" in s.escrituras.at(-1).cuerpo));
  });

  test("dos tablets a la vez: una gana y la otra se entera, sin pisarla", async () => {
    const abierta = await receta("mocha");
    const otra = await tablet();
    await entrarCon(otra, CODIGO);
    const lista = await todas();
    const [a, b] = await Promise.all([
      guardar(sb, tocar(F.formularioDe(abierta), 1), { todas: lista }),
      guardar(otra, tocar(F.formularioDe(abierta), 2), { todas: lista }),
    ]);
    assert.deepEqual([a.tipo, b.tipo].sort(), ["cambio", "guardada"]);
    const [gana, pierde] = a.tipo === "guardada" ? [a, b] : [b, a];
    assert.deepEqual(pierde.receta.ingredientes, gana.receta.ingredientes, "enseña lo que guardó la otra");
    assert.deepEqual((await receta("mocha")).ingredientes, gana.receta.ingredientes);

    // «Guardar la mía» sustituye ese cambio, pero no uno más nuevo que no se haya visto.
    const mia = tocar(F.formularioDe(abierta), 7);
    const ok = await guardar(sb, mia, { todas: lista, sobre: pierde.receta.actualizada_en });
    assert.equal(ok.tipo, "guardada");
    const tarde = await guardar(sb, tocar(F.formularioDe(abierta), 9), { todas: lista, sobre: pierde.receta.actualizada_en });
    assert.equal(tarde.tipo, "cambio");
  });

  test("si se pierde la respuesta, repetir no dice que fue otra tablet", async () => {
    const f = tocar(F.formularioDe(await receta("chai-latte")), 3);
    s.fallos.perder = 1;
    assert.equal((await guardar(sb, f, { todas: await todas() })).tipo, "sin-red");
    assert.equal((await guardar(sb, f, { todas: await todas() })).tipo, "guardada");
  });

  test("ocultar y volver a mostrar; si otra la cambió, avisa", async () => {
    const r = await receta("cold-foam");
    const oculta = await mostrar(sb, r, false);
    assert.deepEqual([oculta.tipo, oculta.receta.activa], ["guardada", false]);
    const vuelve = await mostrar(sb, oculta.receta, true);
    assert.equal(vuelve.receta.activa, true);
    assert.equal((await mostrar(sb, { ...r, nombre: "x" }, false)).tipo, "cambio");
    assert.ok(await receta("cold-foam"), "nunca se borra");
  });
});

describe("cuando algo va mal", () => {
  test("sin red: lo dice y no cambia nada", async () => {
    const antes = await receta("espresso");
    s.fallos.red = true;
    const f = { ...F.formularioDe(antes), notas: "nueva" };
    assert.equal((await guardar(sb, f, { todas: [antes] })).tipo, "sin-red");
    s.fallos.red = false;
    assert.deepEqual(await receta("espresso"), antes);
  });

  test("sin código, con la sesión caducada o sin permiso: pide el código", async () => {
    const f = { ...F.formularioDe(await receta("espresso")), notas: "nueva" };
    const lista = await todas();
    const sinEntrar = await tablet();
    assert.equal((await guardar(sinEntrar, f, { todas: lista })).tipo, "codigo");
    s.fallos.caducada = true;
    assert.equal((await guardar(sb, f, { todas: lista })).tipo, "codigo");
    s.fallos.caducada = false;
    const ajena = await tablet();
    s.fallos.sinPermiso = true;
    await entrarCon(ajena, CODIGO);
    assert.equal((await guardar(ajena, f, { todas: lista })).tipo, "codigo");
    assert.equal((await guardar(ajena, await bebida("Ajena"), { todas: lista })).tipo, "codigo");
    s.fallos.sinPermiso = false;
    // Y tras volver a ponerlo, el mismo formulario se guarda.
    await entrarCon(ajena, CODIGO);
    assert.equal((await guardar(ajena, f, { todas: lista })).tipo, "guardada");
  });

  test("lo que la base no acepta se dice como fallo, no como falta de red", async () => {
    const f = F.formularioDe(await receta("cappuccino"));
    const r = await guardar(sb, F.ponCantidad(f, f.insumos[1].clave, 40, "ml"), { todas: await todas() });
    assert.deepEqual([r.tipo, /espresso_en_shots/.test(r.detalle)], ["fallo", true]);
  });
});

describe("foto", () => {
  const JPEG = "data:image/jpeg;base64," + Buffer.from([0xff, 0xd8, 0xff, 0xd9]).toString("base64");
  test("sube al bucket y la receta apunta a ella", async () => {
    const f = { ...(await bebida("Con foto")), foto: { url: "", nueva: JPEG } };
    const r = await guardar(sb, f, { todas: await todas() });
    assert.equal(r.tipo, "guardada");
    assert.match(r.receta.foto_url, /\/storage\/v1\/object\/public\/fotos-recetas\/con-foto-[a-z0-9]+\.jpg$/);
    assert.equal((await fetch(r.receta.foto_url)).status, 200);
  });
  test("si lo demás falla, la foto subida se aprovecha", async () => {
    let f = { ...(await bebida("Latte frío")), foto: { url: "", nueva: JPEG } };
    f = { ...f, nombre: "Foto que sí" };
    s.fallos.perder = 1;
    const n = s.fotos.size;
    const alSubirFoto = (url) => { f = { ...f, foto: { url } }; };
    assert.equal((await guardar(sb, f, { todas: await todas(), alSubirFoto })).tipo, "sin-red");
    assert.equal((await guardar(sb, f, { todas: await todas(), alSubirFoto })).tipo, "guardada");
    assert.equal(s.fotos.size, n + 1);
  });
  test("con la sesión caducada pide el código", async () => {
    const f = { ...(await bebida("Foto sin sesión")), foto: { url: "", nueva: JPEG } };
    s.fallos.sinPermiso = true;
    const ajena = await tablet();
    await entrarCon(ajena, CODIGO);
    assert.equal((await guardar(ajena, f, { todas: await todas() })).tipo, "codigo");
  });
});
