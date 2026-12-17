import type { Metadata } from "next";
import { RutaFormulario } from "@/components/RutaFormulario";

export const metadata: Metadata = { title: "Añadir receta" };

export default function PaginaNueva() {
  return <RutaFormulario modo="nueva" />;
}
