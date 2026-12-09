// Los números del mes a partir de los datos: libre para gastar, línea de
// libertad, próximos vencimientos y compras que se terminan de pagar.
//
// Reglas (ver CLAUDE.md):
// - Libre = cobrado del mes − suscripciones − tarjetas pagadas en el mes − gastos
//   con cuentas del mes − aportes a objetivos del mes.
// - Comprar con tarjeta (en cuotas o en un pago) es solo un registro. Lo que baja
//   el disponible es el pago del resumen: el día que se paga y por lo que se pagó
//   (desde la v0.7.0). Lo que todavía falta pagar se muestra aparte ("a pagar").
// - Lo que se paga con una cuenta cuenta el día del gasto.
// - Pesos y dólares van siempre por separado.

import { mesDe, planDeCuotas, resumenDelPeriodo, sumarMeses, type Cuota, type Resumen, type Tarjeta } from "./cuotas.ts";
import { diasEntre, fechaEnMes, sumarDias } from "./fechas.ts";
import { cero, type Categoria, type Cuenta, type Datos, type Fecha, type Gasto, type Mes, type Moneda, type PagoResumen, type PorMoneda } from "./modelo.ts";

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

/** Lo que salió en el mes, separado por categoría. "sin" = gastos viejos todavía sin categoría. */
export type PorCategoria = Record<Categoria | "sin", PorMoneda>;

export interface NumerosDelMes {
  cobrado: PorMoneda;
  suscripciones: PorMoneda;
  tarjetas: PorMoneda;
  gastado: PorMoneda;
  /** Aportes a objetivos del mes (los retiros restan). */
  aportado: PorMoneda;
  libre: PorMoneda;
  porCategoria: PorCategoria;
}

