import type { Metadata } from "next";
import { Calendario } from "./calendario";

export const metadata: Metadata = { title: "Calendario · main" };

export default function Pagina() {
  return <Calendario />;
}
