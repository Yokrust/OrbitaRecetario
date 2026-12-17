import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Se publica como archivos estáticos (out/) en Cloudflare. Las cabeceras están en public/_headers.
  output: "export",
  // El contrato de datos (shared/tipos.ts) y el seed viven fuera de web/:
  // la raíz de Turbopack es la carpeta del proyecto para poder importarlos.
  turbopack: {
    root: path.join(__dirname, ".."),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  outputFileTracingRoot: path.join(__dirname, ".."),
};

export default nextConfig;
