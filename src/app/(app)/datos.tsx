"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { hoyLocal } from "@/lib/fechas";
import { deFila } from "@/lib/filas";
import type { Datos, Fecha, Preferencias } from "@/lib/modelo";

// Carga todos los datos de la persona (RLS se encarga de que sean solo los
// suyos) y los comparte con todas las pantallas. Después de cada cambio se
// vuelve a cargar: simple y siempre igual a lo que hay en la base.

const vacio: Datos = { cuentas: [], gastos: [], ingresos: [], suscripciones: [], objetivos: [], aportes: [], pagos: [] };

interface Estado {
  listo: boolean;
  hoy: Fecha;
  datos: Datos;
  preferencias: Preferencias | null;
  /** Las tablas de la migración 0002 todavía no existen en Supabase. */
  faltaMigracion: boolean;
  error: string | null;
}

type ErrorSb = { message: string; code?: string } | null;

interface Contexto extends Estado {
  recargar: () => Promise<void>;
  /** Corre un cambio en Supabase, vuelve a cargar y devuelve el error en castellano (o null). */
  cambiar: (fn: (sb: SupabaseClient) => PromiseLike<{ error: ErrorSb }>) => Promise<string | null>;
  sb: SupabaseClient;
}

const Ctx = createContext<Contexto | null>(null);

/** Modo demo con datos de ejemplo: solo en desarrollo y con la cookie main_demo=1. */
function esDemo() {
  return process.env.NODE_ENV === "development" && document.cookie.split("; ").includes("main_demo=1");
}

function tablaFaltante(error: ErrorSb) {
  return !!error && (error.code === "PGRST205" || error.code === "42P01" || /does not exist|schema cache/i.test(error.message ?? ""));
}

export function traducirError(e: { message: string; code?: string }): string {
  const m = e.message ?? "";
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return "No hay conexión. Probá de nuevo en un rato.";
  if (/JWT|session|not authenticated/i.test(m)) return "Tu sesión se venció. Volvé a entrar.";
  if (/cuotas con una tarjeta/i.test(m)) return "Solo se puede pagar en cuotas con una tarjeta.";
  if (e.code === "23503") return "No se puede borrar: tiene movimientos cargados. Archivala en su lugar.";
  if (e.code === "23505") return "Eso ya estaba guardado.";
  if (e.code === "23514") return "Algún dato no es válido. Revisá los campos.";
  if (tablaFaltante(e)) return "Falta actualizar la base de datos (migración 0002).";
  return "No se pudo guardar. Probá de nuevo.";
}

async function cargarTodo(sb: SupabaseClient) {
  const [cuentas, gastos, ingresos, suscripciones, objetivos, aportes, pagos, prefs] = await Promise.all([
    sb.from("cuentas").select("*").order("creada"),
    sb.from("gastos").select("*").order("fecha", { ascending: false }).order("creado", { ascending: false }),
    sb.from("ingresos").select("*").order("fecha", { ascending: false }).order("creado", { ascending: false }),
    sb.from("suscripciones").select("*").order("creada"),
    sb.from("objetivos").select("*").order("creado"),
    sb.from("aportes").select("*").order("fecha"),
    sb.from("pagos_resumen").select("*"),
    sb.from("preferencias").select("*").maybeSingle(),
  ]);
  const nuevas = [ingresos, suscripciones, objetivos, aportes, pagos, prefs];
  const faltaMigracion = nuevas.some((r) => tablaFaltante(r.error));
  const errorGrave = [cuentas, gastos, ...nuevas].find((r) => r.error && !tablaFaltante(r.error))?.error ?? null;

  let preferencias = prefs.data ? deFila.preferencias(prefs.data) : null;
  if (!faltaMigracion && !prefs.error && !prefs.data) {
    // Primera vez: se crea la fila con los valores por defecto (y el link del calendario).
    const nueva = await sb.from("preferencias").insert({}).select("*").single();
    if (nueva.data) preferencias = deFila.preferencias(nueva.data);
  }

  const datos: Datos = {
    cuentas: (cuentas.data ?? []).map(deFila.cuenta),
    gastos: (gastos.data ?? []).map(deFila.gasto),
    ingresos: (ingresos.data ?? []).map(deFila.ingreso),
    suscripciones: (suscripciones.data ?? []).map(deFila.suscripcion),
    objetivos: (objetivos.data ?? []).map(deFila.objetivo),
    aportes: (aportes.data ?? []).map(deFila.aporte),
    pagos: (pagos.data ?? []).map(deFila.pago),
  };
  return { datos, preferencias, faltaMigracion, error: errorGrave ? traducirError(errorGrave) : null };
}

export function DatosProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Estado>({ listo: false, hoy: "", datos: vacio, preferencias: null, faltaMigracion: false, error: null });
  const sb = useMemo(() => supabaseNavegador(), []);

  const recargar = useCallback(async () => {
    if (esDemo()) {
      const { datosDemo } = await import("@/lib/demo");
      const hoy = hoyLocal();
      setEstado({ listo: true, hoy, ...datosDemo(hoy), faltaMigracion: false, error: null });
      return;
    }
    try {
      const r = await cargarTodo(sb);
      setEstado({ listo: true, hoy: hoyLocal(), ...r });
    } catch (e) {
      setEstado((s) => ({ ...s, listo: true, hoy: hoyLocal(), error: traducirError(e as Error) }));
    }
  }, [sb]);

  useEffect(() => {
    // Carga inicial; recargar() cambia el estado recién después de esperar a Supabase.
    void recargar();
    // Al volver a la app (por ejemplo, otro día) se actualizan "hoy" y los datos.
    const alVolver = () => {
      if (document.visibilityState === "visible") void recargar();
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => document.removeEventListener("visibilitychange", alVolver);
  }, [recargar]);

  const cambiar = useCallback<Contexto["cambiar"]>(
    async (fn) => {
      if (esDemo()) return "Modo demo: no se guarda nada.";
      try {
        const { error } = await fn(sb);
        if (error) return traducirError(error);
        await recargar();
        return null;
      } catch (e) {
        return traducirError(e as Error);
      }
    },
    [sb, recargar],
  );

  const valor = useMemo(() => ({ ...estado, recargar, cambiar, sb }), [estado, recargar, cambiar, sb]);
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useDatos() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useDatos va dentro de DatosProvider");
  return c;
}
