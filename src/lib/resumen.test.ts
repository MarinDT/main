import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ahorrado,
  aPagar,
  cambioPorcentual,
  comprasEnCuotas,
  detalleDelMes,
  estadoObjetivo,
  lineaDeLibertad,
  numerosDelMes,
  porcentajePagado,
  primerVencimiento,
  salioHasta,
  proximoPago,
  proximos,
  pagosDelMes,
  todasLasCuotas,
  ultimoMesConCuotas,
} from "./resumen.ts";
import type { Cuenta, Datos, Gasto, PagoResumen } from "./modelo.ts";

const visa: Cuenta = { id: "visa", nombre: "Visa", tipo: "tarjeta", moneda: "ARS", ultimos4: "4821", diaCierre: 27, diaVencimiento: 10, cierresCorridos: {}, archivada: false };
const mp: Cuenta = { id: "mp", nombre: "Mercado Pago", tipo: "cuenta", moneda: "ARS", ultimos4: null, diaCierre: null, diaVencimiento: null, cierresCorridos: {}, archivada: false };
const arq: Cuenta = { id: "arq", nombre: "ARQ", tipo: "cuenta", moneda: "USD", ultimos4: null, diaCierre: null, diaVencimiento: null, cierresCorridos: {}, archivada: false };

function gasto(p: Partial<Gasto> & Pick<Gasto, "id" | "cuentaId" | "fecha" | "monto">): Gasto {
  return { moneda: "ARS", cuotas: 1, descripcion: null, categoria: null, creado: "", ...p };
}

const base: Datos = {
  cuentas: [visa, mp, arq],
  gastos: [
    // Zapatillas: 6 cuotas, compradas en julio → resúmenes de julio a diciembre, vencen ago–dic... (cierre 27)
    gasto({ id: "zapas", cuentaId: "visa", fecha: "2026-06-20", monto: 60000_00, cuotas: 6, descripcion: "zapatillas" }),
    // Heladera: 6 cuotas desde diciembre.
    gasto({ id: "heladera", cuentaId: "visa", fecha: "2026-12-08", monto: 480000_00, cuotas: 6, descripcion: "heladera" }),
    // Súper con débito en Mercado Pago: cuenta el día del gasto.
    gasto({ id: "super", cuentaId: "mp", fecha: "2026-12-03", monto: 35000_00 }),
    // Algo en dólares, por separado.
    gasto({ id: "usd", cuentaId: "arq", fecha: "2026-12-04", monto: 2000, moneda: "USD" }),
  ],
  ingresos: [
    { id: "sueldo", cuentaId: "mp", fecha: "2026-12-05", monto: 980000_00, moneda: "ARS", concepto: "Sueldo", seRepite: true },
    { id: "nov", cuentaId: "mp", fecha: "2026-11-05", monto: 900000_00, moneda: "ARS", concepto: "Sueldo", seRepite: true },
    { id: "web", cuentaId: "arq", fecha: "2026-12-02", monto: 30000, moneda: "USD", concepto: "Proyecto", seRepite: false },
  ],
  suscripciones: [
    { id: "spotify", cuentaId: "arq", nombre: "Spotify", monto: 1199, moneda: "USD", diaCobro: 12, activa: true, categoria: "gusto" },
    { id: "gym", cuentaId: "mp", nombre: "Gimnasio", monto: 38000_00, moneda: "ARS", diaCobro: 1, activa: true, categoria: "necesidad" },
    { id: "vieja", cuentaId: "mp", nombre: "Netflix", monto: 9999_00, moneda: "ARS", diaCobro: 1, activa: false, categoria: "gusto" },
  ],
  objetivos: [],
  aportes: [],
  pagos: [],
};

// El resumen de Visa que cierra en noviembre y vence el 10/12, pagado el 9/12
// sin cargar monto (como los pagos de antes de la v0.7.0): vale la suma de cuotas.
const pagoNov: PagoResumen = { id: "p", cuentaId: "visa", periodo: "2026-11", fecha: "2026-12-09", monto: null };

test("las zapatillas: compra el 20/06 con cierre 27 → cuotas de julio a diciembre", () => {
  const cuotas = todasLasCuotas(base).filter((c) => c.gasto.id === "zapas");
  assert.equal(cuotas.length, 6);
  assert.equal(cuotas[0].resumen.vencimiento, "2026-07-10");
  assert.equal(cuotas[5].resumen.vencimiento, "2026-12-10");
});

