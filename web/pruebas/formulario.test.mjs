// Lógica de añadir y editar, contra las reglas de la base de verdad (PGlite + migraciones).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { readFileSync } from "node:fs";
import { VASOS, medidaEnVaso, vasoPorId } from "@shared/vasos";
import { alturas, dibujoDe, vasosPorCompletar } from "@/lib/forma";
import { separarContenido } from "@/lib/insumos";
import { despensa, plantillaNueva, QUE_ES, usuales } from "@/lib/despensa";
import * as F from "@/lib/formulario";
import { EQUIPO, OTRO, actualizar, insertar, leer, levantarBase } from "./base.mjs";

const seed = JSON.parse(readFileSync(new URL("../../shared/seed/recetas.json", import.meta.url), "utf8"));
const visibles = seed.filter((r) => r.activa);
const de = (slug) => structuredClone(seed.find((r) => r.slug === slug));
const nueva = (f, extra = {}) => ({ id: f.id, slug: [...take(F.slugs(f.nombre, f.temperatura), 1)][0], orden: 999, ...F.camposDe(f), ...extra });
function* take(it, n) { for (const x of it) { if (n-- <= 0) return; yield x; } }

/** Añade un insumo y le pone cifra, como dos toques en la pantalla. */
const echar = (f, nombre, cantidad, unidad, tipo_capa) => {
  const p = tipo_capa ? { nombre, tipo_capa } : despensa(visibles, false).find((i) => i.nombre === nombre);
  const r = F.anadirInsumo(f, p);
  return cantidad === undefined ? r.f : F.ponCantidad(r.f, r.clave, cantidad, unidad);
};
const clave = (f, nombre) => f.insumos.find((i) => i.nombre === nombre).clave;
const bebida = (nombre = "Latte avellana", temperatura = "frio", seccion = "espresso") =>
  F.ponTemperatura(F.ponSeccion(F.ponNombre(F.formularioNuevo(), nombre), seccion), temperatura);

let db;
before(async () => { db = await levantarBase(); });
after(() => db.close());

describe("abrir y guardar sin tocar nada", () => {
  test("las 55 visibles quedan idénticas", () => {
    assert.equal(visibles.length, 55);
    for (const r of visibles) {
      const f = F.formularioDe(structuredClone(r));
      assert.equal(F.queFalta(f), null, r.slug);
      assert.ok(F.sinCambios(f), `${r.slug} cambia`);
      for (const [k, v] of Object.entries(F.camposDe(f))) assert.deepEqual(v, r[k], `${r.slug}.${k}`);
      assert.equal(F.tieneContenido(f), false, `${r.slug} no deja borrador`);
    }
  });

  test("la base acepta las 55 reescritas y devuelve lo mismo", async () => {
    for (const r of visibles) {
      const [fila] = await actualizar(db, EQUIPO, { id: r.id }, F.camposDe(F.formularioDe(structuredClone(r))));
      assert.deepEqual({ ...fila, actualizada_en: "" }, { ...r, actualizada_en: "" }, r.slug);
    }
  });

  test("también una copia guardada antes de existir los vasos", () => {
    for (const r of visibles) {
      const vieja = structuredClone(r);
      delete vieja.vasos;
      delete vieja.parametros_por_tamano;
      for (const i of vieja.ingredientes) delete i.cantidades_por_vaso;
      assert.ok(F.sinCambios(F.formularioDe(vieja)), r.slug);
    }
  });
});

