import { Suspense } from "react";
import type { Metadata } from "next";
import { PaginaTarjeta } from "./tarjeta";

export const metadata: Metadata = { title: "Tarjeta · main" };

export default function Pagina() {
  // El id sale de la dirección, que se conoce recién al abrirla: por eso el Suspense.
  return (
    <Suspense fallback={null}>
      <PaginaTarjeta />
    </Suspense>
  );
}
