// Los números del mes a partir de los datos: libre para gastar, línea de
// libertad, próximos vencimientos y compras que se terminan de pagar.
//
// Reglas (ver CLAUDE.md):
// - Libre = cobrado del mes − suscripciones − tarjetas que vencen ese mes − gastos del mes.
// - Lo que se compra con tarjeta (en cuotas o en un pago) cuenta el mes en que
//   vence el resumen. Lo que se paga con una cuenta cuenta el día del gasto.
// - Pesos y dólares van siempre por separado.

import { mesDe, planDeCuotas, resumenDeCompra, resumenDelPeriodo, sumarMeses, type Cuota, type Resumen, type Tarjeta } from "./cuotas.ts";
import { diasEntre, fechaEnMes, sumarDias } from "./fechas.ts";
import { cero, type Cuenta, type Datos, type Fecha, type Gasto, type Mes, type Moneda, type PorMoneda } from "./modelo.ts";

export function tarjetaDe(c: Cuenta): Tarjeta | null {
  if (c.tipo !== "tarjeta" || c.diaCierre == null || c.diaVencimiento == null) return null;
  return { id: c.id, nombre: c.nombre, diaCierre: c.diaCierre, diaVencimiento: c.diaVencimiento, cierresCorridos: c.cierresCorridos };
}

export interface CuotaDeGasto extends Cuota {
  gasto: Gasto;
  cuenta: Cuenta;
}

/** Todas las cuotas de todo lo comprado con tarjeta (un pago = una cuota). */
export function todasLasCuotas(d: Pick<Datos, "cuentas" | "gastos">): CuotaDeGasto[] {
  const porId = new Map(d.cuentas.map((c) => [c.id, c]));
  const salida: CuotaDeGasto[] = [];
  for (const g of d.gastos) {
    const cuenta = porId.get(g.cuentaId);
    const t = cuenta && tarjetaDe(cuenta);
    if (!cuenta || !t) continue;
    const plan = planDeCuotas({ id: g.id, tarjetaId: t.id, fecha: g.fecha, montoTotal: g.monto, cuotas: g.cuotas, moneda: g.moneda }, t);
    for (const c of plan) salida.push({ ...c, gasto: g, cuenta });
  }
  return salida;
}

function esDeTarjeta(d: Pick<Datos, "cuentas">, cuentaId: string): boolean {
  return d.cuentas.some((c) => c.id === cuentaId && tarjetaDe(c) !== null);
}

export interface NumerosDelMes {
  cobrado: PorMoneda;
  suscripciones: PorMoneda;
  tarjetas: PorMoneda;
  gastado: PorMoneda;
  libre: PorMoneda;
}

export function numerosDelMes(d: Datos, mes: Mes, cuotas: CuotaDeGasto[] = todasLasCuotas(d)): NumerosDelMes {
  const cobrado = cero();
  for (const i of d.ingresos) if (mesDe(i.fecha) === mes) cobrado[i.moneda] += i.monto;

  const suscripciones = cero();
  for (const s of d.suscripciones) if (s.activa) suscripciones[s.moneda] += s.monto;

  const tarjetas = cero();
  for (const c of cuotas) if (mesDe(c.resumen.vencimiento) === mes) tarjetas[c.moneda] += c.monto;

  const gastado = cero();
  for (const g of d.gastos) if (mesDe(g.fecha) === mes && !esDeTarjeta(d, g.cuentaId)) gastado[g.moneda] += g.monto;

  const libre = cero();
  for (const m of ["ARS", "USD"] as Moneda[]) libre[m] = cobrado[m] - suscripciones[m] - tarjetas[m] - gastado[m];
  return { cobrado, suscripciones, tarjetas, gastado, libre };
}

/** Lo que hay que pagar de tarjetas mes a mes, desde `desde`, `n` meses. */
export function lineaDeLibertad(cuotas: CuotaDeGasto[], desde: Mes, n = 7): { mes: Mes; total: PorMoneda }[] {
  return Array.from({ length: n }, (_, i) => {
    const mes = sumarMeses(desde, i);
    const total = cero();
    for (const c of cuotas) if (mesDe(c.resumen.vencimiento) === mes) total[c.moneda] += c.monto;
    return { mes, total };
  });
}

