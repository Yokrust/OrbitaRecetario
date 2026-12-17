import type { Metadata } from "next";
import { Ficha } from "@/components/Ficha";
import { recetasSeed } from "@/lib/recetas";

// Las recetas del seed se generan en el build (y el service worker las guarda).
// Las creadas después en Supabase no tienen página propia: las pinta app/not-found.tsx.
export function generateStaticParams() {
  return recetasSeed.map((r) => ({ slug: r.slug }));
}

export async function generateMetadata({ params }: PageProps<"/receta/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  return { title: recetasSeed.find((r) => r.slug === slug)?.nombre ?? "Receta" };
}

export default async function PaginaReceta({ params }: PageProps<"/receta/[slug]">) {
  const { slug } = await params;
  return <Ficha slug={slug} />;
}
