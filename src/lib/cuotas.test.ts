import { test } from "node:test";
import assert from "node:assert/strict";
import {
  type Compra,
  type Tarjeta,
  cuotasPorMes,
  libreParaGastar,
  mesDeLiberacion,
  planDeCuotas,
  resumenDeCompra,
  resumenDelPeriodo,
  sumarMeses,
} from "./cuotas.ts";

// Las dos tarjetas de las maquetas.
const visa: Tarjeta = { id: "visa", nombre: "Visa Galicia", diaCierre: 27, diaVencimiento: 10 };
const master: Tarjeta = { id: "master", nombre: "Mastercard BBVA", diaCierre: 14, diaVencimiento: 24 };

const pesos = (n: number) => n * 100; // a centavos

function compra(parcial: Partial<Compra>): Compra {
  return { id: "c1", tarjetaId: "visa", fecha: "2026-12-08", montoTotal: pesos(480000), cuotas: 6, moneda: "ARS", ...parcial };
}

// ---------- en qué resumen cae una compra ----------

test("compra antes del cierre: entra en el resumen de ese mes", () => {
  assert.deepEqual(resumenDeCompra(visa, "2026-12-08"), {
    periodo: "2026-12",
    cierre: "2026-12-27",
    vencimiento: "2027-01-10",
  });
});

test("compra el mismo día del cierre: todavía entra en ese resumen", () => {
  assert.equal(resumenDeCompra(visa, "2026-12-27").periodo, "2026-12");
});

test("compra después del cierre: pasa al resumen siguiente", () => {
  assert.deepEqual(resumenDeCompra(visa, "2026-12-28"), {
    periodo: "2027-01",
    cierre: "2027-01-27",
    vencimiento: "2027-02-10",
  });
});

test("si el vencimiento es posterior al cierre, vence el mismo mes", () => {
  assert.deepEqual(resumenDeCompra(master, "2026-12-08"), {
    periodo: "2026-12",
    cierre: "2026-12-14",
    vencimiento: "2026-12-24",
  });
});

test("cierre el 31 en un mes corto: se usa el último día del mes", () => {
  const t: Tarjeta = { id: "x", nombre: "X", diaCierre: 31, diaVencimiento: 12 };
  assert.equal(resumenDelPeriodo(t, "2027-02").cierre, "2027-02-28");
  assert.equal(resumenDelPeriodo(t, "2028-02").cierre, "2028-02-29"); // año bisiesto
  assert.equal(resumenDelPeriodo(t, "2027-04").cierre, "2027-04-30");
});

test("vencimiento el 31 cae en el último día del mes siguiente", () => {
  const t: Tarjeta = { id: "x", nombre: "X", diaCierre: 20, diaVencimiento: 31 };
  assert.equal(resumenDelPeriodo(t, "2027-02").vencimiento, "2027-02-28");
  const u: Tarjeta = { id: "y", nombre: "Y", diaCierre: 31, diaVencimiento: 31 };
  assert.equal(resumenDelPeriodo(u, "2027-01").vencimiento, "2027-02-28");
});

test("compra el 31 de enero con cierre 31: entra en enero", () => {
  const t: Tarjeta = { id: "x", nombre: "X", diaCierre: 31, diaVencimiento: 12 };
  assert.equal(resumenDeCompra(t, "2027-01-31").periodo, "2027-01");
  assert.equal(resumenDeCompra(t, "2027-02-28").periodo, "2027-02");
});

test("cierre corrido más tarde: una compra que antes pasaba al mes siguiente ahora entra", () => {
  const t: Tarjeta = { ...visa, cierresCorridos: { "2026-12": 29 } };
  assert.equal(resumenDeCompra(visa, "2026-12-28").periodo, "2027-01");
  assert.deepEqual(resumenDeCompra(t, "2026-12-28"), {
    periodo: "2026-12",
    cierre: "2026-12-29",
    vencimiento: "2027-01-10",
  });
});

test("cierre corrido más temprano: la compra pasa al mes siguiente", () => {
  const t: Tarjeta = { ...visa, cierresCorridos: { "2026-12": 22 } };
  assert.equal(resumenDeCompra(t, "2026-12-24").periodo, "2027-01");
});

test("el cierre corrido solo afecta a su mes", () => {
  const t: Tarjeta = { ...visa, cierresCorridos: { "2026-12": 22 } };
  assert.equal(resumenDelPeriodo(t, "2027-01").cierre, "2027-01-27");
});

// ---------- plan de cuotas ----------

test("6 cuotas de $ 80.000 desde enero hasta junio (Visa, compra del 8/12)", () => {
  const plan = planDeCuotas(compra({}), visa);
  assert.equal(plan.length, 6);
  assert.ok(plan.every((c) => c.monto === pesos(80000)));
  assert.deepEqual(
    plan.map((c) => c.resumen.vencimiento),
    ["2027-01-10", "2027-02-10", "2027-03-10", "2027-04-10", "2027-05-10", "2027-06-10"],
  );
  assert.deepEqual(plan.map((c) => `${c.numero}/${c.de}`), ["1/6", "2/6", "3/6", "4/6", "5/6", "6/6"]);
});

