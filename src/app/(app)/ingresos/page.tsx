import type { Metadata } from "next";
import { Ingresos } from "./ingresos";

export const metadata: Metadata = { title: "Ingresos · main" };

export default function Pagina() {
  return <Ingresos />;
}
