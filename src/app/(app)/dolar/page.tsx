import type { Metadata } from "next";
import { Dolar } from "./dolar";

export const metadata: Metadata = { title: "Dólar · main" };

export default function Pagina() {
  return <Dolar />;
}
