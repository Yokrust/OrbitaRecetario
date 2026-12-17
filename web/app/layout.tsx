import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk } from "next/font/google";
import { RegistroSW } from "@/components/RegistroSW";
import { ProveedorFiltros, ProveedorRecetas } from "@/lib/estado";
import "./globals.css";

// Variable (wght 100–900). Sus cifras se distinguen mejor a distancia que las de Archivo.
const hanken = Hanken_Grotesk({
  subsets: ["latin"],
  variable: "--font-hanken",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Órbita · Recetario de barra", template: "%s · Órbita" },
  description: "Recetas de bebidas de la barra de Órbita, con cantidades por tamaño.",
  applicationName: "Órbita",
  appleWebApp: { capable: true, title: "Órbita", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  icons: {
    icon: [{ url: "/iconos/icono-192.png", sizes: "192x192", type: "image/png" }],
    apple: "/iconos/icono-180.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#121614",
  colorScheme: "dark",
  // Muescas: se respetan con env(safe-area-inset-*) (clase .zona-segura).
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={hanken.variable}>
      <body>
        <ProveedorRecetas>
          <ProveedorFiltros>{children}</ProveedorFiltros>
        </ProveedorRecetas>
        <RegistroSW />
      </body>
    </html>
  );
}
