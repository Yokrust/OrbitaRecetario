// Supabase de mentira para probar sin tocar la base real: auth, recetas y fotos sobre PGlite con
// las migraciones del proyecto. Solo escucha en este ordenador.
//   node --import ./pruebas/alias.mjs pruebas/servidor.mjs [puerto]
// El código de prueba es CODIGO; no tiene nada que ver con el de verdad.
//
// `fallos` provoca lo que en la barra pasa solo:
//   perder: N     aplica las N siguientes escrituras y corta la conexión sin responder
//   caducada      la sesión deja de valer (401 y no se puede renovar)
//   red           corta todo
//   sinPermiso    el usuario existe pero no está en encargados
import { createServer } from "node:http";
import { EQUIPO, OTRO, actualizar, insertar, leer, levantarBase } from "./base.mjs";

export const CODIGO = "codigo-de-prueba-1";

export async function levantarServidor(puerto = 0) {
  const db = await levantarBase();
  const fallos = { perder: 0, caducada: false, red: false, sinPermiso: false };
  const fotos = new Map();
  const escrituras = [];
  const usuario = () => (fallos.sinPermiso ? OTRO : EQUIPO);
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const sesion = () => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    return {
      access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: usuario(), role: "authenticated", exp })}.prueba`,
      token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: "refresco",
      user: { id: usuario(), aud: "authenticated", role: "authenticated", email: "equipo@recetario.orbita" },
    };
  };
  const quien = (req) => {
    const token = (req.headers.authorization ?? "").replace("Bearer ", "");
    if (token.split(".").length !== 3) return null;
    return JSON.parse(Buffer.from(token.split(".")[1], "base64url")).sub ?? null;
  };

  const servidor = createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    const cabeceras = {
      "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*",
      "Access-Control-Expose-Headers": "*", "Content-Type": "application/json",
    };
    const responder = (estado, cuerpo) => { res.writeHead(estado, cabeceras); res.end(cuerpo === undefined ? "" : JSON.stringify(cuerpo)); };
    const trozos = [];
    for await (const t of req) trozos.push(t);
    const crudo = Buffer.concat(trozos);

    // Mandos de la prueba
    if (url.pathname === "/_fallos") { Object.assign(fallos, JSON.parse(crudo.toString() || "{}")); return responder(200, fallos); }
    if (url.pathname === "/_escrituras") return responder(200, escrituras);
    if (url.pathname === "/_receta") {
      const slug = url.searchParams.get("slug");
      if (req.method === "PATCH") await actualizar(db, EQUIPO, { slug }, JSON.parse(crudo.toString()));
      return responder(200, (await leer(db, "slug = $1", [slug]))[0] ?? null);
    }
    if (fallos.red) return req.socket.destroy();
    if (req.method === "OPTIONS") return responder(204);

    if (url.pathname === "/auth/v1/token") {
      const cuerpo = JSON.parse(crudo.toString());
      if (url.searchParams.get("grant_type") === "password") {
        if (cuerpo.email === "equipo@recetario.orbita" && cuerpo.password === CODIGO) return responder(200, sesion());
        return responder(400, { code: "invalid_credentials", error_code: "invalid_credentials", msg: "Invalid login credentials" });
      }
      return fallos.caducada ? responder(400, { code: "refresh_token_not_found", error_code: "refresh_token_not_found", msg: "Invalid Refresh Token" }) : responder(200, sesion());
    }
    if (url.pathname === "/auth/v1/logout") return responder(204);

    const yo = quien(req);
    if (yo && fallos.caducada) return responder(401, { code: "PGRST303", message: "JWT expired", details: null, hint: null });

    if (url.pathname === "/rest/v1/rpc/es_encargado") return responder(200, yo === EQUIPO);

    if (url.pathname.startsWith("/storage/v1/object/fotos-recetas/") && req.method === "POST") {
      if (yo !== EQUIPO) return responder(400, { statusCode: "403", error: "Unauthorized", message: "new row violates row-level security policy" });
      const nombre = url.pathname.split("/").pop();
      const tipo = req.headers["content-type"] ?? "";
      let datos = crudo;
      // supabase-js lo manda como formulario: se queda con la parte del archivo.
      if (tipo.startsWith("multipart/")) {
        const formulario = await new Response(crudo, { headers: { "Content-Type": tipo } }).formData();
        datos = Buffer.from(await [...formulario.values()].find((v) => typeof v !== "string").arrayBuffer());
      }
      fotos.set(nombre, datos);
      return responder(200, { Key: `fotos-recetas/${nombre}`, Id: "1" });
    }
    if (url.pathname.startsWith("/storage/v1/object/public/fotos-recetas/")) {
      const foto = fotos.get(url.pathname.split("/").pop());
      if (!foto) return responder(404, {});
      res.writeHead(200, { ...cabeceras, "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000" });
      return res.end(foto);
    }

    if (url.pathname === "/rest/v1/recetas") {
      const filtros = Object.fromEntries(
        [...url.searchParams].filter(([, v]) => v.startsWith("eq.")).map(([k, v]) => [k, v.slice(3)]),
      );
      try {
        let filas;
        if (req.method === "GET") {
          const w = Object.keys(filtros);
          filas = await leer(db, w.map((k, i) => `r.${k} = $${i + 1}`).join(" and ") || "true", Object.values(filtros));
        } else {
          const cuerpo = JSON.parse(crudo.toString());
          filas = req.method === "POST" ? await insertar(db, yo, cuerpo) : await actualizar(db, yo, filtros, cuerpo);
          escrituras.push({ metodo: req.method, filtros, cuerpo, filas: filas.length });
          if (fallos.perder > 0) { fallos.perder--; return req.socket.destroy(); }
        }
        return responder(req.method === "POST" ? 201 : 200, filas);
      } catch (e) {
        if (!e.code) throw e;
        const estado = e.code === "42501" ? (yo ? 403 : 401) : e.code === "23505" ? 409 : 400;
        return responder(estado, { code: e.code, message: e.message, details: e.detail ?? null, hint: null });
      }
    }
    responder(404, {});
  });
  await new Promise((listo) => servidor.listen(puerto, "127.0.0.1", listo));
  return {
    url: `http://127.0.0.1:${servidor.address().port}`, db, fallos, fotos, escrituras,
    cerrar: async () => { servidor.closeAllConnections(); servidor.close(); await db.close(); },
  };
}

if (process.argv[1] === import.meta.filename) {
  const { url } = await levantarServidor(Number(process.argv[2] ?? 3199));
  console.log(`Supabase de mentira en ${url} · código: ${CODIGO}`);
}
