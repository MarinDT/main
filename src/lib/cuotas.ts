// Cálculo de resúmenes y cuotas de tarjetas de crédito.
//
// Reglas (ver CLAUDE.md):
// - Una compra hecha hasta el día de cierre (inclusive) entra en el resumen
//   que cierra ese mes; si es posterior, en el del mes siguiente.
// - Cada resumen vence el día de vencimiento: el mismo mes del cierre si ese
//   día es posterior al cierre, o el mes siguiente si no.
// - La cuota N cae N-1 resúmenes después del primero.
// - El banco puede correr el cierre de un mes puntual: se guarda en
//   `cierresCorridos` con la clave "AAAA-MM".
//
// Fechas: texto "AAAA-MM-DD" y meses "AAAA-MM", sin objetos Date, para que la
// zona horaria nunca corra un día. Montos: enteros en centavos.
// Este archivo no importa nada para poder probarlo con `node --test`.

export type Fecha = string; // "2026-12-08"
export type Mes = string; // "2026-12"
export type Moneda = "ARS" | "USD";

export interface Tarjeta {
  id: string;
  nombre: string;
  diaCierre: number; // 1 a 31; si el mes es más corto, se usa su último día
  diaVencimiento: number; // 1 a 31
  cierresCorridos?: Record<Mes, number>;
}

export interface Resumen {
  periodo: Mes; // mes en que cierra
  cierre: Fecha;
  vencimiento: Fecha;
}

export interface Compra {
  id: string;
  tarjetaId: string;
  fecha: Fecha;
  montoTotal: number; // centavos
  cuotas: number; // 1 = un solo pago
  moneda: Moneda;
}

export interface Cuota {
  compraId: string;
  numero: number; // 1..cuotas
  de: number;
  monto: number; // centavos
  moneda: Moneda;
  resumen: Resumen;
}

// ---------- fechas ----------

function partes(fecha: Fecha): [number, number, number] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  if (!m) throw new Error(`Fecha inválida: ${fecha}`);
  const [a, mes, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (mes < 1 || mes > 12 || d < 1 || d > diasDelMes(a, mes)) throw new Error(`Fecha inválida: ${fecha}`);
  return [a, mes, d];
}

function diasDelMes(anio: number, mes: number): number {
  return [31, esBisiesto(anio) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mes - 1];
}

function esBisiesto(a: number): boolean {
  return (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0;
}

const dos = (n: number) => String(n).padStart(2, "0");

export function mesDe(fecha: Fecha): Mes {
  const [a, m] = partes(fecha);
  return `${a}-${dos(m)}`;
}

export function sumarMeses(mes: Mes, n: number): Mes {
  const m = /^(\d{4})-(\d{2})$/.exec(mes);
  if (!m) throw new Error(`Mes inválido: ${mes}`);
  const total = Number(m[1]) * 12 + (Number(m[2]) - 1) + n;
  return `${Math.floor(total / 12)}-${dos((total % 12) + 1)}`;
}

function fechaEn(mes: Mes, dia: number): Fecha {
  const [a, m] = mes.split("-").map(Number);
  return `${mes}-${dos(Math.min(dia, diasDelMes(a, m)))}`;
}

// ---------- validación ----------

function validarDia(dia: number, que: string) {
  if (!Number.isInteger(dia) || dia < 1 || dia > 31) throw new Error(`${que} tiene que ser un día del 1 al 31`);
}

export function validarTarjeta(t: Tarjeta) {
  validarDia(t.diaCierre, "El cierre");
  validarDia(t.diaVencimiento, "El vencimiento");
  for (const [mes, dia] of Object.entries(t.cierresCorridos ?? {})) {
    sumarMeses(mes, 0);
    validarDia(dia, `El cierre corrido de ${mes}`);
  }
}

// ---------- resúmenes ----------

/** El resumen de una tarjeta que cierra en `periodo`. */
export function resumenDelPeriodo(t: Tarjeta, periodo: Mes): Resumen {
  validarTarjeta(t);
  const diaCierre = t.cierresCorridos?.[periodo] ?? t.diaCierre;
  const mesVence = t.diaVencimiento > t.diaCierre ? periodo : sumarMeses(periodo, 1);
  return {
    periodo,
    cierre: fechaEn(periodo, diaCierre),
    vencimiento: fechaEn(mesVence, t.diaVencimiento),
  };
}

/** El resumen en el que entra una compra hecha en `fecha`. */
export function resumenDeCompra(t: Tarjeta, fecha: Fecha): Resumen {
  partes(fecha);
  const esteMes = resumenDelPeriodo(t, mesDe(fecha));
  return fecha <= esteMes.cierre ? esteMes : resumenDelPeriodo(t, sumarMeses(esteMes.periodo, 1));
}

// ---------- cuotas ----------

/**
 * Divide la compra en cuotas. Si el total no se divide justo, la diferencia
 * de centavos va a la primera cuota, como hacen los bancos.
 */
export function planDeCuotas(compra: Compra, t: Tarjeta): Cuota[] {
  const { cuotas, montoTotal } = compra;
  if (!Number.isInteger(cuotas) || cuotas < 1 || cuotas > 72) throw new Error("Las cuotas tienen que ser un número entero entre 1 y 72");
  if (!Number.isInteger(montoTotal) || montoTotal <= 0) throw new Error("El monto tiene que ser un entero positivo en centavos");
  if (compra.tarjetaId !== t.id) throw new Error("La compra no es de esta tarjeta");

  const base = Math.floor(montoTotal / cuotas);
  const primera = resumenDeCompra(t, compra.fecha);
  return Array.from({ length: cuotas }, (_, i) => ({
    compraId: compra.id,
    numero: i + 1,
    de: cuotas,
    monto: i === 0 ? montoTotal - base * (cuotas - 1) : base,
    moneda: compra.moneda,
    resumen: i === 0 ? primera : resumenDelPeriodo(t, sumarMeses(primera.periodo, i)),
  }));
}

/** Mes (según vencimiento) en que se paga la última cuota de la compra. */
export function mesDeLiberacion(compra: Compra, t: Tarjeta): Mes {
  const plan = planDeCuotas(compra, t);
  return mesDe(plan[plan.length - 1].resumen.vencimiento);
}

/**
 * Total de cuotas a pagar por mes de vencimiento y por moneda.
 * Es lo que dibuja la "línea de libertad" y lo que resta el "libre para gastar".
 */
export function cuotasPorMes(compras: Compra[], tarjetas: Tarjeta[]): Map<Mes, Record<Moneda, number>> {
  const porId = new Map(tarjetas.map((t) => [t.id, t]));
  const totales = new Map<Mes, Record<Moneda, number>>();
  for (const compra of compras) {
    const t = porId.get(compra.tarjetaId);
    if (!t) throw new Error(`No existe la tarjeta ${compra.tarjetaId}`);
    for (const c of planDeCuotas(compra, t)) {
      const mes = mesDe(c.resumen.vencimiento);
      const fila = totales.get(mes) ?? { ARS: 0, USD: 0 };
      fila[c.moneda] += c.monto;
      totales.set(mes, fila);
    }
  }
  return new Map([...totales.entries()].sort(([a], [b]) => (a < b ? -1 : 1)));
}

// ---------- libre para gastar ----------

export interface MesEnPesos {
  cobrado: number;
  suscripciones: number;
  cuotasQueVencen: number;
  gastado: number;
}

/** Libre = cobrado − suscripciones − cuotas que vencen − gastado (puede dar negativo). */
export function libreParaGastar(m: MesEnPesos): number {
  return m.cobrado - m.suscripciones - m.cuotasQueVencen - m.gastado;
}
