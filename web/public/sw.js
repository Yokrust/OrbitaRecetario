/*
 * Service worker de Órbita · Recetario de barra.
 *
 * - Estáticos con hash (/_next/static, iconos, fuentes): primero caché.
 * - Páginas y datos RSC: primero red, si falla la copia guardada.
 * - Fotos locales (/fotos): primero caché, se actualizan en segundo plano.
 * - Fotos subidas al bucket: primero caché; su nombre es único, así que no cambian.
 * - Lo demás de Supabase no pasa por aquí: las recetas se guardan en localStorage desde la app.
 *
 * La app avisa con postMessage({ tipo: "precachear", urls }) de todas las fichas
 * para que se puedan abrir sin conexión aunque nunca se hayan visitado.
 */

const VERSION = "orbita-v11";
const CACHE_PAGINAS = `${VERSION}-paginas`;
const CACHE_ESTATICOS = `${VERSION}-estaticos`;

const INICIALES = [
  "/",
  "/nueva",
  "/editar",
  "/404",
  "/manifest.webmanifest",
  "/iconos/icono-192.png",
  "/iconos/icono-512.png",
];

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches
      .open(CACHE_PAGINAS)
      .then((cache) => cache.addAll(INICIALES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((claves) =>
        Promise.all(claves.filter((c) => !c.startsWith(VERSION)).map((c) => caches.delete(c))),
      )
      .then(() => self.clients.claim()),
  );
});

function esEstatico(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/iconos/") ||
    /\.(woff2?|ttf)$/.test(url.pathname)
  );
}

async function primeroCache(peticion) {
  const guardada = await caches.match(peticion, { ignoreVary: true });
  if (guardada) return guardada;
  const respuesta = await fetch(peticion);
  if (respuesta.ok) {
    const cache = await caches.open(CACHE_ESTATICOS);
    cache.put(peticion, respuesta.clone());
  }
  return respuesta;
}

async function cacheYActualiza(peticion) {
  const cache = await caches.open(CACHE_ESTATICOS);
  const guardada = await cache.match(peticion);
  const red = fetch(peticion)
    .then((r) => {
      if (r.ok) cache.put(peticion, r.clone());
      return r;
    })
    .catch(() => guardada || Response.error());
  return guardada || red;
}

/** Fotos que sube el equipo. Se piden con CORS: una respuesta opaca ocuparía varios MB de cuota. */
function esFotoSubida(url) {
  return url.pathname.includes("/storage/v1/object/public/fotos-recetas/");
}

async function fotoSubida(url) {
  const cache = await caches.open(CACHE_ESTATICOS);
  const guardada = await cache.match(url);
  if (guardada) return guardada;
  const respuesta = await fetch(url, { mode: "cors", credentials: "omit" });
  if (respuesta.ok) cache.put(url, respuesta.clone());
  return respuesta;
}

async function primeroRed(peticion, esNavegacion) {
  const cache = await caches.open(CACHE_PAGINAS);
  // /editar?receta=latte es siempre la misma página: se guarda una sola vez.
  const { pathname, search } = new URL(peticion.url);
  const conParametros = esNavegacion && search !== "";
  try {
    const respuesta = await fetch(peticion);
    if (respuesta.ok && !conParametros) cache.put(peticion, respuesta.clone());
    return respuesta;
  } catch {
    const guardada = await cache.match(conParametros ? pathname : peticion, { ignoreVary: true, ignoreSearch: !esNavegacion });
    if (guardada) return guardada;
    if (esNavegacion) {
      // Receta creada después de publicar: /404 la pinta con los datos guardados en la tablet.
      const generica = pathname.startsWith("/receta/") && (await cache.match("/404"));
      if (generica) return generica;
      // Ficha nunca guardada: mejor el catálogo que la pantalla de error de Chrome.
      const inicio = await cache.match("/");
      if (inicio) return inicio;
    }
    // Para RSC, un error hace que Next pida la página completa (que sí puede estar guardada).
    return Response.error();
  }
}

self.addEventListener("fetch", (evento) => {
  const { request } = evento;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (esFotoSubida(url)) return evento.respondWith(fotoSubida(url.href));
  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/sw.js") return;

  if (esEstatico(url)) {
    evento.respondWith(primeroCache(request));
  } else if (url.pathname.startsWith("/fotos/")) {
    evento.respondWith(cacheYActualiza(request));
  } else if (request.mode === "navigate") {
    evento.respondWith(primeroRed(request, true));
  } else if (request.headers.get("RSC") === "1" || url.searchParams.has("_rsc")) {
    evento.respondWith(primeroRed(request, false));
  } else if (url.pathname === "/manifest.webmanifest") {
    evento.respondWith(primeroRed(request, true));
  }
});

/** Guarda una página y los JS/CSS que necesita para hidratarse sin conexión. */
async function precachearPagina(url) {
  const paginas = await caches.open(CACHE_PAGINAS);
  const estaticos = await caches.open(CACHE_ESTATICOS);
  const respuesta = await fetch(url, { credentials: "same-origin" });
  if (!respuesta.ok) return;
  const html = await respuesta.clone().text();
  await paginas.put(url, respuesta);
  const recursos = new Set(html.match(/\/_next\/static\/[^"'\s)\\]+/g) || []);
  await Promise.all(
    [...recursos].map(async (r) => {
      if (await estaticos.match(r)) return;
      try {
        const res = await fetch(r);
        if (res.ok) await estaticos.put(r, res);
      } catch {
        /* se reintenta en el próximo aviso */
      }
    }),
  );
}

self.addEventListener("message", (evento) => {
  const datos = evento.data || {};
  if (datos.tipo !== "precachear" || !Array.isArray(datos.urls)) return;
  evento.waitUntil(
    (async () => {
      const paginas = await caches.open(CACHE_PAGINAS);
      for (const url of datos.urls) {
        try {
          if (url.startsWith("/fotos/")) {
            const estaticos = await caches.open(CACHE_ESTATICOS);
            if (!(await estaticos.match(url))) {
              const r = await fetch(url);
              if (r.ok) await estaticos.put(url, r);
            }
          } else if (esFotoSubida(new URL(url, self.location.origin))) {
            await fotoSubida(url);
          } else if (!(await paginas.match(url))) {
            await precachearPagina(url);
          }
        } catch {
          /* sin red: se reintenta en el próximo arranque */
        }
      }
    })(),
  );
});
