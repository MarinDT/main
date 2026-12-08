// "¿Y si lo compro?": muestra cómo cambiaría la línea de libertad con una
// compra en cuotas, sin guardar nada.

import { mesDe, planDeCuotas, sumarMeses } from "./cuotas.ts";
import { tarjetaDe, type CuotaDeGasto } from "./resumen.ts";
import type { Cuenta, Fecha, Mes, Moneda } from "./modelo.ts";

export interface Simulacion {
  meses: { mes: Mes; antes: number; agregado: number }[];
  porCuota: number;
  primerVencimiento: Fecha;
  ultimoMes: Mes;
  pico: { mes: Mes; total: number } | null;
}

export function simular(
  cuotas: CuotaDeGasto[],
  tarjeta: Cuenta,
  hoy: Fecha,
  monto: number,
  n: number,
  moneda: Moneda = "ARS",
  minimoMeses = 7,
): Simulacion | null {
  const t = tarjetaDe(tarjeta);
  if (!t || monto <= 0) return null;
  const plan = planDeCuotas({ id: "simulada", tarjetaId: t.id, fecha: hoy, montoTotal: monto, cuotas: n, moneda }, t);
  const desde = mesDe(hoy);
  const ultimoMes = mesDe(plan[plan.length - 1].resumen.vencimiento);
  let largo = minimoMeses;
  while (sumarMeses(desde, largo - 1) < ultimoMes) largo++;

  const meses = Array.from({ length: largo }, (_, i) => {
    const mes = sumarMeses(desde, i);
    const antes = cuotas.filter((c) => c.moneda === moneda && mesDe(c.resumen.vencimiento) === mes).reduce((s, c) => s + c.monto, 0);
    const agregado = plan.filter((c) => mesDe(c.resumen.vencimiento) === mes).reduce((s, c) => s + c.monto, 0);
    return { mes, antes, agregado };
  });
  const pico = meses.reduce<{ mes: Mes; total: number } | null>((p, m) => {
    const total = m.antes + m.agregado;
    return !p || total > p.total ? { mes: m.mes, total } : p;
  }, null);

  return {
    meses,
    porCuota: plan[plan.length - 1].monto,
    primerVencimiento: plan[0].resumen.vencimiento,
    ultimoMes,
    pico,
  };
}

/** Con qué tarjeta la primera cuota cae más tarde (si comprás hoy). */
export function mejorTarjetaParaHoy(tarjetas: Cuenta[], hoy: Fecha): { cuenta: Cuenta; vencimiento: Fecha }[] {
  return tarjetas
    .map((cuenta) => {
      const t = tarjetaDe(cuenta);
      if (!t) return null;
      const [c] = planDeCuotas({ id: "x", tarjetaId: t.id, fecha: hoy, montoTotal: 100, cuotas: 1, moneda: "ARS" }, t);
      return { cuenta, vencimiento: c.resumen.vencimiento };
    })
    .filter((x): x is { cuenta: Cuenta; vencimiento: Fecha } => x !== null)
    .sort((a, b) => (a.vencimiento > b.vencimiento ? -1 : a.vencimiento < b.vencimiento ? 1 : 0));
}
