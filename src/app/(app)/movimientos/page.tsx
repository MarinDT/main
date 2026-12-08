import type { Metadata } from "next";
import { Movimientos } from "./movimientos";

export const metadata: Metadata = { title: "Movimientos · main" };

export default function Pagina() {
  return <Movimientos />;
}