describe("editar conserva lo que el formulario no enseña", () => {
  test("cambiar una cantidad no toca nota, opcion, variante ni medida de nadie", async () => {
    for (const r of visibles) {
      let f = F.formularioDe(structuredClone(r));
      const i = f.insumos.find((x) => typeof x.cifras[f.vista] === "number" && x.tipo_capa !== "espresso");
      if (!i) continue;
      f = F.ponCantidad(f, i.clave, i.cifras[f.vista] + 1, i.unidad);
      const campos = F.camposDe(f);
      campos.ingredientes.forEach((ing, n) => {
        for (const k of ["nombre", "nota", "opcion", "variante", "medida", "tipo_capa", "unidad"])
          assert.equal(ing[k], r.ingredientes[n][k], `${r.slug} ${ing.nombre}.${k}`);
      });
      const cambiadas = campos.ingredientes.filter((ing, n) => !F.iguales(ing, r.ingredientes[n]));
      assert.equal(cambiadas.length, 1, `${r.slug}: solo cambia el insumo tocado`);
      assert.deepEqual(campos.pasos, r.pasos);
      assert.equal((await actualizar(db, EQUIPO, { id: r.id }, campos)).length, 1, r.slug);
      assert.equal(F.sinCambios(f), false);
    }
  });

  test("no escribe columnas que no enseña", () => {
    const campos = F.camposDe(F.formularioDe(de("latte")));
    for (const k of ["id", "slug", "orden", "parametros", "vaso", "servicio", "leches_alternativas", "activa", "actualizada_en"])
      assert.ok(!(k in campos), k);
  });

  test("las alternativas siguen juntas al mover", () => {
    let f = F.formularioDe(de("cold-brew-latte-syrup"));
    f = F.moverInsumo(f, clave(f, "Jarabe Irish cream"), -1);
    assert.deepEqual(f.insumos.map((i) => i.nombre), ["Cold brew", "Jarabe Irish cream", "Jarabe de vainilla", "Jarabe de caramelo", "Leche"]);
    f = F.moverInsumo(f, clave(f, "Leche"), -1);
    assert.deepEqual(f.insumos.map((i) => i.nombre), ["Cold brew", "Leche", "Jarabe Irish cream", "Jarabe de vainilla", "Jarabe de caramelo"]);
    f = F.moverInsumo(f, clave(f, "Jarabe Irish cream"), 1);
    assert.deepEqual(f.insumos.slice(2).map((i) => i.nombre), ["Jarabe de vainilla", "Jarabe Irish cream", "Jarabe de caramelo"]);
    assert.equal(F.gruposEnVista(f).length, 3);
  });

  test("mover y volver deja la receta igual", () => {
    const f = F.formularioDe(de("mocha"));
    const c = f.insumos[0].clave;
    assert.ok(!F.sinCambios(F.moverInsumo(f, c, 1)));
    assert.ok(F.sinCambios(F.moverInsumo(F.moverInsumo(f, c, 1), c, -1)));
    assert.equal(F.moverInsumo(f, c, -1), f, "el de abajo no baja más");
  });
});

describe("coctelería de 16 y 32 oz", () => {
  test("cambiar la de 32 mantiene de acuerdo lo nuevo y lo que lee la v7", async () => {
    let f = F.formularioDe(de("gin-tonic-raspberry"));
    f = F.ponCantidad(F.tocarVaso(f, "llevar_32"), f.insumos[0].clave, 55, "ml");
    const campos = F.camposDe(f);
    assert.deepEqual(campos.ingredientes[0].cantidades_por_vaso, { llevar_16: 25, llevar_32: 55 });
    assert.deepEqual(campos.ingredientes[0].cantidades_por_tamano, { 16: 25, 32: 55 });
    assert.equal(campos.ingredientes[0].cantidad, 25);
    assert.equal((await actualizar(db, EQUIPO, { id: f.id }, campos)).length, 1);
  });

  test("quitar el de 32 deja solo el de 16", async () => {
    const f = F.quitarVaso(F.formularioDe(de("pink-lemonade")), "llevar_32");
    const campos = F.camposDe(f);
    assert.deepEqual([campos.vasos, campos.tamanos_disponibles, campos.rendimiento], [["llevar_16"], [16], "16 oz"]);
    assert.ok(campos.ingredientes.every((i) => !i.cantidades_por_vaso && !i.cantidades_por_tamano));
    assert.equal((await actualizar(db, EQUIPO, { id: f.id }, campos)).length, 1);
  });

  test("la rodaja sin cantidades por vaso, al tocarla, lleva una por cada uno", async () => {
    let f = F.formularioDe(de("gin-tonic-toronja"));
    f = F.ponCantidad(F.tocarVaso(f, "llevar_32"), clave(f, "Toronja"), 2, "rodaja");
    const campos = F.camposDe(f);
    assert.deepEqual(campos.ingredientes[1].cantidades_por_vaso, { llevar_16: 1, llevar_32: 2 });
    assert.equal((await actualizar(db, EQUIPO, { id: f.id }, campos)).length, 1);
  });

  test("carajillo: se edita sin vaso, y con vaso la base también lo acepta", async () => {
    let f = F.formularioDe(de("carajillo"));
    f = F.ponCantidad(f, f.insumos[0].clave, 30, "ml");
    assert.equal(F.queFalta(f), null);
    assert.deepEqual(F.camposDe(f).tamanos_disponibles, [12]);
    assert.equal((await actualizar(db, EQUIPO, { id: f.id }, F.camposDe(f))).length, 1);
    f = F.tocarVaso(f, "llevar_16");
    assert.equal(F.queFalta(f), null, "las cantidades pasan al vaso elegido");
    assert.deepEqual(F.camposDe(f).tamanos_disponibles, [16]);
    assert.equal((await actualizar(db, EQUIPO, { id: f.id }, F.camposDe(f))).length, 1);
  });
});

