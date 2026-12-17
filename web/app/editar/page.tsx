import type { Metadata } from "next";
import { RutaFormulario } from "@/components/RutaFormulario";

export const metadata: Metadata = { title: "Editar receta" };

export default function PaginaEditar() {
  return <RutaFormulario modo="editar" />;
}
