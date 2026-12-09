import { test } from "node:test";
import assert from "node:assert/strict";
import { mejorTarjetaParaHoy, simular } from "./simulador.ts";
import { todasLasCuotas } from "./resumen.ts";
import { armarIcs, eventosDelCalendario, type DatosCalendario } from "./ics.ts";
import type { Cuenta } from "./modelo.ts";

const visa: Cuenta = { id: "visa", nombre: "Visa", tipo: "tarjeta", moneda: "ARS", ultimos4: "4821", diaCierre: 27, diaVencimiento: 10, cierresCorridos: {}, archivada: false };
const master: Cuenta = { id: "master", nombre: "Master", tipo: "tarjeta", moneda: "ARS", ultimos4: "1190", diaCierre: 14, diaVencimiento: 24, cierresCorridos: {}, archivada: false };
const mp: Cuenta = { id: "mp", nombre: "MP", tipo: "cuenta", moneda: "ARS", ultimos4: null, diaCierre: null, diaVencimiento: null, cierresCorridos: {}, archivada: false };

const gastos = [{ id: "tele", cuentaId: "visa", fecha: "2026-11-30", monto: 300000_00, moneda: "ARS" as const, cuotas: 3, descripcion: "tele", categoria: null, creado: "" }];

test("simular 480.000 en 6 con Visa el 08/12: primera en enero, última en junio", () => {
  const cuotas = todasLasCuotas({ cuentas: [visa], gastos });
  const s = simular(cuotas, visa, "2026-12-08", 480000_00, 6)!;
  assert.equal(s.primerVencimiento, "2027-01-10");
  assert.equal(s.ultimoMes, "2027-06");
  assert.equal(s.porCuota, 80000_00);
  assert.equal(s.meses.length, 7);
  // Diciembre: la cuota 1 de la tele (compra 30/11 → resumen dic, vence 10/01). Nada en diciembre.
  assert.deepEqual(s.meses.map((m) => (m.antes + m.agregado) / 100), [0, 180000, 180000, 180000, 80000, 80000, 80000]);
  assert.deepEqual(s.pico, { mes: "2027-01", total: 180000_00 });
});

test("simular 18 cuotas alarga la línea hasta la última", () => {
  const s = simular([], visa, "2026-12-08", 180000_00, 18)!;
  assert.equal(s.ultimoMes, "2028-06");
  assert.equal(s.meses.at(-1)!.mes, "2028-06");
});

test("simular con una cuenta o monto cero no tiene sentido", () => {
  assert.equal(simular([], mp, "2026-12-08", 100_00, 3), null);
  assert.equal(simular([], visa, "2026-12-08", 0, 3), null);
});

test("mejor tarjeta para hoy: la que vence más tarde primero", () => {
  // El 08/12: Visa cierra 27/12 → vence 10/01. Master cierra 14/12 → vence 24/12.
  const r = mejorTarjetaParaHoy([master, visa, mp], "2026-12-08");
  assert.deepEqual(r.map((x) => [x.cuenta.id, x.vencimiento]), [["visa", "2027-01-10"], ["master", "2026-12-24"]]);
});

const cal: DatosCalendario = {
  prefs: { calVencimientos: true, calCierres: false, calSuscripciones: true, calUltimas: true, calObjetivos: true, calMontos: true, calAvisoDias: 1 },
  cuentas: [visa, mp],
  gastos,
  suscripciones: [{ id: "spotify", cuentaId: "mp", nombre: "Spotify", monto: 1199, moneda: "USD", diaCobro: 31, activa: true, categoria: "gusto" }],
  objetivos: [{ id: "fondo", nombre: "Fondo de emergencia", moneda: "ARS", meta: 1500000_00, fechaMeta: "2027-06-30", archivado: false, creado: "" }],
};

test("calendario: vencimientos con monto, última cuota, suscripción en meses cortos, meta", () => {
  const ev = eventosDelCalendario(cal, "2026-12-08");
  const titulos = ev.map((e) => `${e.fecha} ${e.titulo}`);
  assert.ok(titulos.includes("2027-01-10 Visa vence · $ 100.000"));
  assert.ok(titulos.includes("2027-03-10 Última cuota de tele"));
  assert.ok(titulos.includes("2027-02-28 Spotify se renueva · US$ 11,99"));
  assert.ok(titulos.includes("2027-06-30 Meta: Fondo de emergencia · $ 1.500.000"));
  assert.ok(!titulos.some((t) => t.includes("Cierra")));
});

test("calendario sin montos para compartir", () => {
  const ev = eventosDelCalendario({ ...cal, prefs: { ...cal.prefs, calMontos: false, calCierres: true } }, "2026-12-08");
  assert.ok(ev.some((e) => e.titulo === "Visa vence"));
  assert.ok(ev.some((e) => e.titulo === "Cierra Visa"));
  assert.ok(!ev.some((e) => e.titulo.includes("$")));
});

test("el .ics es válido: CRLF, eventos de día completo y aviso a las 9 del día antes", () => {
  const ics = armarIcs(cal, "2026-12-08", "https://main.test", {}, new Date("2026-12-08T12:00:00Z"));
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n"));
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  assert.ok(ics.includes("DTSTART;VALUE=DATE:20270110\r\nDTEND;VALUE=DATE:20270111"));
  assert.ok(ics.includes("TRIGGER:-PT15H"));
  assert.ok(ics.includes("DTSTAMP:20261208T120000Z"));
  for (const linea of ics.split("\r\n")) assert.ok(new TextEncoder().encode(linea).length <= 75, linea);
  const dos = armarIcs({ ...cal, prefs: { ...cal.prefs, calAvisoDias: 2 } }, "2026-12-08", "https://main.test");
  assert.ok(dos.includes("TRIGGER:-P1DT15H"));
  const mismo = armarIcs({ ...cal, prefs: { ...cal.prefs, calAvisoDias: 0 } }, "2026-12-08", "https://main.test");
  assert.ok(mismo.includes("TRIGGER:PT9H"));
});