describe("para llevar", () => {
  const conLlevar = () => F.tocarVaso(F.formularioDe(de("latte")), "llevar_12");

  test("añadirlo deja las cantidades sin rellenar y no deja guardar", () => {
    const f = conLlevar();
    assert.deepEqual(f.vasos, ["taza_6_7", "llevar_12"]);
    assert.ok(f.insumos.every((i) => F.pendiente(i, "llevar_12")));
    const falta = F.queFalta(f);
    assert.equal(falta.texto, "Faltan 2 cantidades del vaso de 12 oz. Ponlas o quita ese vaso.");
    assert.equal(falta.vista, "llevar_12");
  });

  test("una cantidad sin rellenar nunca sale como null, y la base la rechaza", async () => {
    const campos = F.camposDe(conLlevar());
    for (const i of campos.ingredientes) {
      assert.ok(!("llevar_12" in i.cantidades_por_vaso));
      assert.ok(!Object.values(i.cantidades_por_vaso).includes(null));
    }
    await assert.rejects(actualizar(db, EQUIPO, { id: de("latte").id }, campos), /cantidades_por_vaso/);
  });

  test("copiar es un gesto aparte y solo rellena lo que falta", async () => {
    let f = conLlevar();
    f = F.ponCantidad(f, clave(f, "Leche"), 240, "ml");
    assert.equal(F.vasoParaCopiar(f), "taza_6_7");
    f = F.copiarCantidades(f, "taza_6_7");
    assert.equal(F.queFalta(f), null);
    const { ingredientes } = F.camposDe(f);
    assert.deepEqual(ingredientes[0].cantidades_por_vaso, { taza_6_7: 180, llevar_12: 240 });
    assert.deepEqual(ingredientes[1].cantidades_por_vaso, { taza_6_7: 1, llevar_12: 1 });
    assert.equal((await actualizar(db, EQUIPO, { id: f.id }, F.camposDe(f))).length, 1);
  });

  test("«no lleva» sí es null, y vale aunque sea en el primer vaso", async () => {
    let f = F.copiarCantidades(conLlevar(), "taza_6_7");
    f = F.anadirInsumo(f, { nombre: "Hielo", tipo_capa: "hielo" }).f;
    f = F.ponCantidad(f, clave(f, "Hielo"), 80, "g");
    f = F.tocarVaso(f, "taza_6_7");
    assert.ok(F.puedeNoLlevar(f, f.insumos.at(-1)));
    f = F.ponNoLleva(f, clave(f, "Hielo"));
    assert.equal(F.queFalta(f), null);
    const campos = F.camposDe(f);
    assert.deepEqual(campos.ingredientes[2], { nombre: "Hielo", tipo_capa: "hielo", cantidad: null, unidad: "g", escala: "fija", cantidades_por_vaso: { taza_6_7: null, llevar_12: 80 } });
    const [fila] = await actualizar(db, EQUIPO, { id: f.id }, campos);
    assert.equal(medidaEnVaso(fila.ingredientes[2], "taza_6_7"), null);
    assert.ok(F.sinCambios(F.formularioDe(fila)), "y al volver a abrirla sigue igual");
    // Si se quita el único vaso en que iba, se va con él.
    assert.ok(!F.quitarVaso(F.formularioDe(fila), "llevar_12").insumos.some((i) => i.nombre === "Hielo"));
  });

  test("cambiar la taza conserva las cantidades", () => {
    let f = F.copiarCantidades(conLlevar(), "taza_6_7");
    f = F.tocarVaso(F.tocarVaso(f, "taza_6_7"), "taza_8");
    assert.deepEqual(f.vasos, ["taza_8", "llevar_12"]);
    assert.equal(f.insumos[0].cifras.taza_8, 180);
    assert.ok(!("taza_6_7" in f.insumos[0].cifras));
  });

  test("cambiar de unidad no convierte las de los otros vasos", () => {
    let f = F.copiarCantidades(conLlevar(), "taza_6_7");
    f = F.ponCantidad(f, clave(f, "Leche"), 200, "g");
    assert.ok(F.pendiente(f.insumos[0], "taza_6_7"));
    assert.match(F.queFalta(f).texto, /^Falta 1 cantidad de la taza de 6-7 oz/);
  });

  test("sin cifra vale para todos los vasos y poner cifra después recupera lo que había", () => {
    let f = F.copiarCantidades(conLlevar(), "taza_6_7");
    const c = clave(f, "Leche");
    f = F.ponSinCifra(f, c, "alargar");
    assert.ok(!F.pendiente(f.insumos[0], "taza_6_7") && !F.pendiente(f.insumos[0], "llevar_12"));
    f = F.ponCantidad(f, c, 210, "ml");
    assert.deepEqual(f.insumos[0].cifras, { taza_6_7: 180, llevar_12: 210 });
  });
});