test("libre de diciembre: cobrado − suscripciones − tarjetas pagadas − gastos, por moneda", () => {
  // Sin pagar la tarjeta, no descuenta nada: comprar con tarjeta es un registro.
  const sinPagar = numerosDelMes(base, "2026-12");
  assert.deepEqual(sinPagar.tarjetas, { ARS: 0, USD: 0 });
  assert.deepEqual(sinPagar.libre, { ARS: (980000 - 38000 - 35000) * 100, USD: 30000 - 1199 - 2000 });

  // Pagado el 9/12 el resumen que vence el 10/12: la última cuota de las
  // zapatillas (10.000). La heladera entra en el resumen que vence en enero.
  const n = numerosDelMes({ ...base, pagos: [pagoNov] }, "2026-12");
  assert.deepEqual(n.tarjetas, { ARS: 10000_00, USD: 0 });
  assert.deepEqual(n.cobrado, { ARS: 980000_00, USD: 30000 });
  assert.deepEqual(n.suscripciones, { ARS: 38000_00, USD: 1199 });
  assert.deepEqual(n.gastado, { ARS: 35000_00, USD: 2000 });
  assert.deepEqual(n.libre, { ARS: (980000 - 38000 - 10000 - 35000) * 100, USD: 30000 - 1199 - 2000 });
});

test("el pago descuenta el mes en que se paga, por el monto que se pagó", () => {
  // Pagado con intereses (12.000 en vez de 10.000) y recién el 2 de enero.
  const conIntereses = { ...pagoNov, fecha: "2027-01-02", monto: { ARS: 12000_00, USD: 0 } };
  const d = { ...base, pagos: [conIntereses] };
  assert.equal(numerosDelMes(d, "2026-12").tarjetas.ARS, 0);
  assert.equal(numerosDelMes(d, "2027-01").tarjetas.ARS, 12000_00);
});

test("lo comprado con tarjeta no se cuenta como gasto del mes", () => {
  const n = numerosDelMes(base, "2026-12");
  assert.equal(n.gastado.ARS, 35000_00);
});

test("línea de libertad: enero a junio llevan la heladera", () => {
  const linea = lineaDeLibertad(todasLasCuotas(base), "2026-12", 8);
  assert.deepEqual(linea.map((l) => l.total.ARS / 100), [10000, 80000, 80000, 80000, 80000, 80000, 80000, 0]);
  assert.equal(ultimoMesConCuotas(todasLasCuotas(base)), "2027-06");
});

test("próximos: vencimiento de Visa con la última cuota de las zapatillas", () => {
  const lista = proximos(base, "2026-12-08", 35);
  const venc = lista.find((p) => p.tipo === "vencimiento" && p.fecha === "2026-12-10");
  assert.ok(venc);
  assert.equal(venc.total?.ARS, 10000_00);
  assert.deepEqual(venc.terminan?.map((g) => g.id), ["zapas"]);
  assert.equal(venc.pagado, false);
  // Spotify el 12, cierre de Visa el 27, gimnasio el 1/1, vencimiento de enero el 10/1.
  assert.deepEqual(
    lista.map((p) => `${p.tipo}:${p.fecha}`),
    ["vencimiento:2026-12-10", "suscripcion:2026-12-12", "cierre:2026-12-27", "suscripcion:2027-01-01", "vencimiento:2027-01-10"],
  );
});

test("próximos: un resumen vencido sin pagar aparece; marcado pagado no", () => {
  const vencido = proximos(base, "2026-12-15", 10);
  assert.ok(vencido.some((p) => p.tipo === "vencimiento" && p.fecha === "2026-12-10" && p.vencido));
  const pagado = proximos({ ...base, pagos: [pagoNov] }, "2026-12-15", 10);
  assert.ok(!pagado.some((p) => p.tipo === "vencimiento" && p.fecha === "2026-12-10"));
});

test("porcentaje pagado de lo comprado en cuotas", () => {
  const cuotas = todasLasCuotas(base);
  // Antes del 10/12: pagadas 5 de las zapatillas (50.000) de un total de 540.000.
  assert.equal(porcentajePagado(base, cuotas, "2026-12-08"), Math.round((50000 / 540000) * 100));
  // Marcando pagado el resumen de noviembre (vence 10/12) suma la última.
  const conPago = { ...base, pagos: [pagoNov] };
  assert.equal(porcentajePagado(conPago, cuotas, "2026-12-08"), Math.round((60000 / 540000) * 100));
  assert.equal(porcentajePagado({ ...base, gastos: [] }, [], "2026-12-08"), null);
});

