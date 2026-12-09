// Datos de ejemplo para el modo demo (solo en desarrollo). Son los mismos de
// las maquetas, corridos a las fechas de hoy para que siempre tengan sentido.

import { sumarMeses } from "./cuotas.ts";
import { fechaEnMes } from "./fechas.ts";
import type { Datos, Preferencias } from "./modelo.ts";

export function datosDemo(hoy: string): { datos: Datos; preferencias: Preferencias } {
  const mes = hoy.slice(0, 7);
  const f = (meses: number, dia: number) => fechaEnMes(sumarMeses(mes, meses), dia);
  return {
    datos: {
      cuentas: [
        { id: "visa", nombre: "Visa Galicia", tipo: "tarjeta", moneda: "ARS", ultimos4: "4821", diaCierre: 27, diaVencimiento: 10, cierresCorridos: {}, archivada: false },
        { id: "master", nombre: "Mastercard BBVA", tipo: "tarjeta", moneda: "ARS", ultimos4: "1190", diaCierre: 14, diaVencimiento: 24, cierresCorridos: {}, archivada: false },
        { id: "mp", nombre: "Mercado Pago", tipo: "cuenta", moneda: "ARS", ultimos4: null, diaCierre: null, diaVencimiento: null, cierresCorridos: {}, archivada: false },
        { id: "arq", nombre: "ARQ", tipo: "cuenta", moneda: "USD", ultimos4: null, diaCierre: null, diaVencimiento: null, cierresCorridos: {}, archivada: false },
      ],
      gastos: [
        { id: "zapas", cuentaId: "visa", fecha: f(-6, 20), monto: 12000000, moneda: "ARS", cuotas: 6, descripcion: "las zapatillas", categoria: "gusto", creado: "" },
        { id: "heladera", cuentaId: "visa", fecha: f(-3, 5), monto: 72000000, moneda: "ARS", cuotas: 9, descripcion: "la heladera", categoria: "necesidad", creado: "" },
        { id: "tele", cuentaId: "master", fecha: f(-1, 2), monto: 29040000, moneda: "ARS", cuotas: 3, descripcion: "la tele", categoria: "gusto", creado: "" },
        { id: "super", cuentaId: "mp", fecha: f(0, 3), monto: 6528000, moneda: "ARS", cuotas: 1, descripcion: "Súper", categoria: "necesidad", creado: "" },
        { id: "nafta", cuentaId: "visa", fecha: f(-1, 18), monto: 4500000, moneda: "ARS", cuotas: 1, descripcion: "Nafta", categoria: null, creado: "" },
        { id: "plazo", cuentaId: "mp", fecha: f(0, 1), monto: 10000000, moneda: "ARS", cuotas: 1, descripcion: "Plazo fijo", categoria: "ahorro", creado: "" },
      ],
      ingresos: [
        { id: "sueldo", cuentaId: "mp", fecha: f(0, 5), monto: 98000000, moneda: "ARS", concepto: "Sueldo", seRepite: true },
        { id: "logo", cuentaId: "mp", fecha: f(0, 3), monto: 27000000, moneda: "ARS", concepto: "Diseño de logo", seRepite: false },
        { id: "web", cuentaId: "arq", fecha: f(0, 2), monto: 30000, moneda: "USD", concepto: "Proyecto web", seRepite: false },
        { id: "sueldo-ant", cuentaId: "mp", fecha: f(-1, 5), monto: 95000000, moneda: "ARS", concepto: "Sueldo", seRepite: true },
      ],
      suscripciones: [
        { id: "spotify", cuentaId: "arq", nombre: "Spotify", monto: 1199, moneda: "USD", diaCobro: 12, activa: true, categoria: "gusto" },
        { id: "gym", cuentaId: "mp", nombre: "Gimnasio", monto: 3800000, moneda: "ARS", diaCobro: 1, activa: true, categoria: "necesidad" },
      ],
      objetivos: [
        { id: "fondo", nombre: "Fondo de emergencia", moneda: "ARS", meta: 150000000, fechaMeta: f(6, 30), archivado: false, creado: "" },
        { id: "viaje", nombre: "Viaje a Brasil", moneda: "USD", meta: 120000, fechaMeta: f(3, 28), archivado: false, creado: "" },
        { id: "notebook", nombre: "Notebook nueva", moneda: "ARS", meta: 180000000, fechaMeta: null, archivado: false, creado: "" },
      ],
      aportes: [
        { id: "a1", objetivoId: "fondo", fecha: f(-9, 10), monto: 60000000 },
        { id: "a2", objetivoId: "fondo", fecha: f(-4, 10), monto: 36000000 },
        { id: "a3", objetivoId: "viaje", fecha: f(-3, 1), monto: 42000 },
        { id: "a4", objetivoId: "notebook", fecha: f(-1, 1), monto: 31000000 },
      ],
      // Los resúmenes del mes pasado, pagados (el de Visa con intereses).
      pagos: [
        { id: "pv", cuentaId: "visa", periodo: sumarMeses(mes, -2), fecha: f(-1, 9), monto: { ARS: 15200000, USD: 0 } },
        { id: "pm", cuentaId: "master", periodo: sumarMeses(mes, -1), fecha: f(-1, 23), monto: null },
      ],
    },
    preferencias: {
      calendarioToken: "0".repeat(64),
      calVencimientos: true,
      calCierres: false,
      calSuscripciones: true,
      calUltimas: true,
      calObjetivos: true,
      calMontos: true,
      calAvisoDias: 1,
    },
  };
}
