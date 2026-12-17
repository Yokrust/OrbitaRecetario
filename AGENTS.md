# Instrucciones para una IA que trabaje en este proyecto

Lee primero [`docs/guia.md`](docs/guia.md) (todo el proyecto) y [`docs/historial.md`](docs/historial.md) (qué se ha
hecho y el estado actual). Antes de tocar `web/`, lee también [`web/AGENTS.md`](web/AGENTS.md): la versión de Next.js es
más nueva que lo que conoces.

## Con quién trabajas

La usuaria es quien encarga la app y decide. Habla en español: responde y documenta en español, con frases cortas y sin
jerga cuando no haga falta. Lo que es un supuesto, dilo como supuesto.

## Reglas del contenido (las decidió la usuaria)

1. **No inventes datos.** El menú en PDF (`docs/fuentes/`) manda. Si no da una cantidad, un paso, un vaso o un tamaño,
   queda vacío o con las palabras del menú. Las dudas se anotan en `docs/menu-anticafe.md` y se le preguntan; no las
   resuelvas por tu cuenta.
2. **Vacío es «sin dato».** Nunca «Sin hielo», «Sin garnish» ni «Sin alérgenos». Alérgenos vacíos: «Alérgenos sin
   revisar».
3. **Espresso solo en shots**: «1 shot sencillo» o «1 shot doble». Nunca ml ni g.
4. **Para llevar tiene otras cantidades.** Donde falten, «Falta». Nunca calcules ni copies solas las de tomar aquí.
5. **Leche vegetal fuera**: ni filtro, ni dato, ni aviso de leches alternativas.
6. **Nunca se borra una receta**: se oculta con `activa = false`.

## Reglas técnicas

1. **La tablet de la barra no cambia.** Desde 1240 px de ancho, la app debe verse igual píxel a píxel. Compruébalo a
   1280×800 después de cualquier cambio de interfaz.
2. **El contrato de datos es `shared/`.** Un cambio ahí va con su migración (aditiva: las tablets con la versión anterior
   siguen funcionando), `shared/database.types.ts`, el seed regenerado y una entrada fechada en `docs/contrato-datos.md`.
3. **`supabase/seed.sql` se genera** con `node supabase/scripts/generar-seed.ts`; no se edita a mano.
4. **Los vasos** salen de `design/v3/vasos.json`; añadir uno es una línea en `shared/vasos.ts`, su forma en el diseño y una
   migración (ver la guía, sección 8).
5. **Colores y letra solo de los tokens** de `web/app/globals.css`. La paleta de Tailwind está vacía a propósito.
6. **Antes de dar algo por terminado**, en `web/`: `npm run lint`, `npm test` y `npm run build`.
7. Al publicar una versión nueva, sube `VERSION` en `web/public/sw.js`.

## Lo que nunca haces sin el sí explícito de la usuaria

- Publicar (`npx wrangler deploy`).
- Aplicar migraciones a la base real, o cualquier escritura en ella.
- Volver a cargar el seed en la base real: **borraría lo que el equipo ha editado desde la app**.
- Hacer commit o push.

Y nunca: escribir, pedir por chat ni inventar el **código del equipo**; poner la clave `service_role` en el front; subir
`respaldos/` o un `.env` a git.

## Antes de un cambio arriesgado

Haz una copia en `respaldos/` (de `web/` o un volcado de la base) con la fecha en el nombre, como las que ya hay.
