import { test } from "node:test";
import assert from "node:assert/strict";
import { brecha, conPropios, convertir, direccionDe, haceCuanto, leerCotizaciones, leerDecimal, leerHistoria, precio, valorAlVender, variacion } from "./dolar.ts";

const AR = [
  { moneda: "USD", casa: "blue", nombre: "Blue", compra: 1640, venta: 1660, fechaActualizacion: "2026-12-08T23:26:00.000Z" },
  { moneda: "USD", casa: "oficial", nombre: "Oficial", compra: 1595, venta: 1645, fechaActualizacion: "2026-12-04T18:55:00.000Z" },
  { moneda: "USD", casa: "bolsa", nombre: "Bolsa", compra: 1612.5, venta: 1662.9, fechaActualizacion: "2026-12-08T23:26:00.000Z" },
  { moneda: "USD", casa: "rara", nombre: "Rara", compra: null, venta: null },
  "basura",
];

test("Argentina: ordena oficial, blue, MEP y descarta lo que no sirve", () => {
  const l = leerCotizaciones("ar", AR);
  assert.deepEqual(l.map((c) => [c.id, c.nombre]), [["oficial", "Oficial"], ["blue", "Blue"], ["bolsa", "MEP"]]);
  assert.equal(leerCotizaciones("ar", { error: true }).length, 0);
});

test("otros países: una fila por moneda; Venezuela usa el promedio", () => {
  const uy = leerCotizaciones("uy", [{ moneda: "USD", nombre: "Dólar", compra: 40.2, venta: 42.6, fechaActualizacion: "x" }]);
  assert.deepEqual(uy.map((c) => [c.id, c.compra, c.venta]), [["USD", 40.2, 42.6]]);
  const ve = leerCotizaciones("ve", [
    { moneda: "USD", fuente: "oficial", nombre: "Dólar", compra: null, venta: null, promedio: 937.35 },
    { moneda: "USD", fuente: "paralelo", nombre: "Dólar", compra: null, venta: null, promedio: 1200 },
  ]);
  assert.deepEqual(ve.map((c) => [c.id, c.nombre, c.venta]), [["USD", "Dólar", 937.35], ["USD-paralelo", "Dólar paralelo", 1200]]);
  assert.equal(direccionDe("ar"), "https://dolarapi.com/v1/dolares");
  assert.equal(direccionDe("cl"), "https://cl.dolarapi.com/v1/cotizaciones");
});

test("los valores propios pisan a los de la API y se marcan", () => {
  const l = conPropios(leerCotizaciones("ar", AR), { blue: { compra: 1600, venta: 1700 }, ahorro: { compra: null, venta: 1800 } });
  const blue = l.find((c) => c.id === "blue");
  assert.deepEqual([blue?.compra, blue?.venta, blue?.propia], [1600, 1700, true]);
  assert.equal(l.find((c) => c.id === "oficial")?.propia, undefined);
  assert.equal(l.at(-1)?.id, "ahorro");
});

test("brecha, conversión y valor al vender", () => {
  assert.equal(brecha(1645, 1660), 0.9);
  assert.equal(brecha(null, 1660), null);
  const blue = { id: "blue", nombre: "Blue", compra: 1640, venta: 1660, actualizada: null };
  assert.equal(convertir(100, "usd", blue), 166000);
  assert.equal(convertir(166000, "local", blue), 100);
  assert.equal(valorAlVender(100, blue), 164000);
  assert.equal(convertir(1, "usd", { ...blue, compra: null, venta: null }), null);
});

test("leer precios escritos a mano", () => {
  assert.equal(leerDecimal("1.660"), 1660);
  assert.equal(leerDecimal("1660,50"), 1660.5);
  assert.equal(leerDecimal("1.660,5"), 1660.5);
  assert.equal(leerDecimal("19.93"), 19.93);
  assert.equal(leerDecimal("$ 1.234.567"), 1234567);
  assert.equal(leerDecimal("abc"), null);
  assert.equal(leerDecimal("0"), null);
  assert.equal(precio(1662.9), "1.662,9");
  assert.equal(precio(0.6518), "0,6518");
  assert.equal(precio(null), "—");
});

test("hace cuánto se actualizó", () => {
  const ahora = new Date("2026-12-09T03:00:00Z");
  assert.equal(haceCuanto("2026-12-09T02:55:00Z", ahora), "hace 5 min");
  assert.equal(haceCuanto("2026-12-08T23:00:00Z", ahora), "hace 4 h");
  assert.equal(haceCuanto("2026-12-04T18:55:00Z", ahora), "hace 4 días");
  assert.equal(haceCuanto(null, ahora), "");
});

test("historia: ordena, filtra y calcula la variación", () => {
  const h = leerHistoria(
    [
      { casa: "blue", compra: 1640, venta: 1660, fecha: "2026-12-08" },
      { casa: "blue", compra: 1500, venta: 1500, fecha: "2026-11-01" },
      { casa: "blue", venta: "x", fecha: "2026-11-02" },
      { casa: "blue", compra: 1600, venta: 1620, fecha: "2026-12-01" },
    ],
    2,
  );
  assert.deepEqual(h.map((p) => p.fecha), ["2026-12-01", "2026-12-08"]);
  assert.equal(variacion(h), 2.5);
});