/** El último mes con cuotas por pagar (según vencimiento), o null si no hay. */
export function ultimoMesConCuotas(cuotas: CuotaDeGasto[], moneda: Moneda = "ARS"): Mes | null {
  let ultimo: Mes | null = null;
  for (const c of cuotas) {
    const m = mesDe(c.resumen.vencimiento);
    if (c.moneda === moneda && (ultimo === null || m > ultimo)) ultimo = m;
  }
  return ultimo;
}

export function resumenPagado(d: Pick<Datos, "pagos">, cuentaId: string, periodo: Mes): boolean {
  return d.pagos.some((p) => p.cuentaId === cuentaId && p.periodo === periodo);
}

/**
 * Qué parte de lo comprado en cuotas ya está pagado (0 a 100), o null si no
 * hay compras en cuotas. Una cuota está paga si su resumen se marcó pagado o
 * si ya pasó su vencimiento.
 */
export function porcentajePagado(d: Datos, cuotas: CuotaDeGasto[], hoy: Fecha): number | null {
  let total = 0;
  let pago = 0;
  for (const c of cuotas) {
    if (c.de < 2 || c.moneda !== "ARS") continue;
    total += c.monto;
    if (c.resumen.vencimiento < hoy || resumenPagado(d, c.cuenta.id, c.resumen.periodo)) pago += c.monto;
  }
  return total === 0 ? null : Math.round((pago / total) * 100);
}

// ---------- próximos ----------

export type TipoProximo = "vencimiento" | "cierre" | "suscripcion";

export interface Proximo {
  tipo: TipoProximo;
  fecha: Fecha;
  cuenta?: Cuenta;
  periodo?: Mes;
  nombre: string;
  total?: PorMoneda;
  moneda?: Moneda;
  monto?: number;
  pagado?: boolean;
  vencido?: boolean;
  /** Compras en cuotas cuya última cuota está en este resumen. */
  terminan?: Gasto[];
}

/** Lo que entra en un resumen: total por moneda y compras que terminan. */
export function contenidoDelResumen(cuotas: CuotaDeGasto[], cuentaId: string, periodo: Mes) {
  const total = cero();
  const terminan: Gasto[] = [];
  for (const c of cuotas) {
    if (c.cuenta.id !== cuentaId || c.resumen.periodo !== periodo) continue;
    total[c.moneda] += c.monto;
    if (c.de > 1 && c.numero === c.de) terminan.push(c.gasto);
  }
  return { total, terminan };
}

/**
 * Vencimientos, cierres y suscripciones de los próximos `dias` días, más los
 * resúmenes que vencieron hace hasta 7 días y no se marcaron pagados (más
 * atrás se dan por pagados, para no llenar la lista con compras viejas).
 */
export function proximos(d: Datos, hoy: Fecha, dias = 35, cuotas: CuotaDeGasto[] = todasLasCuotas(d)): Proximo[] {
  const hasta = sumarDias(hoy, dias);
  const salida: Proximo[] = [];
  const mesHoy = mesDe(hoy);

  for (const cuenta of d.cuentas) {
    const t = tarjetaDe(cuenta);
    if (!t || cuenta.archivada) continue;
    for (let i = -2; i <= 2; i++) {
      const r = resumenDelPeriodo(t, sumarMeses(mesHoy, i));
      const { total, terminan } = contenidoDelResumen(cuotas, cuenta.id, r.periodo);
      const pagado = resumenPagado(d, cuenta.id, r.periodo);
      const hayDeuda = total.ARS > 0 || total.USD > 0;
      const vencido = r.vencimiento < hoy;
      if (hayDeuda && ((r.vencimiento >= hoy && r.vencimiento <= hasta) || (vencido && !pagado && diasEntre(r.vencimiento, hoy) <= 7))) {
        salida.push({ tipo: "vencimiento", fecha: r.vencimiento, cuenta, periodo: r.periodo, nombre: cuenta.nombre, total, pagado, vencido, terminan });
      }
      if (r.cierre >= hoy && r.cierre <= hasta) {
        salida.push({ tipo: "cierre", fecha: r.cierre, cuenta, periodo: r.periodo, nombre: cuenta.nombre });
      }
    }
  }

  for (const s of d.suscripciones) {
    if (!s.activa) continue;
    let fecha = fechaEnMes(mesHoy, s.diaCobro);
    if (fecha < hoy) fecha = fechaEnMes(sumarMeses(mesHoy, 1), s.diaCobro);
    if (fecha <= hasta) salida.push({ tipo: "suscripcion", fecha, nombre: s.nombre, moneda: s.moneda, monto: s.monto });
  }

  const orden: Record<TipoProximo, number> = { vencimiento: 0, suscripcion: 1, cierre: 2 };
  return salida.sort((a, b) => (a.fecha === b.fecha ? orden[a.tipo] - orden[b.tipo] : a.fecha < b.fecha ? -1 : 1));
}