describe("añadir", () => {
  test("el vaso se propone solo y deja de cambiar cuando alguien lo elige", () => {
    let f = bebida("", "frio");
    assert.deepEqual(f.vasos, ["vaso_corto"]);
    f = F.ponNombre(f, "Limonada de fresa");
    assert.deepEqual(f.vasos, ["vaso_largo"]);
    f = F.ponTemperatura(f, "caliente");
    assert.deepEqual(f.vasos, ["taza_6_7"]);
    f = F.ponTemperatura(F.tocarVaso(f, "taza_8"), "frio");
    assert.deepEqual(f.vasos, ["taza_8"]);
    assert.deepEqual(bebida("Mezcalita", "frio", "cocteleria").vasos, ["llevar_16"]);
    assert.deepEqual(F.ponTemperatura(F.formularioNuevo(), "caliente").vasos, ["taza_6_7"], "sin sección también");
    assert.deepEqual(F.ponSeccion(F.formularioNuevo(), "espresso").vasos, []);
  });

  test("una bebida completa llega a la base, y se puede volver a abrir igual", async () => {
    let f = bebida();
    f = echar(f, "Avellana", 15, "ml");
    f = echar(f, "Espresso", 2, "shot");
    f = echar(f, "Leche", 150, "ml");
    f = { ...f, pasos: ["  Remover. ", ""], garnish: " ", hielo: "120", notas: "" };
    assert.equal(F.queFalta(f), null);
    assert.deepEqual(f.alergenos, ["leche"]);
    const [fila] = await insertar(db, EQUIPO, nueva(f));
    assert.equal(fila.slug, "latte-avellana");
    assert.deepEqual([fila.vasos, fila.tamanos_disponibles, fila.rendimiento_base_oz, fila.rendimiento], [["vaso_corto"], [], null, ""]);
    assert.deepEqual([fila.pasos, fila.garnish, fila.hielo_g, fila.notas, fila.servicio, fila.activa], [["Remover."], null, 120, null, "aqui", true]);
    assert.ok(F.sinCambios(F.formularioDe(fila)));
  });

  test("tocar dos veces el mismo insumo no lo duplica", () => {
    const f = echar(bebida(), "Leche", 150, "ml");
    const r = F.anadirInsumo(f, { nombre: "LECHE", tipo_capa: "leche" });
    assert.equal(r.f, f);
    assert.equal(r.clave, f.insumos[0].clave);
  });

  test("deshacer devuelve el insumo a su sitio sin perder lo cambiado después", () => {
    const f = echar(echar(echar(bebida(), "Avellana", 15, "ml"), "Leche", 150, "ml"), "Espresso", 2, "shot");
    const c = clave(f, "Leche");
    let sin = F.quitarInsumo(f, c);
    sin = F.ponCantidad(sin, sin.insumos[0].clave, 20, "ml");
    const r = F.reponerInsumo(sin, f, c);
    assert.deepEqual(r.insumos.map((i) => [i.nombre, i.cifras.vaso_corto]), [["Avellana", 20], ["Leche", 150], ["Espresso", 2]]);
    assert.deepEqual(r.alergenos, ["leche"]);
    assert.equal(F.reponerInsumo(r, f, c), r);
  });

  test("comida: sin temperatura, vaso ni capas", async () => {
    let f = F.ponSeccion(F.ponNombre(F.formularioNuevo(), "Chapata de prueba"), "comida");
    f = echar(f, "Salami", 4, "pza", "otro");
    f = F.anadirInsumo(f, { nombre: "Pesto", tipo_capa: "otro" }).f;
    assert.match(F.queFalta(f).texto, /^Falta cuánto lleva de Pesto/);
    f = F.ponSinCifra(f, clave(f, "Pesto"), "");
    assert.equal(F.queFalta(f), null);
    const [fila] = await insertar(db, EQUIPO, nueva(f));
    assert.deepEqual([fila.temperatura, fila.vasos, fila.ingredientes[1].cantidad], [null, [], null]);
  });

  test("pasar de bebida a comida y volver no pierde las cantidades", () => {
    let f = echar(bebida(), "Leche", 150, "ml");
    f = F.ponSeccion(f, "extras");
    assert.equal(F.camposDe(f).ingredientes[0].tipo_capa, "otro");
    assert.equal(F.camposDe(f).ingredientes[0].cantidad, 150);
    f = F.ponSeccion(f, "espresso");
    assert.deepEqual(f.vasos, ["vaso_corto"]);
    assert.equal(F.camposDe(f).ingredientes[0].tipo_capa, "leche");
    assert.equal(F.camposDe(f).ingredientes[0].cantidad, 150);
  });

  test("todos los vasos del catálogo: se dibujan y la base los admite", async () => {
    for (const v of VASOS) {
      assert.ok(dibujoDe(v.id), v.id);
      let f = F.tocarVaso(F.ponSeccion(F.ponNombre(F.formularioNuevo(), `Prueba ${v.id}`), "espresso"), v.id);
      f = F.ponTemperatura(f, "frio");
      f = echar(f, "Leche", 100, "ml");
      assert.equal((await insertar(db, EQUIPO, nueva(f))).length, 1, v.id);
    }
  });

  test("lo que falta, con las palabras del diseño", () => {
    const vacio = F.formularioNuevo();
    assert.deepEqual(F.queFalta(vacio).campos, ["nombre", "seccion", "temperatura", "insumos"]);
    const conLeche = echar(F.ponTemperatura(vacio, "frio"), "Leche", 150, "ml");
    assert.equal(F.queFalta(conLeche).texto, "Faltan el nombre y la sección del menú.");
    const sinTemp = echar(F.ponSeccion(F.ponNombre(vacio, "X"), "espresso"), "Leche", 1, "ml");
    assert.equal(F.queFalta(sinTemp).texto, "Falta decir si es caliente o fría.");
    assert.equal(F.queFalta(bebida()).texto, "Falta al menos un insumo.");
  });

  test("alérgenos: pone los evidentes y los quita con su insumo, nunca los que puso alguien", () => {
    let f = echar(bebida(), "Leche", 150, "ml");
    assert.deepEqual(F.quitarInsumo(f, f.insumos[0].clave).alergenos, []);
    f = echar({ ...bebida(), alergenos: ["leche"] }, "Leche", 150, "ml");
    assert.deepEqual(F.quitarInsumo(f, f.insumos[0].clave).alergenos, ["leche"]);
    assert.equal(F.alergenoEvidente("Leche de coco"), null);
  });
});

