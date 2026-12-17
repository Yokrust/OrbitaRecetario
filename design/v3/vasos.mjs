// Genera vasos.json. Eje x centrado en el vaso; y = 0 en la boca y crece hacia abajo. Medidas en dp, tamaño grande.
// `lado`: mitad derecha del contorno, de la boca al fondo. L = recta, C = cúbica. La izquierda es su espejo.
import { writeFileSync } from "node:fs";
const V = {
  taza_espresso: { nombre: "Taza de espresso", corto: "Espresso", servicio: "aqui", oz: null, llena: 70, B: 84, H: 150, aire: 6, fondo: 8,
    lado: [["L", 80, 78], ["C", 78, 126, 62, 150, 36, 150]],
    asa: ["M -83 24 C -136 12 -142 104 -79 92", "M -82 38 C -118 32 -122 84 -80 78"], plato: "M -132 156 Q -116 170 -72 170 L 72 170 Q 116 170 132 156 Z" },
  taza_5: { nombre: "Taza de 5 oz", corto: "5 oz", servicio: "aqui", oz: 5, B: 140, H: 164, aire: 6, fondo: 8,
    lado: [["C", 138, 78, 112, 164, 52, 164]],
    asa: ["M -138 22 C -192 14 -196 98 -121 102", "M -137 36 C -174 32 -176 84 -127 88"], plato: "M -190 170 Q -170 186 -104 186 L 104 186 Q 170 186 190 170 Z" },
  taza_6_7: { nombre: "Taza de 6-7 oz", corto: "6-7 oz", servicio: "aqui", oz: 7, B: 128, H: 228, aire: 6, fondo: 8,
    lado: [["C", 124, 60, 134, 100, 126, 142], ["C", 118, 190, 92, 228, 56, 228]],
    asa: ["M -126 34 C -194 24 -204 150 -124 152", "M -125 50 C -174 44 -180 134 -126 137"], pie: "M -56 228 L -60 238 L 60 238 L 56 228" },
  taza_8: { nombre: "Taza de 8 oz", corto: "8 oz", servicio: "aqui", oz: 8, B: 130, H: 276, aire: 6, fondo: 8,
    lado: [["L", 130, 236], ["C", 130, 262, 116, 276, 90, 276]],
    asa: ["M -130 48 L -166 48 Q -196 48 -196 78 L -196 176 Q -196 206 -166 206 L -130 206", "M -130 64 L -164 64 Q -180 64 -180 80 L -180 174 Q -180 190 -164 190 L -130 190"] },
  vaso_largo: { nombre: "Vaso largo", corto: "Largo", servicio: "aqui", oz: null, llena: 300, B: 88, H: 432, aire: 6, fondo: 34,
    lado: [["L", 78.5, 418], ["C", 78, 427, 73, 432, 64, 432]] },
  vaso_corto: { nombre: "Vaso corto", corto: "Corto", servicio: "aqui", oz: null, llena: 210, B: 132, H: 258, aire: 6, fondo: 32,
    lado: [["L", 119, 242], ["C", 118, 253, 112, 258, 102, 258]] },
  llevar_12: { nombre: "Vaso de 12 oz", corto: "12 oz", servicio: "llevar", oz: 12, B: 112, H: 324, aire: 6, fondo: 8, borde: 10,
    lado: [["L", 83, 316], ["C", 82, 321, 79, 324, 74, 324]],
    funda: ["M -108.8 100 L -113 102 L -98 224 L -94 222", "M 108.8 100 L 113 102 L 98 224 L 94 222"],
    tapa: "M -120 -5 L -120 -14 Q -120 -20 -114 -20 L -104 -20 L -98 -44 Q -97 -48 -92 -48 L 92 -48 Q 97 -48 98 -44 L 104 -20 L 114 -20 Q 120 -20 120 -14 L 120 -5 Z" },
  llevar_16: { nombre: "Vaso de 16 oz", corto: "16 oz", servicio: "llevar", oz: 16, B: 120, H: 378, aire: 6, fondo: 10, borde: 8,
    lado: [["L", 82, 368], ["C", 81, 375, 77, 378, 71, 378]],
    tapa: "M -128 -4 L -128 -12 Q -128 -16 -124 -16 L -118 -16 C -112 -62 -70 -84 -30 -84 L 30 -84 C 70 -84 112 -62 118 -16 L 124 -16 Q 128 -16 128 -12 L 128 -4 Z", popote: "M 4 -84 L 22 -132 L 34 -128 L 17 -84" },
  llevar_32: { nombre: "Vaso de 32 oz", corto: "32 oz", servicio: "llevar", oz: 32, B: 152, H: 440, aire: 6, fondo: 10, borde: 8,
    lado: [["L", 137, 176], ["L", 126, 190], ["L", 106, 428], ["C", 105, 436, 100, 440, 92, 440]],
    tapa: "M -160 -4 L -160 -14 Q -160 -18 -156 -18 L -146 -18 L -142 -30 Q -141 -32 -138 -32 L 138 -32 Q 141 -32 142 -30 L 146 -18 L 156 -18 Q 160 -18 160 -14 L 160 -4 Z", popote: "M 18 -32 L 44 -124 L 56 -120 L 32 -32" },
};
const r = (n) => Math.round(n * 100) / 100;
export function contorno(v, cerrar = false, sx = 1, sy = 1) {
  const p = (x, y) => `${r(x * sx)} ${r(y * sy)}`;
  let d = `M ${p(v.B, 0)}`;
  for (const s of v.lado) d += s[0] === "L" ? ` L ${p(s[1], s[2])}` : ` C ${p(s[1], s[2])} ${p(s[3], s[4])} ${p(s[5], s[6])}`;
  // Vuelta por la izquierda, en espejo.
  const pts = [[v.B, 0], ...v.lado.map((s) => s.slice(-2))];
  d += ` L ${p(-pts.at(-1)[0], pts.at(-1)[1])}`;
  for (let i = v.lado.length - 1; i >= 0; i--) { const s = v.lado[i], a = pts[i];
    d += s[0] === "L" ? ` L ${p(-a[0], a[1])}` : ` C ${p(-s[3], s[4])} ${p(-s[1], s[2])} ${p(-a[0], a[1])}`; }
  return cerrar ? d + " Z" : d;
}
// Medio ancho interior y exterior en 49 alturas iguales, de la boca al fondo: con esto se dibujan las capas y se pasa de un vaso a otro.
const N = 48;
function medios(v, sx, sy) {
  const pts = [[v.B, 0]]; let a = [v.B, 0];
  for (const s of v.lado) { const b = s.slice(-2);
    if (s[0] === "L") pts.push(b); else for (let j = 1; j <= 200; j++) { const t = j / 200, u = 1 - t; pts.push([0, 1].map((k) => u ** 3 * a[k] + 3 * u * u * t * s[1 + k] + 3 * u * t * t * s[3 + k] + t ** 3 * b[k])); }
    a = b; }
  return Array.from({ length: N + 1 }, (_, i) => { const y = (v.H * i) / N; const j = Math.max(1, pts.findIndex((q) => q[1] >= y - 1e-6)); const [p, q] = [pts[j - 1], pts[j]];
    return Math.round((p[0] + (q[0] - p[0]) * ((y - p[1]) / (q[1] - p[1] || 1))) * sx * 100) / 100; });
}
const alto = (v) => v.caja.alto;
const escalas = (id, v) => ({ formulario: { taza_espresso: 1.4, taza_5: 1.1, taza_6_7: 1.2, taza_8: 1.2, vaso_largo: 1, vaso_corto: 1.35, llevar_12: 1.25, llevar_16: 1.15, llevar_32: 1 }[id],
  ficha: { taza_espresso: 1.5, taza_5: 1.1, taza_6_7: 1.2, taza_8: 1.2, vaso_largo: 1.2, vaso_corto: 1.35, llevar_12: 1.3, llevar_16: 1.1, llevar_32: 1 }[id],
  catalogo: Math.round(1000 * Math.min((160 * (alto(v) / 572) ** 0.4) / alto(v), 184 / v.caja.ancho)) / 1000, estante: Math.round((1000 * 62 * (alto(v) / 572) ** 0.55) / alto(v)) / 1000 });