/** En qué resumen cae una compra con tarjeta hoy (para el texto del gasto). */
export function primerVencimiento(cuenta: Cuenta, fecha: Fecha) {
  const t = tarjetaDe(cuenta);
  if (!t) return null;
  const plan = planDeCuotas({ id: "x", tarjetaId: t.id, fecha, montoTotal: 100, cuotas: 1, moneda: "ARS" }, t);
  return plan[0].resumen;
}

// ---------- página de cada tarjeta ----------

/** Una cuota está paga si su resumen se marcó pagado o si ya pasó su vencimiento. */
function cuotaPaga(d: Pick<Datos, "pagos">, c: CuotaDeGasto, hoy: Fecha): boolean {
  return c.resumen.vencimiento < hoy || resumenPagado(d, c.cuenta.id, c.resumen.periodo);
}

export interface ProximoPago {
  resumen: Resumen;
  total: PorMoneda;
  /** Ya pasó el vencimiento y no se marcó pagado (hasta 7 días atrás). */
  vencido: boolean;
}

/**
 * El próximo resumen a pagar de una tarjeta: uno vencido hace hasta 7 días
 * sin marcar pagado (si tenía algo), o si no el primero que vence desde hoy
 * y no está marcado pagado. Puede venir en cero.
 */
export function proximoPago(d: Pick<Datos, "pagos">, cuotas: CuotaDeGasto[], cuenta: Cuenta, hoy: Fecha): ProximoPago | null {
  const t = tarjetaDe(cuenta);
  if (!t) return null;
  const mesHoy = mesDe(hoy);
  for (let i = -2; i <= 3; i++) {
    const r = resumenDelPeriodo(t, sumarMeses(mesHoy, i));
    if (resumenPagado(d, cuenta.id, r.periodo)) continue;
    const { total } = contenidoDelResumen(cuotas, cuenta.id, r.periodo);
    const vencido = r.vencimiento < hoy;
    if (vencido && (diasEntre(r.vencimiento, hoy) > 7 || (total.ARS === 0 && total.USD === 0))) continue;
    return { resumen: r, total, vencido };
  }
  return null;
}

export interface RecordatorioDeTarjeta {
  cuenta: Cuenta;
  /** Lo próximo a pagar (puede venir en cero). */
  pago: ProximoPago | null;
  /** El próximo cierre: lo que se compre después entra en el resumen siguiente. */
  cierre: Fecha;
  /** Compras que terminan de pagarse en ese resumen. */
  terminan: Gasto[];
  /** El resumen anterior, si se marcó pagado y venció hace poco: para poder deshacerlo. */
  recienPagado: Resumen | null;
}

/** Una fila por tarjeta para el inicio: cuándo cierra, cuándo vence y cuánto. Las que vencen antes, primero. */
export function recordatoriosDeTarjetas(d: Pick<Datos, "cuentas" | "pagos">, cuotas: CuotaDeGasto[], hoy: Fecha): RecordatorioDeTarjeta[] {
  const salida: RecordatorioDeTarjeta[] = [];
  for (const cuenta of d.cuentas) {
    const t = tarjetaDe(cuenta);
    if (!t || cuenta.archivada) continue;
    const pago = proximoPago(d, cuotas, cuenta, hoy);
    const terminan = pago ? contenidoDelResumen(cuotas, cuenta.id, pago.resumen.periodo).terminan : [];
    let recienPagado: Resumen | null = null;
    if (pago) {
      const anterior = resumenDelPeriodo(t, sumarMeses(pago.resumen.periodo, -1));
      if (resumenPagado(d, cuenta.id, anterior.periodo) && diasEntre(anterior.vencimiento, hoy) <= 7) recienPagado = anterior;
    }
    salida.push({ cuenta, pago, cierre: resumenDeCompra(t, hoy).cierre, terminan, recienPagado });
  }
  const clave = (r: RecordatorioDeTarjeta) => r.pago?.resumen.vencimiento ?? "9999";
  return salida.sort((a, b) => (clave(a) < clave(b) ? -1 : clave(a) > clave(b) ? 1 : 0));
}

