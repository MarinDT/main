import type { Metadata } from "next";
import { Historial } from "./historial";

export const metadata: Metadata = { title: "Historial · main" };

export default function Pagina() {
  return <Historial />;
}