test("primer vencimiento de una compra de hoy", () => {
  assert.equal(primerVencimiento(visa, "2026-12-08")?.vencimiento, "2027-01-10");
  assert.equal(primerVencimiento(visa, "2026-12-28")?.vencimiento, "2027-02-10");
  assert.equal(primerVencimiento(mp, "2026-12-08"), null);
});

test("próximo pago de Visa: el que vence el 10/12; marcado pagado, pasa al de enero", () => {
  const cuotas = todasLasCuotas(base);
  const p = proximoPago(base, cuotas, visa, "2026-12-08");
  assert.equal(p?.resumen.vencimiento, "2026-12-10");
  assert.equal(p?.total.ARS, 10000_00);
  assert.equal(p?.vencido, false);
  const conPago = { ...base, pagos: [pagoNov] };
  const siguiente = proximoPago(conPago, cuotas, visa, "2026-12-08");
  assert.equal(siguiente?.resumen.vencimiento, "2027-01-10");
  assert.equal(siguiente?.total.ARS, 80000_00);
  // Vencido hace 5 días sin marcar: sigue siendo el próximo, avisado como vencido.
  assert.equal(proximoPago(base, cuotas, visa, "2026-12-15")?.vencido, true);
  assert.equal(proximoPago(base, cuotas, mp, "2026-12-08"), null);
});

test("compras en cuotas: qué cuota toca y cuánto queda", () => {
  const cuotas = todasLasCuotas(base);
  const lista = comprasEnCuotas(base, cuotas, "visa", "2026-12-08");
  // Las más nuevas primero: heladera (1 de 6) y zapatillas (6 de 6).
  assert.deepEqual(lista.map((c) => `${c.gasto.id}:${c.actual.numero}/${c.actual.de}`), ["heladera:1/6", "zapas:6/6"]);
  assert.equal(lista[0].queda, 480000_00);
  assert.equal(lista[0].termina, "2027-06");
  assert.equal(lista[1].queda, 10000_00);
  // Pagado el resumen de noviembre, las zapatillas ya no aparecen.
  const conPago = { ...base, pagos: [pagoNov] };
  assert.deepEqual(comprasEnCuotas(conPago, cuotas, "visa", "2026-12-08").map((c) => c.gasto.id), ["heladera"]);
  // En marzo la heladera va por la 3.
  assert.equal(comprasEnCuotas(base, cuotas, "visa", "2027-03-01")[0].actual.numero, 3);
});

test("pagos del mes: el resumen de Visa que vence en diciembre, con su cuota", () => {
  const cuotas = todasLasCuotas(base);
  // Solo Visa (las cuentas comunes no pagan resumen). Primero el de noviembre,
  // que venció el 10/11 y nadie marcó pagado; después el de diciembre.
  const lista = pagosDelMes(base, cuotas, "2026-12-08");
  assert.deepEqual(lista.map((p) => `${p.resumen.vencimiento}${p.vencido ? " vencido" : ""}`), ["2026-11-10 vencido", "2026-12-10"]);
  const visaDic = lista[1];
  assert.equal(visaDic.resumen.vencimiento, "2026-12-10");
  assert.equal(visaDic.total.ARS, 10000_00);
  assert.deepEqual(visaDic.cuotas.map((c) => `${c.gasto.id} ${c.numero}/${c.de}`), ["zapas 6/6"]);
  assert.deepEqual(visaDic.terminan.map((g) => g.id), ["zapas"]);
  assert.equal(visaDic.pagado, false);
});

