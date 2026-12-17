/**
 * Genera los iconos PNG de la PWA sin dependencias: un vaso en corte con cuatro
 * capas, una por color de categoría, sobre porcelana.
 *   node scripts/iconos.mjs
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { deflateSync } from "node:zlib";

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const PORCELANA = hex("#ECEFEC");
const TOSTADO = hex("#2A1C15");
const BLANCO = hex("#FFFFFF");
const CAPAS = ["#5F7F32", "#2C72A0", "#9A3A30", "#B8701F"].map(hex); // de abajo arriba

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function png(tam, pixeles) {
  const chunk = (tipo, datos) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(datos.length);
    const td = Buffer.concat([Buffer.from(tipo), datos]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(tam, 0);
  ihdr.writeUInt32BE(tam, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const filas = Buffer.alloc(tam * (tam * 3 + 1));
  for (let y = 0; y < tam; y++) {
    filas[y * (tam * 3 + 1)] = 0;
    for (let x = 0; x < tam; x++) {
      const o = y * (tam * 3 + 1) + 1 + x * 3;
      const p = (y * tam + x) * 3;
      filas[o] = pixeles[p]; filas[o + 1] = pixeles[p + 1]; filas[o + 2] = pixeles[p + 2];
    }
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(filas, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** Color de un punto en coordenadas 0–1. `escala` < 1 deja margen para iconos maskable. */
function colorEn(u, v, escala) {
  // Recentrar según la escala del dibujo.
  const x = (u - 0.5) / escala + 0.5;
  const y = (v - 0.5) / escala + 0.5;
  const arriba = 0.16, abajo = 0.86, mBoca = 0.30, mBase = 0.22, borde = 0.035;
  if (y < arriba - borde || y > abajo + borde) return PORCELANA;
  const t = (y - arriba) / (abajo - arriba);
  const medio = mBoca + (mBase - mBoca) * Math.min(Math.max(t, 0), 1);
  const dx = Math.abs(x - 0.5);
  if (dx > medio + borde) return PORCELANA;
  const dentro = dx < medio && y > arriba && y < abajo;
  if (!dentro) {
    // Sin borde en la boca: el vaso está abierto arriba.
    if (y <= arriba) return PORCELANA;
    return TOSTADO;
  }
  // Interior: 4 capas que llenan el 84 % del vaso, de abajo arriba.
  const lleno = 0.84;
  const desdeFondo = (abajo - y) / (abajo - arriba);
  if (desdeFondo > lleno) return BLANCO;
  const i = Math.min(3, Math.floor((desdeFondo / lleno) * 4));
  return CAPAS[i];
}

function dibujar(tam, escala) {
  const ss = 4;
  const px = new Uint8Array(tam * tam * 3);
  for (let y = 0; y < tam; y++)
    for (let x = 0; x < tam; x++) {
      let r = 0, g = 0, b = 0;
      for (let sy = 0; sy < ss; sy++)
        for (let sx = 0; sx < ss; sx++) {
          const c = colorEn((x + (sx + 0.5) / ss) / tam, (y + (sy + 0.5) / ss) / tam, escala);
          r += c[0]; g += c[1]; b += c[2];
        }
      const n = ss * ss, o = (y * tam + x) * 3;
      px[o] = Math.round(r / n); px[o + 1] = Math.round(g / n); px[o + 2] = Math.round(b / n);
    }
  return png(tam, px);
}

const dir = new URL("../public/iconos/", import.meta.url);
mkdirSync(dir, { recursive: true });
for (const [nombre, tam, escala] of [
  ["icono-180.png", 180, 0.9],
  ["icono-192.png", 192, 0.9],
  ["icono-512.png", 512, 0.9],
  ["icono-maskable-512.png", 512, 0.72],
]) {
  writeFileSync(new URL(nombre, dir), dibujar(tam, escala));
  console.log("✓", nombre);
}
