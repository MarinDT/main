import { test } from "node:test";
import assert from "node:assert/strict";
import { consejoDelDia, consejosConTusNumeros, GENERALES, type Contexto } from "./consejos.ts";

const ctx: Contexto = {
  dia: 8,
  diasDelMes: 31,
  cobrado: 1000000_00,
  libre: 240000_00,
  tarjetas: 400000_00,
  suscripciones: 38000_00,
  tarjetasProximoMes: 300000_00,
  libreDeCuotasEn: "2027-06",
  tieneFondoDeEmergencia: false,
  cantidadObjetivos: 0,
};

test("con tus números: tarjetas altas, libre por día, baja el mes que viene, fecha de libertad", () => {
  const ids = consejosConTusNumeros(ctx).map((c) => c.id);
  assert.deepEqual(ids, ["tarjetas-altas", "por-dia", "baja-proximo", "libre-de-cuotas", "sin-fondo", "objetivo-con-fecha"]);
});

test("libre por día usa los días que quedan, hoy incluido", () => {
  const c = consejosConTusNumeros(ctx).find((k) => k.id === "por-dia");
  // 240.000 / 24 días = 10.000
  assert.match(c!.texto, /24 días/);
  assert.match(c!.texto, /\$ 10\.000 por día/);
});

test("mes en negativo avisa primero", () => {
  const c = consejosConTusNumeros({ ...ctx, libre: -50000_00 });
  assert.equal(c[0].id, "libre-negativo");
  assert.match(c[0].texto, /\$ 50\.000/);
});

test("sin ingresos cargados no inventa porcentajes", () => {
  const ids = consejosConTusNumeros({ ...ctx, cobrado: 0, libre: -400000_00 }).map((c) => c.id);
  assert.ok(!ids.includes("tarjetas-altas"));
  assert.ok(!ids.includes("libre-negativo"));
});

test("el consejo del día rota y respeta los descartados", () => {
  const vistos = new Set([0, 1, 2, 3, 4, 5].map((s) => consejoDelDia(ctx, s)?.id));
  assert.ok(vistos.size > 2);
  const todos = [...consejosConTusNumeros(ctx), ...GENERALES].map((c) => c.id);
  assert.equal(consejoDelDia(ctx, 3, todos), null);
});
