import type { Metadata } from "next";
import { Tarjetas } from "./tarjetas";

export const metadata: Metadata = { title: "Tarjetas y cuentas · main" };

export default function Pagina() {
  return <Tarjetas />;
}