test("la misma compra con Mastercard arranca un mes antes", () => {
  const plan = planDeCuotas(compra({ tarjetaId: "master" }), master);
  assert.equal(plan[0].resumen.vencimiento, "2026-12-24");
  assert.equal(plan[5].resumen.vencimiento, "2027-05-24");
});

test("si no se divide justo, los centavos de más van a la primera cuota", () => {
  const plan = planDeCuotas(compra({ montoTotal: pesos(100000), cuotas: 3 }), visa);
  assert.deepEqual(plan.map((c) => c.monto), [3333334, 3333333, 3333333]);
  assert.equal(plan.reduce((a, c) => a + c.monto, 0), pesos(100000));
});

test("las cuotas siempre suman exactamente el total", () => {
  for (const cuotas of [1, 2, 3, 6, 7, 9, 12, 18, 24]) {
    const total = 9876543;
    const plan = planDeCuotas(compra({ montoTotal: total, cuotas }), visa);
    assert.equal(plan.reduce((a, c) => a + c.monto, 0), total, `${cuotas} cuotas`);
  }
});

test("1 cuota es un solo pago en el primer resumen", () => {
  const plan = planDeCuotas(compra({ cuotas: 1 }), visa);
  assert.equal(plan.length, 1);
  assert.equal(plan[0].monto, pesos(480000));
  assert.equal(plan[0].resumen.vencimiento, "2027-01-10");
});

test("18 cuotas cruzan de año sin errores", () => {
  const plan = planDeCuotas(compra({ cuotas: 18 }), visa);
  assert.equal(plan[17].resumen.vencimiento, "2028-06-10");
});

test("mes de liberación: el de la última cuota", () => {
  assert.equal(mesDeLiberacion(compra({}), visa), "2027-06");
  assert.equal(mesDeLiberacion(compra({ tarjetaId: "master" }), master), "2027-05");
});

// ---------- totales por mes ----------

test("cuotas por mes suma varias compras y tarjetas, separando pesos y dólares", () => {
  const compras: Compra[] = [
    compra({ id: "heladera" }), // Visa: ene–jun, 80.000
    compra({ id: "zapas", tarjetaId: "master", montoTotal: pesos(90000), cuotas: 3 }), // Master: dic–feb, 30.000
    compra({ id: "curso", montoTotal: 12000, cuotas: 2, moneda: "USD" }), // Visa: ene–feb, US$ 60
  ];
  const meses = cuotasPorMes(compras, [visa, master]);
  assert.deepEqual([...meses.keys()], ["2026-12", "2027-01", "2027-02", "2027-03", "2027-04", "2027-05", "2027-06"]);
  assert.deepEqual(meses.get("2026-12"), { ARS: pesos(30000), USD: 0 });
  assert.deepEqual(meses.get("2027-01"), { ARS: pesos(110000), USD: 6000 });
  assert.deepEqual(meses.get("2027-03"), { ARS: pesos(80000), USD: 0 });
});

test("cuotas por mes avisa si una compra apunta a una tarjeta que no existe", () => {
  assert.throws(() => cuotasPorMes([compra({ tarjetaId: "naranja" })], [visa]), /No existe la tarjeta/);
});

// ---------- validaciones ----------

test("rechaza cuotas inválidas", () => {
  for (const cuotas of [0, -1, 1.5, 73]) {
    assert.throws(() => planDeCuotas(compra({ cuotas }), visa), /cuotas/);
  }
});

test("rechaza montos inválidos", () => {
  for (const montoTotal of [0, -100, 10.5]) {
    assert.throws(() => planDeCuotas(compra({ montoTotal }), visa), /monto/);
  }
});

test("rechaza días de cierre o vencimiento fuera de 1 a 31", () => {
  assert.throws(() => resumenDelPeriodo({ ...visa, diaCierre: 0 }, "2026-12"), /cierre/);
  assert.throws(() => resumenDelPeriodo({ ...visa, diaVencimiento: 32 }, "2026-12"), /vencimiento/);
  assert.throws(() => resumenDelPeriodo({ ...visa, cierresCorridos: { "2026-12": 40 } }, "2026-12"), /corrido/);
});

test("rechaza fechas que no existen", () => {
  assert.throws(() => resumenDeCompra(visa, "2027-02-30"), /Fecha inválida/);
  assert.throws(() => resumenDeCompra(visa, "8/12/2026"), /Fecha inválida/);
});

test("sumar meses cruza años para adelante y para atrás", () => {
  assert.equal(sumarMeses("2026-12", 1), "2027-01");
  assert.equal(sumarMeses("2026-12", 13), "2028-01");
  assert.equal(sumarMeses("2027-01", -1), "2026-12");
});

// ---------- libre para gastar ----------

test("libre para gastar con los números de la maqueta de ingresos", () => {
  const libre = libreParaGastar({
    cobrado: pesos(1250000),
    suscripciones: pesos(38000),
    cuotasQueVencen: pesos(212400),
    gastado: pesos(815280),
  });
  assert.equal(libre, pesos(184320));
});
