import { test } from "node:test";
import assert from "node:assert/strict";
import { corto, formatear, leerMonto, mientrasEscribe } from "./plata.ts";

test("formatear pesos sin decimales si son redondos", () => {
  assert.equal(formatear(18432000), "$ 184.320");
  assert.equal(formatear(18432050), "$ 184.320,50");
  assert.equal(formatear(0), "$ 0");
});

test("formatear dólares siempre con dos decimales", () => {
  assert.equal(formatear(124050, "USD"), "US$ 1.240,50");
  assert.equal(formatear(1199, "USD"), "US$ 11,99");
});

test("formatear negativos y con signo", () => {
  assert.equal(formatear(-500000), "− $ 5.000");
  assert.equal(formatear(500000, "ARS", { signo: true }), "+ $ 5.000");
});

test("corto para los gráficos", () => {
  assert.equal(corto(21140000), "211k");
  assert.equal(corto(125000000), "1,3M");
  assert.equal(corto(100000000), "1M");
  assert.equal(corto(50000), "500");
});

test("leerMonto entiende la forma argentina", () => {
  assert.equal(leerMonto("72.000"), 7200000);
  assert.equal(leerMonto("72000"), 7200000);
  assert.equal(leerMonto("1.240,5"), 124050);
  assert.equal(leerMonto("1.240,50"), 124050);
  assert.equal(leerMonto("$ 480.000"), 48000000);
  assert.equal(leerMonto("1.000.000"), 100000000);
});

test("leerMonto acepta punto decimal si es el único separador", () => {
  assert.equal(leerMonto("15.99"), 1599);
  assert.equal(leerMonto("15.5"), 1550);
  assert.equal(leerMonto("15.999"), 1599900);
});

test("leerMonto rechaza lo que no es un monto", () => {
  assert.equal(leerMonto(""), null);
  assert.equal(leerMonto("0"), null);
  assert.equal(leerMonto("abc"), null);
  assert.equal(leerMonto("1,2,3"), null);
  assert.equal(leerMonto("-5"), null);
});

test("mientrasEscribe agrega los puntos de miles", () => {
  assert.equal(mientrasEscribe("72000"), "72.000");
  assert.equal(mientrasEscribe("1240,5"), "1.240,5");
  assert.equal(mientrasEscribe(""), "");
  assert.equal(mientrasEscribe("72.000"), "72.000");
});
