# Órbita · Recetario de barra

App con las recetas de bebidas de la cafetería Órbita, un anticafé. La usan los baristas en tablets Android montadas en la
barra para encontrar una bebida en segundos y prepararla con las cantidades exactas del vaso pedido. También funciona en
celular, tablet vertical y ordenador, y sin conexión.

- **Publicada:** <https://recetario.orbita-anticafe.workers.dev> (v11)
- **Hecha con:** Next.js exportado como estático (Cloudflare Workers) y Supabase (Postgres, Realtime, Storage, Auth)
- **Diseño:** [Figma](https://www.figma.com/design/IA4V3rL5uczgNrKl1pREwU) y carpeta [`design/`](design)

## Documentación

| Para… | Lee |
|---|---|
| Entender todo el proyecto: qué es, cómo se usa, cómo está hecho, reglas, pasos y pendientes | **[docs/guia.md](docs/guia.md)** |
| Saber qué se ha hecho y en qué estado está | [docs/historial.md](docs/historial.md) |
| Trabajar en él siendo una IA | [AGENTS.md](AGENTS.md) |
| La app por dentro (correr, publicar, instalar en tablet) | [web/README.md](web/README.md) |
| La base de datos (modelo, seguridad, crear el proyecto) | [supabase/README.md](supabase/README.md) |
| La forma de una receta y sus cambios | [shared/tipos.ts](shared/tipos.ts) y [docs/contrato-datos.md](docs/contrato-datos.md) |

## Empezar en dos minutos

```bash
cd web
npm install
npm run dev
```

Abre <http://localhost:3000>. Sin `web/.env.local` usa las recetas de ejemplo empaquetadas y no toca ninguna base. Para
conectarla a Supabase, para probar y para publicar: [guía, sección 7](docs/guia.md#7-ponerla-en-marcha).

## Carpetas

| Carpeta | Qué hay |
|---|---|
| [`web/`](web) | La app (Next.js, TypeScript, Tailwind) y sus pruebas |
| [`supabase/`](supabase) | Migraciones SQL, seed y scripts de validación |
| [`shared/`](shared) | Contrato de datos que comparten la app y la base, y las recetas del seed |
| [`design/`](design) | Diseño por versiones (v1 en la raíz, v2, v3, v4): medidas, capturas y tokens |
| [`docs/`](docs) | Encargos, decisiones, el menú real en PDF, la guía y el historial |

`respaldos/` y los `.env.local` no están en git: llevan claves y datos de la base real.