/** Todo lo juntado en objetivos (aportes menos retiros), por moneda. */
export function ahorrado(d: Pick<Datos, "objetivos" | "aportes">): PorMoneda {
  const moneda = new Map(d.objetivos.map((o) => [o.id, o.moneda]));
  const total = cero();
  for (const a of d.aportes) {
    const m = moneda.get(a.objetivoId);
    if (m) total[m] += a.monto;
  }
  return total;
}

export interface CompraEnCuotas {
  gasto: Gasto;
  /** La primera cuota que falta pagar. */
  actual: CuotaDeGasto;
  /** Lo que falta pagar, contando la actual. */
  queda: number;
  /** Mes (según vencimiento) de la última cuota. */
  termina: Mes;
}

/** Compras en cuotas de una tarjeta que todavía tienen cuotas por pagar, las más nuevas primero. */
export function comprasEnCuotas(d: Pick<Datos, "pagos">, cuotas: CuotaDeGasto[], cuentaId: string, hoy: Fecha): CompraEnCuotas[] {
  const porGasto = new Map<string, CuotaDeGasto[]>();
  for (const c of cuotas) {
    if (c.cuenta.id !== cuentaId || c.de < 2) continue;
    const lista = porGasto.get(c.gasto.id) ?? [];
    lista.push(c);
    porGasto.set(c.gasto.id, lista);
  }
  const salida: CompraEnCuotas[] = [];
  for (const lista of porGasto.values()) {
    lista.sort((a, b) => a.numero - b.numero);
    const i = lista.findIndex((c) => !cuotaPaga(d, c, hoy));
    if (i < 0) continue;
    salida.push({
      gasto: lista[i].gasto,
      actual: lista[i],
      queda: lista.slice(i).reduce((s, c) => s + c.monto, 0),
      termina: mesDe(lista[lista.length - 1].resumen.vencimiento),
    });
  }
  return salida.sort((a, b) => (a.gasto.fecha === b.gasto.fecha ? (a.gasto.creado < b.gasto.creado ? 1 : -1) : a.gasto.fecha < b.gasto.fecha ? 1 : -1));
}

// ---------- objetivos ----------

export interface EstadoObjetivo {
  juntado: number;
  falta: number;
  porcentaje: number;
  /** Promedio aportado por mes desde el primer aporte (centavos), 0 si no hay aportes. */
  ritmo: number;
  /** Mes en que se llega a este ritmo, o null si no hay ritmo. */
  llegaEn: Mes | null;
}

export function estadoObjetivo(d: Pick<Datos, "aportes">, objetivoId: string, meta: number, hoy: Fecha): EstadoObjetivo {
  const aportes = d.aportes.filter((a) => a.objetivoId === objetivoId).sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  const juntado = aportes.reduce((s, a) => s + a.monto, 0);
  const falta = Math.max(0, meta - juntado);
  const porcentaje = Math.max(0, Math.min(100, Math.floor((juntado / meta) * 100)));
  let ritmo = 0;
  if (aportes.length > 0 && juntado > 0) {
    const meses = Math.max(1, Math.ceil((diasEntre(aportes[0].fecha, hoy) + 1) / 30.44));
    ritmo = Math.round(juntado / meses);
  }
  const llegaEn = falta === 0 ? mesDe(hoy) : ritmo > 0 ? sumarMeses(mesDe(hoy), Math.ceil(falta / ritmo)) : null;
  return { juntado, falta, porcentaje, ritmo, llegaEn };
}
