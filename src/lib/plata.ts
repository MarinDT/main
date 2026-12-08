// Formato y lectura de montos. Siempre enteros en centavos.
// Sin imports para poder probarlo con `node --test`.

import type { Moneda } from "./cuotas.ts";

const miles = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

export function simbolo(moneda: Moneda): string {
  return moneda === "USD" ? "US$" : "$";
}

/**
 * 12345678 → "$ 123.456,78". Los pesos van sin decimales si son ,00.
 * Los dólares siempre con dos decimales.
 */
export function formatear(centavos: number, moneda: Moneda = "ARS", opciones: { signo?: boolean } = {}): string {
  const negativo = centavos < 0;
  const abs = Math.abs(Math.round(centavos));
  const enteros = Math.floor(abs / 100);
  const resto = abs % 100;
  const decimales = moneda === "USD" || resto !== 0 ? "," + String(resto).padStart(2, "0") : "";
  const signo = negativo ? "− " : opciones.signo ? "+ " : "";
  return `${signo}${simbolo(moneda)} ${miles(enteros)}${decimales}`;
}

/** Versión corta para gráficos: 211.400 → "211k", 1.250.000 → "1,3M". */
export function corto(centavos: number): string {
  const pesos = Math.round(Math.abs(centavos) / 100);
  if (pesos >= 1_000_000) return (pesos / 1_000_000).toFixed(1).replace(".", ",").replace(",0", "") + "M";
  if (pesos >= 1_000) return Math.round(pesos / 1_000) + "k";
  return String(pesos);
}

/**
 * Lee lo que escribe la persona: "72.000", "72000,50", "1.240,5", "15.99".
 * Devuelve centavos, o null si no es un monto válido.
 * Regla: la coma siempre es decimal. El punto es de miles, salvo que sea el
 * único separador y tenga 1 o 2 dígitos después ("15.99").
 */
export function leerMonto(texto: string): number | null {
  const limpio = texto.replace(/[\s$US]/g, "");
  if (limpio === "") return null;
  if (!/^[0-9.,]+$/.test(limpio)) return null;
  let entero = limpio;
  let decimal = "";
  if (limpio.includes(",")) {
    const partes = limpio.split(",");
    if (partes.length > 2) return null;
    [entero, decimal] = partes;
    entero = entero.replace(/\./g, "");
  } else {
    const m = /^(.*)\.(\d{1,2})$/.exec(limpio);
    if (m && !m[1].includes(".")) {
      [entero, decimal] = [m[1], m[2]];
    } else {
      entero = limpio.replace(/\./g, "");
    }
  }
  if (!/^\d*$/.test(entero) || !/^\d{0,2}$/.test(decimal)) return null;
  const centavos = Number(entero || "0") * 100 + Number((decimal + "00").slice(0, 2));
  return Number.isSafeInteger(centavos) && centavos > 0 ? centavos : null;
}

/** Para mostrar en el campo mientras se escribe: "72000" → "72.000". */
export function mientrasEscribe(texto: string): string {
  const limpio = texto.replace(/[^0-9,]/g, "");
  const [entero, ...resto] = limpio.split(",");
  const conMiles = miles(Number(entero || "0")).replace(/^0$/, entero === "" ? "" : "0");
  return resto.length ? `${conMiles},${resto.join("").slice(0, 2)}` : conMiles;
}