describe("espresso, solo en shots", () => {
  test("la base rechaza ml; el formulario no los pone", async () => {
    let f = echar(bebida("Prueba shots"), "Espresso", 1, "shot");
    assert.equal(f.insumos[0].unidad, "shot");
    await assert.rejects(insertar(db, EQUIPO, nueva(F.ponCantidad(f, f.insumos[0].clave, 40, "ml"))), /espresso_en_shots/);
    assert.equal(plantillaNueva("espresso descafeinado", QUE_ES[4]).tipo_capa, "espresso");
    f = F.ponSinCifra(f, f.insumos[0].clave, "");
    assert.equal((await insertar(db, EQUIPO, nueva(f))).length, 1, "sin medida, como el cortado");
  });
});

describe("permisos", () => {
  test("ni la tablet sin código ni un usuario que no es del equipo pueden escribir", async () => {
    const { id } = de("latte");
    await assert.rejects(actualizar(db, null, { id }, { nombre: "X" }), /permission denied/);
    assert.deepEqual(await actualizar(db, OTRO, { id }, { nombre: "X" }), []);
    await assert.rejects(insertar(db, OTRO, nueva(echar(bebida("Intrusa"), "Leche", 1, "ml"))), /row-level security/);
  });
});

describe("dos tablets a la vez", () => {
  test("la segunda no pisa a la primera: su update no afecta a ninguna fila", async () => {
    const [antes] = await leer(db, "slug = 'flat-white'");
    const a = await actualizar(db, EQUIPO, { id: antes.id, actualizada_en: antes.actualizada_en }, { notas: "Primera" });
    assert.equal(a.length, 1);
    const b = await actualizar(db, EQUIPO, { id: antes.id, actualizada_en: antes.actualizada_en }, { notas: "Segunda" });
    assert.equal(b.length, 0);
    assert.equal((await leer(db, "slug = 'flat-white'"))[0].notas, "Primera");
  });
});

