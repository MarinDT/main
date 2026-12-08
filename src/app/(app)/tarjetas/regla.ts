import { resumenDeCompra } from "@/lib/cuotas";
import { tarjetaDe } from "@/lib/resumen";
import type { Cuenta, Fecha } from "@/lib/modelo";

/** El resumen en el que entraría una compra hecha hoy con esta tarjeta. */
export function resumenDeCompraHoy(c: Cuenta, hoy: Fecha) {
  const t = tarjetaDe(c);
  if (!t || !hoy) return null;
  try {
    return resumenDeCompra(t, hoy);
  } catch {
    return null;
  }
}
