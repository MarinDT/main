import type { Metadata } from "next";
import { Simulador } from "./simulador";

export const metadata: Metadata = { title: "¿Y si lo compro? · main" };

export default function Pagina() {
  return <Simulador />;
}
