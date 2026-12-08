"use client";

import { useState } from "react";
import { useDatos } from "./datos";

/** Avisa si falta correr la migración o si no se pudieron cargar los datos. */
export function AvisoDeEstado() {
  const { faltaMigracion, error, recargar } = useDatos();
  const [cerrado, setCerrado] = useState(false);
  if (cerrado || (!faltaMigracion && !error)) return null;
  return (
    <div
      role="alert"
      className="fixed inset-x-3 z-50 mx-auto flex max-w-[420px] items-start gap-3 rounded-2xl border border-acento/40 px-4 py-3 text-[13px] leading-snug"
      style={{ top: "max(12px, env(safe-area-inset-top))", background: "rgba(22,22,21,.92)", backdropFilter: "blur(16px)", WebkitBackdropFilter: "blur(16px)" }}
    >
      <span className="flex-1">
        {error ?? "Falta actualizar la base de datos: corré la migración 0002 en Supabase. Mientras tanto, ingresos, objetivos y calendario no se guardan."}
      </span>
      {error && (
        <button className="text-acento" onClick={() => void recargar()}>
          Reintentar
        </button>
      )}
      <button aria-label="Cerrar aviso" className="text-texto-suave" onClick={() => setCerrado(true)}>
        ✕
      </button>
    </div>
  );
}
