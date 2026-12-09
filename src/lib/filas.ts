// Traducción de las filas de Supabase (snake_case, montos bigint) a los
// tipos de la app. La usan el navegador y la ruta del calendario.

import { esCategoria, type Aporte, type Cuenta, type Gasto, type Ingreso, type Objetivo, type PagoResumen, type Preferencias, type Suscripcion } from "./modelo";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Fila = Record<string, any>;

const num = (v: unknown) => Number(v);

/** "YYYY-MM-DD" del día (hora local) de una marca de tiempo. */
function diaDe(marca: unknown): string {
  const d = typeof marca === "string" ? new Date(marca) : new Date();
  const dos = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

export const deFila = {
  cuenta: (f: Fila): Cuenta => ({
    id: f.id,
    nombre: f.nombre,
    tipo: f.tipo,
    moneda: f.moneda,
    ultimos4: f.ultimos4 ?? null,
    diaCierre: f.dia_cierre ?? null,
    diaVencimiento: f.dia_vencimiento ?? null,
    cierresCorridos: f.cierres_corridos ?? {},
    archivada: f.archivada ?? false,
  }),
  gasto: (f: Fila): Gasto => ({
    id: f.id,
    cuentaId: f.cuenta_id,
    fecha: f.fecha,
    monto: num(f.monto_centavos),
    moneda: f.moneda,
    cuotas: f.cuotas,
    descripcion: f.descripcion ?? null,
    categoria: esCategoria(f.categoria) ? f.categoria : null,
    creado: f.creado ?? "",
  }),
  ingreso: (f: Fila): Ingreso => ({
    id: f.id,
    cuentaId: f.cuenta_id,
    fecha: f.fecha,
    monto: num(f.monto_centavos),
    moneda: f.moneda,
    concepto: f.concepto,
    seRepite: f.se_repite,
  }),
  suscripcion: (f: Fila): Suscripcion => ({
    id: f.id,
    cuentaId: f.cuenta_id,
    nombre: f.nombre,
    monto: num(f.monto_centavos),
    moneda: f.moneda,
    diaCobro: f.dia_cobro,
    activa: f.activa,
    // Antes de la migración 0003 la columna no existe: se toma como necesidad.
    categoria: esCategoria(f.categoria) ? f.categoria : "necesidad",
  }),
  objetivo: (f: Fila): Objetivo => ({
    id: f.id,
    nombre: f.nombre,
    moneda: f.moneda,
    meta: num(f.meta_centavos),
    fechaMeta: f.fecha_meta ?? null,
    archivado: f.archivado ?? false,
    creado: f.creado ?? "",
  }),
  aporte: (f: Fila): Aporte => ({ id: f.id, objetivoId: f.objetivo_id, fecha: f.fecha, monto: num(f.monto_centavos) }),
  pago: (f: Fila): PagoResumen => ({
    id: f.id,
    cuentaId: f.cuenta_id,
    periodo: f.periodo,
    // Antes de la migración 0004 no hay fecha: se toma el día en que se marcó.
    fecha: f.fecha ?? diaDe(f.pagado),
    monto: f.monto_ars == null && f.monto_usd == null ? null : { ARS: num(f.monto_ars ?? 0), USD: num(f.monto_usd ?? 0) },
  }),
  preferencias: (f: Fila): Preferencias => ({
    calendarioToken: f.calendario_token ?? "",
    calVencimientos: f.cal_vencimientos,
    calCierres: f.cal_cierres,
    calSuscripciones: f.cal_suscripciones,
    calUltimas: f.cal_ultimas,
    calObjetivos: f.cal_objetivos,
    calMontos: f.cal_montos,
    calAvisoDias: f.cal_aviso_dias,
  }),
};
