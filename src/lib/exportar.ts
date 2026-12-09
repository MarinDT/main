// Exportar los movimientos a CSV y buscar por texto. Cálculo puro, con pruebas.

import type { Cuenta, Datos, Fecha, PagoResumen, PorMoneda } from "./modelo.ts";

/** Texto sin tildes y en minúscula, para buscar "cafe" y encontrar "Café". */
export function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/** ¿El texto contiene todas las palabras de la búsqueda? */
export function coincide(texto: string, busqueda: string): boolean {
  const t = normalizar(texto);
  return normalizar(busqueda)
    .split(/\s+/)
    .filter(Boolean)
    .every((p) => t.includes(p));
}

/** Un valor de CSV: con comillas si hace falta. */
function celda(v: string | number): string {
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Centavos a número con punto decimal (lo que leen pandas, R y las planillas). */
const decimal = (centavos: number) => (centavos / 100).toFixed(2);

export interface FilaCsv {
  fecha: Fecha;
  tipo: "gasto" | "ingreso" | "pago de tarjeta";
  descripcion: string;
  categoria: string;
  cuenta: string;
  medio: "cuenta" | "tarjeta";
  moneda: "ARS" | "USD";
  /** Con signo: negativo lo que sale, positivo lo que entra. Las compras con tarjeta van en negativo pero `cuenta_en_disponible` = no. */
  monto: number;
  cuotas: number;
  cuentaEnDisponible: boolean;
}

/**
 * Todas las filas, de la más vieja a la más nueva. Las compras con tarjeta
 * figuran (son el registro de en qué se gastó) pero marcadas: lo que baja el
 * disponible es el pago de la tarjeta, que es otra fila.
 */
export function filasCsv(datos: Datos, montoDelPago: (p: PagoResumen) => PorMoneda): FilaCsv[] {
  const cuentas = new Map<string, Cuenta>(datos.cuentas.map((c) => [c.id, c]));
  const nombre = (id: string) => cuentas.get(id)?.nombre ?? "";
  const filas: FilaCsv[] = [];
  for (const g of datos.gastos) {
    const tarjeta = cuentas.get(g.cuentaId)?.tipo === "tarjeta";
    filas.push({
      fecha: g.fecha,
      tipo: "gasto",
      descripcion: g.descripcion ?? "",
      categoria: g.categoria ?? "",
      cuenta: nombre(g.cuentaId),
      medio: tarjeta ? "tarjeta" : "cuenta",
      moneda: g.moneda,
      monto: -g.monto,
      cuotas: g.cuotas,
      cuentaEnDisponible: !tarjeta,
    });
  }
  for (const i of datos.ingresos) {
    filas.push({
      fecha: i.fecha,
      tipo: "ingreso",
      descripcion: i.concepto,
      categoria: "",
      cuenta: nombre(i.cuentaId),
      medio: "cuenta",
      moneda: i.moneda,
      monto: i.monto,
      cuotas: 1,
      cuentaEnDisponible: true,
    });
  }
  for (const p of datos.pagos) {
    const m = montoDelPago(p);
    for (const moneda of ["ARS", "USD"] as const) {
      if (m[moneda] === 0 && !(moneda === "ARS" && m.USD === 0)) continue;
      filas.push({
        fecha: p.fecha,
        tipo: "pago de tarjeta",
        descripcion: `Resumen ${p.periodo}`,
        categoria: "",
        cuenta: nombre(p.cuentaId),
        medio: "tarjeta",
        moneda,
        monto: -m[moneda],
        cuotas: 1,
        cuentaEnDisponible: true,
      });
    }
  }
  const orden = { ingreso: 0, gasto: 1, "pago de tarjeta": 2 };
  return filas.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : orden[a.tipo] - orden[b.tipo]));
}

const COLUMNAS = ["fecha", "tipo", "descripcion", "categoria", "cuenta", "medio", "moneda", "monto", "cuotas", "cuenta_en_disponible"];

/** El CSV completo: separado por comas, punto decimal, una fila por movimiento. */
export function aCsv(filas: FilaCsv[]): string {
  const lineas = [COLUMNAS.join(",")];
  for (const f of filas) {
    lineas.push(
      [f.fecha, f.tipo, f.descripcion, f.categoria, f.cuenta, f.medio, f.moneda, decimal(f.monto), f.cuotas, f.cuentaEnDisponible ? "si" : "no"]
        .map(celda)
        .join(","),
    );
  }
  return lineas.join("\r\n") + "\r\n";
}
