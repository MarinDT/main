// Fechas como texto "AAAA-MM-DD", sin zona horaria. Sin imports de React.

import type { Fecha, Mes } from "./cuotas.ts";

export const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const MESES_CORTOS = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"];
export const DIAS_CORTOS = ["DOM", "LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB"];

const dos = (n: number) => String(n).padStart(2, "0");

/** Hoy según el reloj del dispositivo (hora local, no UTC). */
export function hoyLocal(ahora: Date = new Date()): Fecha {
  return `${ahora.getFullYear()}-${dos(ahora.getMonth() + 1)}-${dos(ahora.getDate())}`;
}

function aUTC(f: Fecha): number {
  const [a, m, d] = f.split("-").map(Number);
  return Date.UTC(a, m - 1, d);
}

function deUTC(ms: number): Fecha {
  const x = new Date(ms);
  return `${x.getUTCFullYear()}-${dos(x.getUTCMonth() + 1)}-${dos(x.getUTCDate())}`;
}

export function sumarDias(f: Fecha, n: number): Fecha {
  return deUTC(aUTC(f) + n * 86_400_000);
}

export function diasEntre(desde: Fecha, hasta: Fecha): number {
  return Math.round((aUTC(hasta) - aUTC(desde)) / 86_400_000);
}

export function diasDelMes(mes: Mes): number {
  const [a, m] = mes.split("-").map(Number);
  return new Date(Date.UTC(a, m, 0)).getUTCDate();
}

/** Día de la semana, 0 = domingo. */
export function diaDeSemana(f: Fecha): number {
  return new Date(aUTC(f)).getUTCDay();
}

export function nombreMes(mes: Mes, conAnio = false): string {
  const [a, m] = mes.split("-").map(Number);
  return MESES[m - 1] + (conAnio ? ` de ${a}` : "");
}

export function mesCorto(mes: Mes): string {
  return MESES_CORTOS[Number(mes.split("-")[1]) - 1];
}

/** "2026-12-08" → "08/12" */
export function diaMes(f: Fecha): string {
  const [, m, d] = f.split("-");
  return `${d}/${m}`;
}

/** Fecha del día `dia` en `mes`; si el mes es más corto, su último día. */
export function fechaEnMes(mes: Mes, dia: number): Fecha {
  return `${mes}-${dos(Math.min(dia, diasDelMes(mes)))}`;
}

/** Cantidad de meses de `desde` a `hasta` ("2026-12" → "2027-03" = 3). */
export function mesesEntre(desde: Mes, hasta: Mes): number {
  const [a1, m1] = desde.split("-").map(Number);
  const [a2, m2] = hasta.split("-").map(Number);
  return (a2 - a1) * 12 + (m2 - m1);
}

/** Mañana, tarde o noche según la hora local. */
export type Franja = "mañana" | "tarde" | "noche";
export function franjaDe(hora: number): Franja {
  return hora >= 6 && hora < 12 ? "mañana" : hora >= 12 && hora < 19 ? "tarde" : "noche";
}
