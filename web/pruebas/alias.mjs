// Deja que Node ejecute lib/*.ts tal cual: resuelve los alias de tsconfig.json, los import sin
// extensión y los JSON. Node 24 ya quita los tipos. Uso: node --import ./pruebas/alias.mjs --test
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const web = new URL("../", import.meta.url);
const ALIAS = { "@/": web, "@shared/": new URL("../shared/", web), "@design/": new URL("../design/", web) };

registerHooks({
  resolve(id, contexto, siguiente) {
    // Los paquetes se resuelven como siempre.
    if (contexto.parentURL?.includes("/node_modules/")) return siguiente(id, contexto);
    const alias = Object.keys(ALIAS).find((a) => id.startsWith(a));
    let destino = alias ? new URL(id.slice(alias.length), ALIAS[alias]).href : id;
    if (destino.startsWith(".")) destino = new URL(destino, contexto.parentURL).href;
    if (destino.startsWith("file:") && !existsSync(fileURLToPath(destino)) && existsSync(fileURLToPath(destino) + ".ts"))
      destino = pathToFileURL(fileURLToPath(destino) + ".ts").href;
    if (destino.endsWith(".json")) return { url: destino, format: "json", importAttributes: { type: "json" }, shortCircuit: true };
    return siguiente(destino, contexto);
  },
});
