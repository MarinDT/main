import type { Metadata } from "next";
import { Objetivos } from "./objetivos";

export const metadata: Metadata = { title: "Ahorro · main" };

export default function Pagina() {
  return <Objetivos />;
}
