import { test } from "node:test";
import assert from "node:assert/strict";
import { aCsv, coincide, filasCsv } from "./exportar.ts";
import type { Datos } from "./modelo.ts";

const datos: Datos = {
  cuentas: [
    { id: "mp", nombre: "Mercado Pago", tipo: "cuenta", moneda: "ARS", ultimos4: null, diaCierre: null, diaVencimiento: null, cierresCorridos: {}, archivada: false },
    { id: "visa", nombre: "Visa, Galicia", tipo: "tarjeta", moneda: "ARS", ultimos4: "4821", diaCierre: 28, diaVencimiento: 10, cierresCorridos: {}, archivada: false },
  ],
  gastos: [
    { id: "g1", cuentaId: "mp", fecha: "2026-12-03", monto: 6528000, moneda: "ARS", cuotas: 1, descripcion: "Súper", categoria: "necesidad", creado: "" },
    { id: "g2", cuentaId: "visa", fecha: "2026-12-01", monto: 90000000, moneda: "ARS", cuotas: 3, descripcion: 'La "tele"', categoria: "gusto", creado: "" },
  ],
  ingresos: [{ id: "i1", cuentaId: "mp", fecha: "2026-12-03", monto: 98000000, moneda: "ARS", concepto: "Sueldo", seRepite: true }],
  suscripciones: [],
  objetivos: [],
  aportes: [],
  pagos: [{ id: "p1", cuentaId: "visa", periodo: "2026-11", fecha: "2026-12-09", monto: null }],
};

test("buscar sin tildes ni mayúsculas, con varias palabras", () => {
  assert.equal(coincide("Café con Juan", "cafe"), true);
  assert.equal(coincide("Café con Juan", "juan CAFÉ"), true);
  assert.equal(coincide("Café con Juan", "té"), false);
  assert.equal(coincide("Súper", ""), true);
});

test("filas del CSV: ordenadas, con signo y marcando las compras con tarjeta", () => {
  const filas = filasCsv(datos, () => ({ ARS: 14500000, USD: 0 }));
  assert.deepEqual(
    filas.map((f) => [f.fecha, f.tipo, f.monto, f.cuentaEnDisponible]),
    [
      ["2026-12-01", "gasto", -90000000, false],
      ["2026-12-03", "ingreso", 98000000, true],
      ["2026-12-03", "gasto", -6528000, true],
      ["2026-12-09", "pago de tarjeta", -14500000, true],
    ],
  );
});

test("un pago sin monto figura igual, en cero", () => {
  const filas = filasCsv(datos, () => ({ ARS: 0, USD: 0 }));
  assert.equal(filas.filter((f) => f.tipo === "pago de tarjeta").length, 1);
});

test("CSV con comillas donde hace falta y punto decimal", () => {
  const csv = aCsv(filasCsv(datos, () => ({ ARS: 14500000, USD: 0 })));
  const lineas = csv.trimEnd().split("\r\n");
  assert.equal(lineas[0], "fecha,tipo,descripcion,categoria,cuenta,medio,moneda,monto,cuotas,cuenta_en_disponible");
  assert.equal(lineas[1], '2026-12-01,gasto,"La ""tele""",gusto,"Visa, Galicia",tarjeta,ARS,-900000.00,3,no');
  assert.equal(lineas[3], "2026-12-03,gasto,Súper,necesidad,Mercado Pago,cuenta,ARS,-65280.00,1,si");
});
