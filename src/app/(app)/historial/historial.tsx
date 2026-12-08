"use client";

import { useCallback, useEffect, useState } from "react";
import { Chips, Pantalla, Rotulo, Tarjeta } from "@/componentes/piezas";
import { diaMes } from "@/lib/fechas";
import { formatear } from "@/lib/plata";
import { useDatos } from "../datos";

// Cada alta, cambio y baja queda guardada en la tabla "historial" (la llenan
// triggers en Supabase, nadie la puede editar). Acá se lee en castellano.

/* eslint-disable @typescript-eslint/no-explicit-any */
interface Registro {
  id: number;
  tabla: string;
  fila_id: string | null;
  accion: "INSERT" | "UPDATE" | "DELETE";
  antes: Record<string, any> | null;
  despues: Record<string, any> | null;
  cuando: string;
}

const NOMBRE_TABLA: Record<string, string> = {
  cuentas: "Tarjeta o cuenta",
  gastos: "Gasto",
  ingresos: "Ingreso",
  suscripciones: "Suscripción",
  objetivos: "Objetivo",
  aportes: "Ahorro",
  pagos_resumen: "Resumen pagado",
};

const FILTROS = [
  { valor: "todo", texto: "Todo", tablas: null },
  { valor: "gastos", texto: "Gastos", tablas: ["gastos"] },
  { valor: "ingresos", texto: "Ingresos", tablas: ["ingresos", "suscripciones"] },
  { valor: "tarjetas", texto: "Tarjetas", tablas: ["cuentas", "pagos_resumen"] },
  { valor: "objetivos", texto: "Objetivos", tablas: ["objetivos", "aportes"] },
] as const;

const CAMPOS: Record<string, string> = {
  nombre: "nombre",
  monto_centavos: "monto",
  meta_centavos: "meta",
  moneda: "moneda",
  cuotas: "cuotas",
  fecha: "fecha",
  descripcion: "descripción",
  concepto: "concepto",
  dia_cierre: "cierre",
  dia_vencimiento: "vencimiento",
  cierres_corridos: "cierres corridos",
  ultimos4: "últimos 4",
  archivada: "archivada",
  archivado: "archivado",
  activa: "activa",
  dia_cobro: "día de cobro",
  se_repite: "se repite",
  fecha_meta: "fecha meta",
  cuenta_id: "cuenta",
};

const IGNORAR = new Set(["id", "user_id", "creado", "creada", "pagado"]);

const PAGINA = 100;