describe("cantidades usuales", () => {
  test("misma temperatura, y sin mezclar tomar aquí con para llevar", () => {
    assert.deepEqual(usuales(visibles, { nombre: "Leche" }, "frio", "vaso_corto").map((u) => u.cantidad), [100, 110, 150]);
    assert.deepEqual(usuales(visibles, { nombre: "Leche" }, "frio", "llevar_16"), []);
    assert.ok(usuales(visibles, { nombre: "Concentrado de limón" }, "frio", "llevar_16").length > 0);
    assert.deepEqual(usuales(visibles, { nombre: "Salami" }, null, F.SIN_VASO).map((u) => u.cantidad), [3, 4]);
  });
  test("la despensa no trae nada de las recetas ocultas", () => {
    const nombres = despensa(visibles, false).map((i) => i.nombre);
    assert.deepEqual(nombres.slice(0, 4), ["Leche", "Espresso", "Jarabe de vainilla", "Hielo"]);
    assert.equal(new Set(nombres).size, nombres.length);
    assert.ok(!nombres.some((n) => /avena|almendra|vegetal/i.test(n)));
  });
});

describe("cantidad con − y +", () => {
  test("de 5 en 5, de 1 en 1 por debajo de 10 y en piezas", () => {
    const p = F.pasoCantidad;
    assert.deepEqual([p(150, "ml", 1), p(150, "ml", -1), p(12, "ml", 1), p(12, "ml", -1)], [155, 145, 15, 10]);
    assert.deepEqual([p(9, "ml", 1), p(10, "ml", -1), p(1, "g", -1), p(undefined, "ml", 1)], [10, 9, 1, 10]);
    assert.deepEqual([p(2, "pza", 1), p(1.5, "pza", 1), p(1.5, "pza", -1), p(1, "pza", -1)], [3, 2, 1, 0.5]);
  });
});