export function numerosDelMes(d: Datos, mes: Mes, cuotas: CuotaDeGasto[] = todasLasCuotas(d)): NumerosDelMes {
  const porCategoria: PorCategoria = { necesidad: cero(), gusto: cero(), ahorro: cero(), sin: cero() };

  const cobrado = cero();
  for (const i of d.ingresos) if (mesDe(i.fecha) === mes) cobrado[i.moneda] += i.monto;

  const suscripciones = cero();
  for (const s of d.suscripciones) {
    if (!s.activa) continue;
    suscripciones[s.moneda] += s.monto;
    porCategoria[s.categoria][s.moneda] += s.monto;
  }

  // Tarjetas: lo pagado en el mes. Se reparte entre categorías según las cuotas
  // del resumen; si se pagó otro monto (intereses, impuestos), en proporción.
  const tarjetas = cero();
  for (const p of d.pagos) {
    if (mesDe(p.fecha) !== mes) continue;
    const { total, porCategoria: partes } = categoriasDelResumen(cuotas, p.cuentaId, p.periodo);
    const pagado = p.monto ?? total;
    for (const m of ["ARS", "USD"] as Moneda[]) {
      if (pagado[m] === 0) continue;
      tarjetas[m] += pagado[m];
      if (total[m] === 0) {
        porCategoria.sin[m] += pagado[m];
        continue;
      }
      let repartido = 0;
      const cats = (Object.keys(partes) as (Categoria | "sin")[]).filter((k) => partes[k][m] !== 0);
      cats.forEach((k, i) => {
        const parte = i === cats.length - 1 ? pagado[m] - repartido : Math.round((partes[k][m] * pagado[m]) / total[m]);
        porCategoria[k][m] += parte;
        repartido += parte;
      });
    }
  }

  const gastado = cero();
  for (const g of d.gastos) {
    if (mesDe(g.fecha) !== mes || esDeTarjeta(d, g.cuentaId)) continue;
    gastado[g.moneda] += g.monto;
    porCategoria[g.categoria ?? "sin"][g.moneda] += g.monto;
  }

  // Lo que se aporta a un objetivo también sale del disponible: es plata que se guardó.
  const aportado = cero();
  const monedaDe = new Map(d.objetivos.map((o) => [o.id, o.moneda]));
  for (const a of d.aportes) {
    const m = monedaDe.get(a.objetivoId);
    if (!m || mesDe(a.fecha) !== mes) continue;
    aportado[m] += a.monto;
    porCategoria.ahorro[m] += a.monto;
  }

  const libre = cero();
  for (const m of ["ARS", "USD"] as Moneda[]) libre[m] = cobrado[m] - suscripciones[m] - tarjetas[m] - gastado[m] - aportado[m];
  return { cobrado, suscripciones, tarjetas, gastado, aportado, libre, porCategoria };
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

/** Una tarjeta en el detalle de un mes: cuánto vence y qué cuotas lo forman. */
export interface DetalleTarjeta {
  cuenta: Cuenta;
  total: PorMoneda;
  cuotas: CuotaDeGasto[];
}

/**
 * Qué se paga de tarjetas en un mes (según vencimiento): el total, por tarjeta
 * y con cada cuota, de la más cara a la más barata. También cuánto queda
 * comprometido desde ese mes en adelante, para tener una visión de lo que viene.
 */
export function detalleDelMes(cuotas: CuotaDeGasto[], mes: Mes): { total: PorMoneda; tarjetas: DetalleTarjeta[]; desdeAca: PorMoneda; ultimas: number } {
  const total = cero();
  const desdeAca = cero();
  const porCuenta = new Map<string, DetalleTarjeta>();
  let ultimas = 0;
  for (const c of cuotas) {
    const m = mesDe(c.resumen.vencimiento);
    if (m >= mes) desdeAca[c.moneda] += c.monto;
    if (m !== mes) continue;
    total[c.moneda] += c.monto;
    if (c.de > 1 && c.numero === c.de) ultimas++;
    const t = porCuenta.get(c.cuenta.id) ?? { cuenta: c.cuenta, total: cero(), cuotas: [] };
    t.total[c.moneda] += c.monto;
    t.cuotas.push(c);
    porCuenta.set(c.cuenta.id, t);
  }
  const peso = (x: PorMoneda) => x.ARS + x.USD * 1000;
  const tarjetas = [...porCuenta.values()].sort((a, b) => peso(b.total) - peso(a.total));
  for (const t of tarjetas) t.cuotas.sort((a, b) => b.monto - a.monto);
  return { total, tarjetas, desdeAca, ultimas };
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

export function pagoDe(d: Pick<Datos, "pagos">, cuentaId: string, periodo: Mes): PagoResumen | null {
  return d.pagos.find((p) => p.cuentaId === cuentaId && p.periodo === periodo) ?? null;
}

/** Lo que entra en un resumen, separado por la categoría de cada compra. */
export function categoriasDelResumen(cuotas: CuotaDeGasto[], cuentaId: string, periodo: Mes) {
  const total = cero();
  const porCategoria: PorCategoria = { necesidad: cero(), gusto: cero(), ahorro: cero(), sin: cero() };
  for (const c of cuotas) {
    if (c.cuenta.id !== cuentaId || c.resumen.periodo !== periodo) continue;
    total[c.moneda] += c.monto;
    porCategoria[c.gasto.categoria ?? "sin"][c.moneda] += c.monto;
  }
  return { total, porCategoria };
}

/** Lo que se pagó de un resumen: el monto cargado o, si no hay, la suma de sus cuotas. */
export function montoDelPago(p: PagoResumen, cuotas: CuotaDeGasto[]): PorMoneda {
  return p.monto ?? categoriasDelResumen(cuotas, p.cuentaId, p.periodo).total;
}

/**
 * Lo que se gastó (gastos con cuentas + pagos de tarjeta) en un mes, hasta un
 * día (inclusive). Sirve para comparar con el mes pasado "a esta altura".
 * Lo que va a Ahorro no cuenta: ahorrar más no es gastar más.
 */
export function salioHasta(d: Pick<Datos, "cuentas" | "gastos" | "pagos">, cuotas: CuotaDeGasto[], mes: Mes, dia: number): PorMoneda {
  const total = cero();
  const tope = `${mes}-${String(dia).padStart(2, "0")}`;
  const enRango = (f: Fecha) => f.startsWith(mes) && f <= tope;
  const tarjetas = new Set(d.cuentas.filter((c) => c.tipo === "tarjeta").map((c) => c.id));
  for (const g of d.gastos) if (enRango(g.fecha) && !tarjetas.has(g.cuentaId) && g.categoria !== "ahorro") total[g.moneda] += g.monto;
  for (const p of d.pagos) {
    if (!enRango(p.fecha)) continue;
    const m = montoDelPago(p, cuotas);
    total.ARS += m.ARS;
    total.USD += m.USD;
  }
  return total;
}

/** Diferencia porcentual redondeada (de `antes` a `ahora`), o null si antes fue cero. */
export function cambioPorcentual(antes: number, ahora: number): number | null {
  if (antes <= 0) return null;
  return Math.round((ahora / antes - 1) * 100);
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

export interface PagoDelMes {
  cuenta: Cuenta;
  resumen: Resumen;
  total: PorMoneda;
  pagado: boolean;
  /** El pago cargado, si ya se pagó. */
  pago: PagoResumen | null;
  /** Ya pasó el vencimiento. */
  vencido: boolean;
  /** Las cuotas que entran en este resumen ("la heladera 3/9"). */
  cuotas: { gasto: Gasto; numero: number; de: number }[];
  /** Cuántas compras en un pago entran en este resumen. */
  sueltas: number;
  /** Compras que terminan de pagarse con este resumen. */
  terminan: Gasto[];
}

/**
 * Lo que hay que pagar de cada tarjeta este mes: el resumen que vence en el
 * mes de hoy (siempre el mismo hasta que cambia el mes, pagado o no), más uno
 * del mes anterior que venció hace hasta 31 días y no se pagó: como la tarjeta
 * descuenta al pagarla, no puede quedar olvidado.
 */
export function pagosDelMes(d: Pick<Datos, "cuentas" | "pagos">, cuotas: CuotaDeGasto[], hoy: Fecha): PagoDelMes[] {
  const mesHoy = mesDe(hoy);
  const salida: PagoDelMes[] = [];
  for (const cuenta of d.cuentas) {
    const t = tarjetaDe(cuenta);
    if (!t || cuenta.archivada) continue;
    for (let i = -2; i <= 1; i++) {
      const resumen = resumenDelPeriodo(t, sumarMeses(mesHoy, i));
      const pago = pagoDe(d, cuenta.id, resumen.periodo);
      const delMes = mesDe(resumen.vencimiento) === mesHoy;
      const atrasado = !pago && resumen.vencimiento < hoy && diasEntre(resumen.vencimiento, hoy) <= 31;
      if (!delMes && !atrasado) continue;
      const total = cero();
      const lista: PagoDelMes["cuotas"] = [];
      const terminan: Gasto[] = [];
      let sueltas = 0;
      for (const c of cuotas) {
        if (c.cuenta.id !== cuenta.id || c.resumen.periodo !== resumen.periodo) continue;
        total[c.moneda] += c.monto;
        if (c.de === 1) sueltas++;
        else lista.push({ gasto: c.gasto, numero: c.numero, de: c.de });
        if (c.de > 1 && c.numero === c.de) terminan.push(c.gasto);
      }
      if (total.ARS === 0 && total.USD === 0) continue;
      salida.push({
        cuenta,
        resumen,
        total,
        pagado: pago !== null,
        pago,
        vencido: resumen.vencimiento < hoy,
        cuotas: lista,
        sueltas,
        terminan,
      });
    }
  }
  return salida.sort((a, b) => (a.resumen.vencimiento < b.resumen.vencimiento ? -1 : a.resumen.vencimiento > b.resumen.vencimiento ? 1 : 0));
}

/** Lo que falta pagar de tarjetas (los resúmenes del mes sin pagar). */
export function aPagar(pagos: PagoDelMes[]): PorMoneda {
  const total = cero();
  for (const p of pagos) {
    if (p.pagado) continue;
    total.ARS += p.total.ARS;
    total.USD += p.total.USD;
  }
  return total;
}

/** Todo lo ahorrado: aportes a objetivos (menos retiros) y gastos con categoría Ahorro, por moneda. */
export function ahorrado(d: Pick<Datos, "objetivos" | "aportes" | "gastos">): PorMoneda {
  const moneda = new Map(d.objetivos.map((o) => [o.id, o.moneda]));
  const total = cero();
  for (const a of d.aportes) {
    const m = moneda.get(a.objetivoId);
    if (m) total[m] += a.monto;
  }
  for (const g of d.gastos) if (g.categoria === "ahorro") total[g.moneda] += g.monto;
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