export function Historial() {
  const { sb, datos, faltaMigracion } = useDatos();
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]["valor"]>("todo");
  const [registros, setRegistros] = useState<Registro[] | null>(null);
  const [hayMas, setHayMas] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [abierto, setAbierto] = useState<number | null>(null);

  const cargar = useCallback(
    async (desde: number) => {
      const tablas = FILTROS.find((f) => f.valor === filtro)!.tablas;
      let q = sb.from("historial").select("*").order("id", { ascending: false }).range(desde, desde + PAGINA - 1);
      if (tablas) q = q.in("tabla", tablas as unknown as string[]);
      const { data, error } = await q;
      if (error) {
        setError(faltaMigracion ? "El historial empieza a guardarse cuando corras la migración 0002." : "No se pudo cargar el historial.");
        return;
      }
      setRegistros((r) => (desde === 0 ? (data as Registro[]) : [...(r ?? []), ...(data as Registro[])]));
      setHayMas((data ?? []).length === PAGINA);
    },
    [sb, filtro, faltaMigracion],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargar(0);
  }, [cargar]);

  const nombreCuenta = (id: string) => datos.cuentas.find((c) => c.id === id)?.nombre ?? "una cuenta borrada";
  const nombreObjetivo = (id: string) => datos.objetivos.find((o) => o.id === id)?.nombre ?? "un objetivo borrado";

  function resumen(r: Registro): string {
    const f = r.despues ?? r.antes ?? {};
    const plata = (campo: string) => (f[campo] != null ? formatear(Number(f[campo]), f.moneda ?? "ARS") : "");
    switch (r.tabla) {
      case "gastos":
        return [plata("monto_centavos"), f.cuotas > 1 ? `en ${f.cuotas} cuotas` : "", `· ${nombreCuenta(f.cuenta_id)}`, f.descripcion ? `· ${f.descripcion}` : ""].filter(Boolean).join(" ");
      case "ingresos":
        return `${f.concepto} · ${plata("monto_centavos")} · ${nombreCuenta(f.cuenta_id)}`;
      case "cuentas":
        return f.tipo === "tarjeta" ? `${f.nombre} · cierra ${f.dia_cierre}, vence ${f.dia_vencimiento}` : `${f.nombre} · cuenta en ${f.moneda === "USD" ? "dólares" : "pesos"}`;
      case "suscripciones":
        return `${f.nombre} · ${plata("monto_centavos")} el día ${f.dia_cobro}`;
      case "objetivos":
        return `${f.nombre} · meta ${formatear(Number(f.meta_centavos), f.moneda)}`;
      case "aportes":
        return `${Number(f.monto_centavos) < 0 ? "Sacaste" : "Sumaste"} ${formatear(Math.abs(Number(f.monto_centavos)), datos.objetivos.find((o) => o.id === f.objetivo_id)?.moneda ?? "ARS")} · ${nombreObjetivo(f.objetivo_id)}`;
      case "pagos_resumen":
        return `${nombreCuenta(f.cuenta_id)} · resumen de ${f.periodo}`;
      default:
        return "";
    }
  }

  function valor(campo: string, v: any, fila: Record<string, any>): string {
    if (v === null || v === undefined || v === "") return "—";
    if (campo.endsWith("_centavos")) return formatear(Number(v), fila.moneda ?? "ARS");
    if (campo === "cuenta_id") return nombreCuenta(v);
    if (typeof v === "boolean") return v ? "sí" : "no";
    if (typeof v === "object") return JSON.stringify(v);
    return String(v);
  }

  function cambios(r: Registro): { campo: string; antes: string; despues: string }[] {
    if (r.accion !== "UPDATE" || !r.antes || !r.despues) return [];
    return Object.keys(r.despues)
      .filter((k) => !IGNORAR.has(k) && JSON.stringify(r.antes![k]) !== JSON.stringify(r.despues![k]))
      .map((k) => ({ campo: CAMPOS[k] ?? k, antes: valor(k, r.antes![k], r.antes!), despues: valor(k, r.despues![k], r.despues!) }));
  }

  function todos(fila: Record<string, any>) {
    return Object.entries(fila)
      .filter(([k]) => !IGNORAR.has(k))
      .map(([k, v]) => ({ campo: CAMPOS[k] ?? k, valor: valor(k, v, fila) }));
  }

  const accionTexto = { INSERT: "nuevo", UPDATE: "cambió", DELETE: "borrado" } as const;
  const dias = registros ? [...new Set(registros.map((r) => r.cuando.slice(0, 10)))] : [];

  return (
    <Pantalla titulo="Historial de cambios" bajada="Todo lo que cargaste, cambiaste o borraste, con fecha y hora. Nadie lo puede editar: sirve para consultar datos anteriores.">
      <Chips opciones={FILTROS.map((f) => ({ valor: f.valor, texto: f.texto }))} valor={filtro} onElegir={setFiltro} />
      {error && <Tarjeta className="px-[18px] py-4 text-sm text-texto-suave">{error}</Tarjeta>}
      {registros && registros.length === 0 && <span className="text-sm text-texto-suave">Todavía no hay cambios guardados.</span>}
      {dias.map((dia) => (
        <div key={dia} className="flex flex-col">
          <Rotulo>{new Date(dia + "T12:00:00").toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).toUpperCase()}</Rotulo>
          {registros!
            .filter((r) => r.cuando.slice(0, 10) === dia)
            .map((r) => {
              const lista = cambios(r);
              const hora = new Date(r.cuando).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" });
              const color = r.accion === "DELETE" ? "#E8957A" : r.accion === "INSERT" ? "var(--acento)" : "var(--texto-suave)";
              return (
                <button key={r.id} onClick={() => setAbierto(abierto === r.id ? null : r.id)} className="flex flex-col gap-1 border-b border-white/[.08] py-3 text-left">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-[15px]">
                      {NOMBRE_TABLA[r.tabla] ?? r.tabla} <span style={{ color }}>{accionTexto[r.accion]}</span>
                    </span>
                    <span className="flex-none font-mono text-[11px] text-texto-tenue">{hora}</span>
                  </span>
                  <span className="text-xs text-texto-suave">{resumen(r)}</span>
                  {lista.map((c) => (
                    <span key={c.campo} className="font-mono text-[11px] text-texto-suave">
                      {c.campo}: <span className="line-through opacity-60">{c.antes}</span> → <span className="text-texto">{c.despues}</span>
                    </span>
                  ))}
                  {abierto === r.id && (
                    <span className="mt-1 flex flex-col gap-0.5 rounded-xl bg-texto/[.04] p-3 font-mono text-[11px] text-texto-suave">
                      <span className="mb-1 text-texto-tenue">{r.accion === "DELETE" ? "Así estaba antes de borrarlo:" : "Así quedó:"}</span>
                      {todos((r.accion === "DELETE" ? r.antes : r.despues) ?? {}).map((x) => (
                        <span key={x.campo}>
                          {x.campo}: {x.valor}
                        </span>
                      ))}
                      <span className="mt-1 text-texto-tenue">registro #{r.id} · {diaMes(dia)} {hora}</span>
                    </span>
                  )}
                </button>
              );
            })}
        </div>
      ))}
      {hayMas && (
        <button onClick={() => void cargar(registros?.length ?? 0)} className="h-11 rounded-full border border-texto/25 text-sm">
          Ver más
        </button>
      )}
    </Pantalla>
  );
}
