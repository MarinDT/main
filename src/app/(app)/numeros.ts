"use client";

import { useMemo } from "react";
import { mesDe } from "@/lib/cuotas";
import { diasDelMes } from "@/lib/fechas";
import { ahorrado, aPagar, lineaDeLibertad, numerosDelMes, pagosDelMes, porcentajePagado, proximos, todasLasCuotas, ultimoMesConCuotas } from "@/lib/resumen";
import { useDatos } from "./datos";

/** Todos los números calculados del mes actual, memorizados. */
export function useNumeros() {
  const { datos, hoy, listo } = useDatos();
  return useMemo(() => {
    if (!listo || !hoy) return null;
    const mes = mesDe(hoy);
    const cuotas = todasLasCuotas(datos);
    const delMes = numerosDelMes(datos, mes, cuotas);
    const pagos = pagosDelMes(datos, cuotas, hoy);
    return {
      mes,
      hoy,
      dia: Number(hoy.slice(8, 10)),
      diasDelMes: diasDelMes(mes),
      cuotas,
      delMes,
      linea: lineaDeLibertad(cuotas, mes, 7),
      ultimoMesConCuotas: ultimoMesConCuotas(cuotas.filter((c) => c.de > 1)),
      pagado: porcentajePagado(datos, cuotas, hoy),
      proximos: proximos(datos, hoy, 35, cuotas),
      pagosDelMes: pagos,
      /** Lo que falta pagar de tarjetas: todavía no bajó el disponible. */
      aPagar: aPagar(pagos),
      ahorrado: ahorrado(datos),
    };
  }, [datos, hoy, listo]);
}
