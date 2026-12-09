// Cotizaciones del dólar: lectura de DolarApi (dolarapi.com, pública y sin
// clave), valores propios que pisan a los de la API, conversor y brecha.
// Solo información: nunca se mezcla con los totales de la app.

export type Pais = "ar" | "uy" | "cl" | "mx" | "co" | "ve";

export const PAISES: { valor: Pais; texto: string; moneda: string }[] = [
  { valor: "ar", texto: "Argentina", moneda: "ARS" },
  { valor: "uy", texto: "Uruguay", moneda: "UYU" },
  { valor: "cl", texto: "Chile", moneda: "CLP" },
  { valor: "mx", texto: "México", moneda: "MXN" },
  { valor: "co", texto: "Colombia", moneda: "COP" },
  { valor: "ve", texto: "Venezuela", moneda: "VES" },
];

/** De dónde se leen las cotizaciones de cada país. */
export function direccionDe(pais: Pais): string {
  return pais === "ar" ? "https://dolarapi.com/v1/dolares" : `https://${pais}.dolarapi.com/v1/cotizaciones`;
}

export interface Cotizacion {
  /** Identificador estable: "blue", "oficial", "USD", "EUR"... */
  id: string;
  nombre: string;
  /** null cuando la fuente no lo informa (pasa en Venezuela). */
  compra: number | null;
  venta: number | null;
  actualizada: string | null;
  /** true si el valor lo cargó la persona (pisa al de la API). */
  propia?: boolean;
}

const NOMBRES_AR: Record<string, string> = {
  oficial: "Oficial",
  blue: "Blue",
  bolsa: "MEP",
  contadoconliqui: "CCL",
  tarjeta: "Tarjeta",
  cripto: "Cripto",
  mayorista: "Mayorista",
};
const ORDEN_AR = ["oficial", "blue", "bolsa", "contadoconliqui", "tarjeta", "cripto", "mayorista"];

const numero = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);

/** Pasa la respuesta de la API (distinta por país) a una lista pareja. Lo que no entiende, lo descarta. */
export function leerCotizaciones(pais: Pais, json: unknown): Cotizacion[] {
  if (!Array.isArray(json)) return [];
  const lista: Cotizacion[] = [];
  for (const x of json) {
    if (!x || typeof x !== "object") continue;
    const o = x as Record<string, unknown>;
    const compra = numero(o.compra);
    const venta = numero(o.venta) ?? numero(o.promedio);
    if (compra === null && venta === null) continue;
    const actualizada = typeof o.fechaActualizacion === "string" ? o.fechaActualizacion : null;
    if (pais === "ar") {
      const casa = String(o.casa ?? "");
      if (o.moneda !== "USD" || !casa) continue;
      lista.push({ id: casa, nombre: NOMBRES_AR[casa] ?? String(o.nombre ?? casa), compra, venta, actualizada });
    } else {
      const moneda = String(o.moneda ?? "");
      if (!moneda) continue;
      const fuente = typeof o.fuente === "string" && o.fuente !== "oficial" ? ` ${o.fuente}` : "";
      lista.push({ id: `${moneda}${fuente ? `-${o.fuente}` : ""}`, nombre: `${String(o.nombre ?? moneda)}${fuente}`, compra, venta, actualizada });
    }
  }
  if (pais === "ar") {
    const pos = (id: string) => (ORDEN_AR.includes(id) ? ORDEN_AR.indexOf(id) : 99);
    lista.sort((a, b) => pos(a.id) - pos(b.id));
  }
  return lista;
}

export type Propios = Record<string, { compra: number | null; venta: number | null }>;

/** Los valores que cargó la persona pisan a los de la API (y suman los que la API no tiene). */
export function conPropios(lista: Cotizacion[], propios: Propios): Cotizacion[] {
  const salida = lista.map((c) => (propios[c.id] ? { ...c, ...propios[c.id], propia: true } : c));
  for (const [id, v] of Object.entries(propios)) {
    if (!lista.some((c) => c.id === id)) salida.push({ id, nombre: NOMBRES_AR[id] ?? id, compra: v.compra, venta: v.venta, actualizada: null, propia: true });
  }
  return salida;
}

/** Brecha entre dos valores, en porcentaje con un decimal: (b / a − 1) · 100. */
export function brecha(a: number | null, b: number | null): number | null {
  if (!a || !b) return null;
  return Math.round((b / a - 1) * 1000) / 10;
}

/**
 * Convierte con una cotización: de dólares a pesos se usa la venta (lo que
 * cuesta comprarlos) y de pesos a dólares también (cuántos podés comprar).
 * Para saber cuánto valen tus dólares si los vendés, usar `valorAlVender`.
 */
export function convertir(monto: number, desde: "local" | "usd", c: Cotizacion): number | null {
  const precio = c.venta ?? c.compra;
  if (!precio) return null;
  return desde === "usd" ? monto * precio : monto / precio;
}

/** Cuánto te dan en moneda local por tus dólares (precio de compra de la casa). */
export function valorAlVender(dolares: number, c: Cotizacion): number | null {
  const precio = c.compra ?? c.venta;
  return precio ? dolares * precio : null;
}

/** "hace 5 min", "hace 3 h", "hace 2 días". */
export function haceCuanto(iso: string | null, ahora: Date): string {
  if (!iso) return "";
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "";
  const min = Math.max(0, Math.round((ahora.getTime() - t) / 60000));
  if (min < 1) return "recién";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return `hace ${d} ${d === 1 ? "día" : "días"}`;
}

/**
 * Lee un precio escrito a mano: "1.660", "1660,50", "19.93", "1.660,5".
 * Un punto seguido de exactamente tres cifras es de miles (como se escribe acá).
 */
export function leerDecimal(texto: string): number | null {
  let t = texto.replace(/[\s$]/g, "");
  if (!t) return null;
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if ((t.match(/\./g) ?? []).length > 1 || /^\d+\.\d{3}$/.test(t)) t = t.replace(/\./g, "");
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  return n > 0 ? n : null;
}

/** Un precio para mostrar: con miles y hasta dos decimales ("1.662,9", "19,93"). */
export function precio(n: number | null): string {
  if (n === null) return "—";
  return new Intl.NumberFormat("es-AR", { minimumFractionDigits: 0, maximumFractionDigits: n < 10 ? 4 : 2 }).format(n);
}

export interface PuntoHistoria {
  fecha: string;
  venta: number;
}

/** Historia de ArgentinaDatos (api.argentinadatos.com): se queda con los últimos `dias` días con dato. */
export function leerHistoria(json: unknown, dias: number): PuntoHistoria[] {
  if (!Array.isArray(json)) return [];
  const puntos: PuntoHistoria[] = [];
  for (const x of json) {
    const o = x as Record<string, unknown>;
    const venta = numero(o?.venta);
    if (venta !== null && typeof o.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(o.fecha)) puntos.push({ fecha: o.fecha, venta });
  }
  puntos.sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  return puntos.slice(-dias);
}

/** Variación porcentual entre el primer y el último punto. */
export function variacion(puntos: PuntoHistoria[]): number | null {
  if (puntos.length < 2) return null;
  return brecha(puntos[0].venta, puntos[puntos.length - 1].venta);
}
