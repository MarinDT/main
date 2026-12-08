// Arma el calendario .ics (solo lectura) a partir de los datos.
// Lo usan la ruta /cal/[token] y las pruebas. Sin dependencias.

import { mesDe, sumarMeses } from "./cuotas.ts";
import { fechaEnMes, sumarDias } from "./fechas.ts";
import { formatear } from "./plata.ts";
import { contenidoDelResumen, tarjetaDe, todasLasCuotas } from "./resumen.ts";
import { resumenDelPeriodo } from "./cuotas.ts";
import type { Cuenta, Datos, Fecha, Objetivo, Preferencias, Suscripcion } from "./modelo.ts";

export interface DatosCalendario {
  prefs: Omit<Preferencias, "calendarioToken">;
  cuentas: Cuenta[];
  gastos: Datos["gastos"];
  suscripciones: Suscripcion[];
  objetivos: Objetivo[];
}

interface Evento {
  uid: string;
  fecha: Fecha;
  titulo: string;
  aviso: boolean;
}

const MESES_ATRAS = 2;
const MESES_ADELANTE = 13;

function escapar(t: string): string {
  return t.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Corta líneas largas a 75 octetos como pide el estándar. */
function plegar(linea: string): string {
  const bytes = new TextEncoder().encode(linea);
  if (bytes.length <= 75) return linea;
  const partes: string[] = [];
  let actual = "";
  let largo = 0;
  for (const ch of linea) {
    const n = new TextEncoder().encode(ch).length;
    if (largo + n > (partes.length === 0 ? 75 : 74)) {
      partes.push(actual);
      actual = "";
      largo = 0;
    }
    actual += ch;
    largo += n;
  }
  partes.push(actual);
  return partes.join("\r\n ");
}

const compacta = (f: Fecha) => f.replace(/-/g, "");

/** Aviso a las 9:00 del día del evento, o 1 o 2 días antes. */
function alarma(dias: number): string {
  const disparo = dias === 0 ? "PT9H" : `-P${dias - 1 > 0 ? `${dias - 1}D` : ""}T15H`;
  return ["BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:main", `TRIGGER:${disparo}`, "END:VALARM"].join("\r\n");
}

export function eventosDelCalendario(d: DatosCalendario, hoy: Fecha, descripciones: Record<string, string> = {}): Evento[] {
  const p = d.prefs;
  const eventos: Evento[] = [];
  const mesHoy = mesDe(hoy);
  const cuotas = todasLasCuotas({ cuentas: d.cuentas, gastos: d.gastos });
  const monto = (texto: string) => (p.calMontos && texto ? ` · ${texto}` : "");

  for (const cuenta of d.cuentas) {
    const t = tarjetaDe(cuenta);
    if (!t || cuenta.archivada) continue;
    for (let i = -MESES_ATRAS; i <= MESES_ADELANTE; i++) {
      const r = resumenDelPeriodo(t, sumarMeses(mesHoy, i));
      const { total, terminan } = contenidoDelResumen(cuotas, cuenta.id, r.periodo);
      if (p.calVencimientos && (total.ARS > 0 || total.USD > 0)) {
        const montos = [total.ARS > 0 ? formatear(total.ARS) : "", total.USD > 0 ? formatear(total.USD, "USD") : ""].filter(Boolean).join(" + ");
        eventos.push({ uid: `venc-${cuenta.id}-${r.periodo}`, fecha: r.vencimiento, titulo: `${cuenta.nombre} vence${monto(montos)}`, aviso: true });
      }
      if (p.calCierres) {
        eventos.push({ uid: `cierre-${cuenta.id}-${r.periodo}`, fecha: r.cierre, titulo: `Cierra ${cuenta.nombre}`, aviso: false });
      }
      if (p.calUltimas) {
        for (const g of terminan) {
          const nombre = descripciones[g.id] ?? g.descripcion ?? `compra en ${g.cuotas} cuotas`;
          eventos.push({ uid: `ultima-${g.id}`, fecha: r.vencimiento, titulo: `Última cuota de ${nombre}`, aviso: true });
        }
      }
    }
  }

  if (p.calSuscripciones) {
    for (const s of d.suscripciones) {
      if (!s.activa) continue;
      for (let i = 0; i <= MESES_ADELANTE; i++) {
        const mes = sumarMeses(mesHoy, i);
        const fecha = fechaEnMes(mes, s.diaCobro);
        eventos.push({ uid: `sus-${s.id}-${mes}`, fecha, titulo: `${s.nombre} se renueva${monto(formatear(s.monto, s.moneda))}`, aviso: true });
      }
    }
  }

  if (p.calObjetivos) {
    for (const o of d.objetivos) {
      if (o.archivado || !o.fechaMeta) continue;
      eventos.push({ uid: `obj-${o.id}`, fecha: o.fechaMeta, titulo: `Meta: ${o.nombre}${monto(formatear(o.meta, o.moneda))}`, aviso: true });
    }
  }

  return eventos.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));
}

export function armarIcs(d: DatosCalendario, hoy: Fecha, url: string, descripciones: Record<string, string> = {}, ahora = new Date()): string {
  const sello = ahora.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lineas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//main//finanzas//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:main",
    "X-WR-TIMEZONE:America/Argentina/Buenos_Aires",
    "REFRESH-INTERVAL;VALUE=DURATION:PT6H",
    "X-PUBLISHED-TTL:PT6H",
  ];
  for (const e of eventosDelCalendario(d, hoy, descripciones)) {
    lineas.push(
      "BEGIN:VEVENT",
      `UID:${e.uid}@main`,
      `DTSTAMP:${sello}`,
      `DTSTART;VALUE=DATE:${compacta(e.fecha)}`,
      `DTEND;VALUE=DATE:${compacta(sumarDias(e.fecha, 1))}`,
      `SUMMARY:${escapar(e.titulo)}`,
      `DESCRIPTION:${escapar("Para cambiar algo, entrá a main: " + url)}`,
      "TRANSP:TRANSPARENT",
    );
    if (e.aviso) lineas.push(alarma(d.prefs.calAvisoDias));
    lineas.push("END:VEVENT");
  }
  lineas.push("END:VCALENDAR");
  return lineas.map(plegar).join("\r\n") + "\r\n";
}
