// Los datos de main tal como los usa la app (montos en centavos, fechas en texto).
// La traducción desde las tablas de Supabase está en src/app/(app)/datos.tsx.

import type { Fecha, Mes, Moneda } from "./cuotas.ts";

export type { Fecha, Mes, Moneda };

export interface Cuenta {
  id: string;
  nombre: string;
  tipo: "tarjeta" | "cuenta";
  moneda: Moneda;
  ultimos4: string | null;
  diaCierre: number | null;
  diaVencimiento: number | null;
  cierresCorridos: Record<Mes, number>;
  archivada: boolean;
}

export interface Gasto {
  id: string;
  cuentaId: string;
  fecha: Fecha;
  monto: number;
  moneda: Moneda;
  cuotas: number;
  descripcion: string | null;
  categoria: string | null;
  creado: string;
}

export interface Ingreso {
  id: string;
  cuentaId: string;
  fecha: Fecha;
  monto: number;
  moneda: Moneda;
  concepto: string;
  seRepite: boolean;
}

export interface Suscripcion {
  id: string;
  cuentaId: string;
  nombre: string;
  monto: number;
  moneda: Moneda;
  diaCobro: number;
  activa: boolean;
}

export interface Objetivo {
  id: string;
  nombre: string;
  moneda: Moneda;
  meta: number;
  fechaMeta: Fecha | null;
  archivado: boolean;
  creado: string;
}

export interface Aporte {
  id: string;
  objetivoId: string;
  fecha: Fecha;
  monto: number;
}

export interface PagoResumen {
  id: string;
  cuentaId: string;
  periodo: Mes;
}

export interface Preferencias {
  calendarioToken: string;
  calVencimientos: boolean;
  calCierres: boolean;
  calSuscripciones: boolean;
  calUltimas: boolean;
  calObjetivos: boolean;
  calMontos: boolean;
  calAvisoDias: number;
}

export interface Datos {
  cuentas: Cuenta[];
  gastos: Gasto[];
  ingresos: Ingreso[];
  suscripciones: Suscripcion[];
  objetivos: Objetivo[];
  aportes: Aporte[];
  pagos: PagoResumen[];
}

export type PorMoneda = Record<Moneda, number>;
export const cero = (): PorMoneda => ({ ARS: 0, USD: 0 });