describe("cuánto sube cada capa", () => {
  test("nunca se sale del vaso, y lo que completa llega al 92 %", () => {
    for (const { id } of VASOS) {
      const v = dibujoDe(id);
      for (const ml of [[15], [15, 40, 150], [500, 500], Array(8).fill(30), Array(14).fill(5)]) {
        const suma = alturas(v, ml.map((x) => ({ ml: x }))).reduce((a, b) => a + b, 0);
        assert.ok(suma <= v.interior.alto * 0.9601, `${id} ${ml}: ${suma}`);
      }
      const lleno = alturas(v, [{ ml: 20 }, { ml: 0, completa: true }]).reduce((a, b) => a + b, 0);
      assert.ok(Math.abs(lleno - v.interior.alto * 0.92) < 0.1, id);
    }
  });
  test("avisa si pasa de lo que cabe sin contar el shot", () => {
    let f = echar(F.tocarVaso(bebida("Flat white avellana", "caliente"), "taza_5"), "Leche", 150, "ml");
    f = echar(f, "Espresso", 2, "shot");
    assert.equal(F.pasaDeLoQueCabe(f), null);
    assert.deepEqual(F.pasaDeLoQueCabe(F.ponCantidad(f, f.insumos[0].clave, 155, "ml")), { capacidad: 150 });
    assert.equal(F.pasaDeLoQueCabe(F.tocarVaso(f, "vaso_corto")), null, "sin capacidad conocida no se inventa");
  });
});

describe("nombre repetido y dirección", () => {
  test("mismo nombre y temperatura, también sin decirla en el nombre", () => {
    const r = (nombre, temperatura) => F.repetida({ ...bebida(nombre, temperatura) }, visibles)?.slug;
    assert.equal(r("latte  FRÍO", "frio"), "latte-frio");
    assert.equal(r("Latte", "frio"), "latte-frio");
    assert.equal(r("Latte", "caliente"), "latte");
    assert.equal(r("Latte avellana", "frio"), undefined);
    for (const v of visibles) assert.equal(F.repetida(F.formularioDe(v), visibles), null, `${v.slug} no choca al editarla`);
  });
  test("slugs válidos y libres", () => {
    const s = (n, t) => [...take(F.slugs(n, t), 4)];
    assert.deepEqual(s("Piña & Cía. ½", "frio"), ["pina-cia", "pina-cia-frio", "pina-cia-2", "pina-cia-3"]);
    assert.equal(s("¡¿?!", null)[0], "receta");
    assert.deepEqual(s("Latte frío", "frio").slice(0, 2), ["latte-frio", "latte-frio-2"]);
  });
  test("un o una", () => {
    assert.deepEqual(["Latte frío", "Limonada", "Infusión fría", "Matcha latte", "Mezcalita"].map(F.articulo), ["un", "una", "una", "un", "una"]);
  });
});

test("un vaso que esta versión no conoce no rompe nada ni se pierde", () => {
  const r = de("latte");
  r.vasos = ["taza_6_7", "vaso_2030"];
  r.ingredientes = r.ingredientes.map((i) => ({ ...i, cantidades_por_vaso: { taza_6_7: i.cantidad, vaso_2030: 99 } }));
  let f = F.formularioDe(r);
  assert.ok(F.sinCambios(f));
  f = F.ponCantidad(f, f.insumos[0].clave, 200, "ml");
  assert.deepEqual(F.camposDe(f).ingredientes[0].cantidades_por_vaso, { taza_6_7: 200, vaso_2030: 99 });
  f = F.anadirInsumo(f, { nombre: "Canela", tipo_capa: "otro" }).f;
  f = F.ponCantidad(f, f.insumos.at(-1).clave, 1, "g");
  assert.match(F.queFalta(f).texto, /esta versión no conoce/);
  assert.equal(F.formularioDe({ ...r, vasos: ["vaso_2030"] }).vista, F.SIN_VASO);
  assert.equal(vasoPorId("vaso_2030"), undefined);
});