test("pagos del mes: marcado pagado sigue siendo el mismo resumen (no salta al de enero)", () => {
  const cuotas = todasLasCuotas(base);
  const pagoOct: PagoResumen = { id: "o", cuentaId: "visa", periodo: "2026-10", fecha: "2026-11-09", monto: null };
  const conPago = { ...base, pagos: [pagoOct, pagoNov] };
  const [visaDic] = pagosDelMes(conPago, cuotas, "2026-12-08");
  assert.equal(visaDic.resumen.vencimiento, "2026-12-10");
  assert.equal(visaDic.pagado, true);
  assert.equal(visaDic.pago?.id, "p");
  // Pasado el vencimiento sigue ahí hasta fin de mes; en enero aparece el de enero.
  assert.equal(pagosDelMes(conPago, cuotas, "2026-12-28")[0].vencido, true);
  assert.deepEqual(
    pagosDelMes(conPago, cuotas, "2027-01-02").map((p) => p.resumen.vencimiento),
    ["2027-01-10"],
  );
  // Archivada: no aparece.
  assert.equal(pagosDelMes({ ...base, cuentas: [{ ...visa, archivada: true }] }, cuotas, "2026-12-08").length, 0);
});

test("pagos del mes: un resumen del mes pasado sin pagar sigue apareciendo hasta 31 días", () => {
  const cuotas = todasLasCuotas(base);
  // El 2/1 sin haber pagado el de diciembre: aparecen los dos, el vencido primero.
  const enero = pagosDelMes(base, cuotas, "2027-01-02");
  assert.deepEqual(enero.map((p) => `${p.resumen.vencimiento}${p.vencido ? " vencido" : ""}`), ["2026-12-10 vencido", "2027-01-10"]);
  assert.deepEqual(aPagar(enero), { ARS: 90000_00, USD: 0 });
  // Más de 31 días después ya no.
  assert.deepEqual(pagosDelMes(base, cuotas, "2027-01-12").map((p) => p.resumen.vencimiento), ["2027-01-10"]);
});

test("categorías del mes: cada peso que sale cae en una, y el ahorro resta del disponible", () => {
  const conCategorias: Datos = {
    ...base,
    gastos: base.gastos.map((g) => (g.id === "super" ? { ...g, categoria: "necesidad" } : g.id === "zapas" ? { ...g, categoria: "gusto" } : g)),
    pagos: [pagoNov],
    objetivos: [{ id: "fondo", nombre: "Fondo", moneda: "ARS", meta: 1000000_00, fechaMeta: null, archivado: false, creado: "" }],
    aportes: [
      { id: "a", objetivoId: "fondo", fecha: "2026-12-06", monto: 50000_00 },
      { id: "vieja", objetivoId: "fondo", fecha: "2026-11-06", monto: 99999_00 },
    ],
  };
  const n = numerosDelMes(conCategorias, "2026-12");
  // Necesidad: súper 35.000 + gimnasio 38.000. Gusto: última cuota de las zapatillas 10.000.
  assert.equal(n.porCategoria.necesidad.ARS, 73000_00);
  assert.equal(n.porCategoria.gusto.ARS, 10000_00);
  assert.equal(n.porCategoria.ahorro.ARS, 50000_00);
  assert.equal(n.porCategoria.sin.ARS, 0);
  assert.equal(n.porCategoria.gusto.USD, 1199); // Spotify
  assert.equal(n.aportado.ARS, 50000_00);
  assert.equal(n.libre.ARS, (980000 - 38000 - 10000 - 35000 - 50000) * 100);
  // Todo lo que salió suma lo mismo que cobrado − libre.
  const salio = n.porCategoria.necesidad.ARS + n.porCategoria.gusto.ARS + n.porCategoria.ahorro.ARS + n.porCategoria.sin.ARS;
  assert.equal(salio, n.cobrado.ARS - n.libre.ARS);
});

test("categorías: si se paga más que las cuotas, la diferencia se reparte en proporción", () => {
  // Resumen de enero: heladera (necesidad, 80.000) + un café de 20.000 (gusto). Se pagan 110.000.
  const d: Datos = {
    ...base,
    gastos: [
      gasto({ id: "heladera", cuentaId: "visa", fecha: "2026-12-08", monto: 480000_00, cuotas: 6, categoria: "necesidad" }),
      gasto({ id: "cafe", cuentaId: "visa", fecha: "2026-12-09", monto: 20000_00, categoria: "gusto" }),
    ],
    suscripciones: [],
    pagos: [{ id: "q", cuentaId: "visa", periodo: "2026-12", fecha: "2027-01-08", monto: { ARS: 110000_00, USD: 0 } }],
  };
  const n = numerosDelMes(d, "2027-01");
  assert.equal(n.tarjetas.ARS, 110000_00);
  assert.equal(n.porCategoria.necesidad.ARS, 88000_00);
  assert.equal(n.porCategoria.gusto.ARS, 22000_00);
});

