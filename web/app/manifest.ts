import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Órbita · Recetario de barra",
    short_name: "Órbita",
    description: "Recetas de bebidas de la barra de Órbita, con cantidades por tamaño.",
    lang: "es",
    start_url: "/",
    scope: "/",
    display: "fullscreen",
    display_override: ["fullscreen", "standalone"],
    // Gira en celular y tablet; la de la barra se queda en horizontal porque así está montada.
    orientation: "any",
    background_color: "#121614",
    theme_color: "#121614",
    categories: ["food", "productivity"],
    icons: [
      { src: "/iconos/icono-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/iconos/icono-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/iconos/icono-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