const out = {};
for (const [id, v] of Object.entries(V)) {
  const sx = (v.B - v.aire) / v.B, sy = (v.H - v.fondo) / v.H;
  const arriba = v.popote ? 132 : v.tapa ? 48 : 4, abajo = v.plato ? (v.H + 22) : v.pie ? v.H + 10 : v.H;
  const izq = v.asa ? { taza_espresso: 132, taza_5: 190, taza_6_7: 182, taza_8: 196 }[id] : v.tapa ? v.B + 8 : v.B;
  const der = v.plato ? (id === "taza_5" ? 190 : 132) : v.tapa ? v.B + 8 : v.B;
  out[id] = { nombre: v.nombre, corto: v.corto, servicio: v.servicio, oz: v.oz, ...(v.llena ? { llena_dibujo: v.llena } : {}),
    boca: v.B * 2, alto: v.H, interior: { alto: v.H - v.fondo, aire: v.aire, fondo: v.fondo },
    caja: { x: -izq, y: -arriba, ancho: izq + der, alto: arriba + abajo }, contorno: contorno(v), interior_d: contorno(v, true, sx, sy),
    ...(v.asa ? { asa: v.asa } : {}), ...(v.plato ? { plato: v.plato } : {}), ...(v.pie ? { pie: v.pie } : {}), ...(v.funda ? { funda: v.funda } : {}),
    ...(v.borde ? { borde: { x: -v.B - 6, y: -v.borde / 2, ancho: v.B * 2 + 12, alto: v.borde, radio: v.borde / 2 } } : {}),
    ...(v.tapa ? { tapa: v.tapa } : {}), ...(v.popote ? { popote: v.popote } : {}) };
}
for (const [id, v] of Object.entries(V)) { const o = out[id]; o.escala = escalas(id, o); o.perfil = { exterior: medios(v, 1, 1), interior: medios(v, (v.B - v.aire) / v.B, 1) }; }
writeFileSync(new URL("./vasos.json", import.meta.url), JSON.stringify(out, null, 2).replace(/\[\s+(-?[\d.]+(?:,\s+-?[\d.]+)+)\s+\]/g, (_, a) => `[${a.replace(/\s+/g, " ")}]`) + "\n");