test("ahorrado: aportes menos retiros, más gastos con categoría Ahorro, por moneda", () => {
  const d = {
    gastos: [gasto({ id: "plazo", cuentaId: "mp", fecha: "2026-12-01", monto: 20000_00, categoria: "ahorro" }), gasto({ id: "x", cuentaId: "mp", fecha: "2026-12-01", monto: 5000_00 })],
    objetivos: [
      { id: "viaje", nombre: "Viaje", moneda: "USD" as const, meta: 100000, fechaMeta: null, archivado: false, creado: "" },
      { id: "fondo", nombre: "Fondo de emergencia", moneda: "ARS" as const, meta: 1000000_00, fechaMeta: null, archivado: false, creado: "" },
    ],
    aportes: [
      { id: "a", objetivoId: "fondo", fecha: "2026-11-01", monto: 200000_00 },
      { id: "b", objetivoId: "fondo", fecha: "2026-12-01", monto: -50000_00 },
      { id: "c", objetivoId: "viaje", fecha: "2026-12-02", monto: 30000 },
    ],
  };
  assert.deepEqual(ahorrado(d), { ARS: 170000_00, USD: 30000 });
});

test("objetivo: ritmo y mes de llegada", () => {
  const d = {
    aportes: [
      { id: "a", objetivoId: "fondo", fecha: "2026-10-08", monto: 90000_00 },
      { id: "b", objetivoId: "fondo", fecha: "2026-11-08", monto: 90000_00 },
      { id: "c", objetivoId: "fondo", fecha: "2026-12-08", monto: 90000_00 },
      { id: "x", objetivoId: "otro", fecha: "2026-12-08", monto: 5_00 },
    ],
  };
  const e = estadoObjetivo(d, "fondo", 540000_00, "2026-12-08");
  assert.equal(e.juntado, 270000_00);
  assert.equal(e.falta, 270000_00);
  assert.equal(e.porcentaje, 50);
  assert.equal(e.ritmo, 90000_00);
  assert.equal(e.llegaEn, "2027-03");
});

test("objetivo sin aportes no tiene ritmo; cumplido llega ya", () => {
  assert.equal(estadoObjetivo({ aportes: [] }, "f", 100_00, "2026-12-08").llegaEn, null);
  const cumplido = estadoObjetivo({ aportes: [{ id: "a", objetivoId: "f", fecha: "2026-12-01", monto: 200_00 }] }, "f", 100_00, "2026-12-08");
  assert.equal(cumplido.porcentaje, 100);
  assert.equal(cumplido.falta, 0);
  assert.equal(cumplido.llegaEn, "2026-12");
});

test("lo que salió hasta un día: cuentas y pagos de tarjeta, no compras con tarjeta", () => {
  const d = { ...base, pagos: [pagoNov] };
  const cuotas = todasLasCuotas(d);
  // Hasta el 3: solo el súper. Hasta el 9: también el pago de la Visa (y el gasto en dólares del 4).
  assert.deepEqual(salioHasta(d, cuotas, "2026-12", 3), { ARS: 35000_00, USD: 0 });
  const hasta9 = salioHasta(d, cuotas, "2026-12", 9);
  assert.equal(hasta9.USD, 2000);
  assert.ok(hasta9.ARS > 35000_00);
  assert.equal(cambioPorcentual(100, 88), -12);
  assert.equal(cambioPorcentual(0, 50), null);
});
test("detalle de un mes de la línea: total, por tarjeta y lo que queda desde ahí", () => {
  const cuotas = todasLasCuotas(base);
  const dic = detalleDelMes(cuotas, "2026-12");
  // Diciembre: última cuota de las zapatillas (10.000).
  assert.deepEqual(dic.total, { ARS: 10000_00, USD: 0 });
  assert.equal(dic.tarjetas.length, 1);
  assert.equal(dic.tarjetas[0].cuenta.id, "visa");
  assert.equal(dic.ultimas, 1);
  // Desde diciembre: esa cuota más las 6 de la heladera.
  assert.deepEqual(dic.desdeAca, { ARS: 10000_00 + 480000_00, USD: 0 });
  const ene = detalleDelMes(cuotas, "2027-01");
  assert.deepEqual(ene.total, { ARS: 80000_00, USD: 0 });
  assert.equal(ene.tarjetas[0].cuotas[0].gasto.id, "heladera");
});