describe("para llevar, sin cantidades todavía", () => {
  const ids = (r) => vasosPorCompletar(r).map((v) => v.id);

  test("todas las bebidas: 12 oz las calientes, 16 las frías, también 32 la limonada", () => {
    for (const r of visibles) {
      const esperado =
        !r.temperatura || r.categoria === "cocteleria" || r.slug === "flat-white" ? []
        : r.slug === "limonada" ? ["llevar_16", "llevar_32"]
        : r.temperatura === "caliente" ? ["llevar_12"] : ["llevar_16"];
      assert.deepEqual(ids(r), esperado, r.slug);
    }
  });

  test("al ponerlas deja de faltar; otro vaso elegido sustituye al propuesto", () => {
    assert.deepEqual(ids({ ...de("latte"), vasos: ["taza_6_7", "llevar_12"] }), []);
    assert.deepEqual(ids({ ...de("latte"), vasos: ["taza_6_7", "llevar_16"] }), []);
    assert.deepEqual(ids({ ...de("limonada"), vasos: ["vaso_largo", "llevar_16"] }), ["llevar_32"]);
  });

  test("ninguna cifra de tomar aquí se cuela, en ninguna receta", () => {
    for (const r of visibles)
      for (const v of vasosPorCompletar(r)) {
        const c = separarContenido(r, { vaso: v.id, tamano: null, falta: true });
        const opciones = c.grupos.flat();
        assert.ok(opciones.every((o) => o.medida.cantidad === null), r.slug);
        assert.ok(opciones.every((o) => !/\d\s*(ml|g)\b/.test(o.ingrediente.nota ?? "")), r.slug);
        assert.ok(opciones.some((o) => o.pendiente), `${r.slug}: no habría nada que poner`);
      }
  });

  test("«Poner cantidades» abre ese vaso vacío, y salir sin tocar nada no deja borrador", () => {
    const f = F.abrirEnVaso(F.formularioDe(de("latte")), "llevar_12");
    assert.equal(f.vista, "llevar_12");
    assert.ok(f.insumos.every((i) => F.pendiente(i, "llevar_12")));
    assert.equal(F.tieneContenido(f), false);
    assert.equal(F.queFalta(f).vista, "llevar_12");
    const g = F.ponCantidad(f, clave(f, "Leche"), 240, "ml");
    assert.equal(F.tieneContenido(g), true);
    assert.equal(F.abrirEnVaso(F.formularioDe(de("latte")), "inventado").vista, "taza_6_7");
    assert.equal(F.abrirEnVaso(F.formularioDe(de("latte")), null).vista, "taza_6_7");
  });
});

describe("sección Limonadas", () => {
  test("la limonada está en ella y las de coctelería no se mueven", () => {
    const en = (c) => visibles.filter((r) => r.categoria === c).map((r) => r.slug);
    assert.deepEqual(en("limonadas"), ["limonada"]);
    assert.ok(["pink-lemonade", "dirty-lemonade"].every((s) => en("cocteleria").includes(s)));
  });

  test("una nueva se propone en vaso largo y se guarda, aunque el nombre no diga limonada", async () => {
    let f = bebida("Fresa y menta", "frio", "limonadas");
    assert.deepEqual(f.vasos, ["vaso_largo"]);
    f = echar(f, "Concentrado de limón", 45, "ml");
    const [r] = await insertar(db, EQUIPO, nueva(f));
    assert.equal(r.categoria, "limonadas");
    assert.deepEqual(vasosPorCompletar(r).map((v) => v.id), ["llevar_16", "llevar_32"]);
    assert.deepEqual(vasosPorCompletar({ ...r, nombre: "Limonada espresso" }).map((v) => v.id), ["llevar_16"]);
  });
});
