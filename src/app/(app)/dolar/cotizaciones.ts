"use client";

import { useCallback, useEffect, useState } from "react";
import { direccionDe, leerCotizaciones, leerHistoria, type Cotizacion, type Pais, type PuntoHistoria, type Propios } from "@/lib/dolar";

// Lectura de cotizaciones con copia en el dispositivo: se muestra al instante
// la última que se bajó y se actualiza si es vieja. Si no hay conexión, queda
// la copia (con la hora en que se actualizó).

interface Copia<T> {
  t: number;
  datos: T;
}

function leerCopia<T>(clave: string): Copia<T> | null {
  try {
    const v = localStorage.getItem(clave);
    return v ? (JSON.parse(v) as Copia<T>) : null;
  } catch {
    return null;
  }
}

function guardarCopia<T>(clave: string, datos: T) {
  try {
    localStorage.setItem(clave, JSON.stringify({ t: Date.now(), datos }));
  } catch {}
}

/** Baja `url` si la copia tiene más de `minutos`; si no, usa la copia. */
function useCopia<T>(clave: string | null, url: string | null, minutos: number, leer: (json: unknown) => T) {
  const [estado, setEstado] = useState<{ clave: string | null; datos: T | null; cargando: boolean; error: boolean }>({ clave: null, datos: null, cargando: false, error: false });

  const bajar = useCallback(
    async (forzar: boolean) => {
      if (!clave || !url) return;
      const copia = leerCopia<T>(clave);
      setEstado({ clave, datos: copia?.datos ?? null, cargando: true, error: false });
      if (!forzar && copia && Date.now() - copia.t < minutos * 60000) {
        setEstado({ clave, datos: copia.datos, cargando: false, error: false });
        return;
      }
      try {
        const r = await fetch(url, { cache: "no-store" });
        if (!r.ok) throw new Error(String(r.status));
        const datos = leer(await r.json());
        guardarCopia(clave, datos);
        setEstado({ clave, datos, cargando: false, error: false });
      } catch {
        setEstado({ clave, datos: copia?.datos ?? null, cargando: false, error: true });
      }
    },
    // `leer` es siempre una función fija de este archivo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clave, url, minutos],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void bajar(false);
  }, [bajar]);

  const vigente = estado.clave === clave;
  return { datos: vigente ? estado.datos : null, cargando: vigente ? estado.cargando : true, error: vigente && estado.error, actualizar: () => bajar(true) };
}

/** Cotizaciones de un país, actualizadas cada 10 minutos como mucho. */
export function useCotizaciones(pais: Pais) {
  const leer = useCallback((json: unknown) => leerCotizaciones(pais, json), [pais]);
  return useCopia<Cotizacion[]>(`main.dolar.${pais}`, direccionDe(pais), 10, leer);
}

/** El blue de Argentina, solo si hace falta (por ejemplo, si hay dólares para mostrar). */
export function useBlue(activo: boolean): Cotizacion | null {
  const leer = useCallback((json: unknown) => leerCotizaciones("ar", json), []);
  const { datos } = useCopia<Cotizacion[]>(activo ? "main.dolar.ar" : null, activo ? direccionDe("ar") : null, 30, leer);
  return datos?.find((c) => c.id === "blue") ?? null;
}

/** Últimos 90 días de una casa (ArgentinaDatos). Se baja una vez por día. */
export function useHistoria(casa: "blue" | "oficial" | null) {
  return useCopia<PuntoHistoria[]>(
    casa ? `main.dolar.historia.${casa}` : null,
    casa ? `https://api.argentinadatos.com/v1/cotizaciones/dolares/${casa}` : null,
    12 * 60,
    (json) => leerHistoria(json, 90),
  );
}

// ---------- preferencias guardadas en el dispositivo ----------

function leerJson<T>(clave: string, siNo: T): T {
  try {
    const v = localStorage.getItem(clave);
    return v ? (JSON.parse(v) as T) : siNo;
  } catch {
    return siNo;
  }
}

/** Un valor guardado en este dispositivo (país elegido, valores propios, ocultos). */
export function useGuardado<T>(clave: string, siNo: T): [T, (v: T) => void] {
  const [estado, setEstado] = useState<{ clave: string; valor: T } | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEstado({ clave, valor: leerJson(clave, siNo) });
    // `siNo` es un valor fijo de quien llama.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);
  const cambiar = useCallback(
    (v: T) => {
      setEstado({ clave, valor: v });
      try {
        localStorage.setItem(clave, JSON.stringify(v));
      } catch {}
    },
    [clave],
  );
  return [estado && estado.clave === clave ? estado.valor : siNo, cambiar];
}

export const sinPropios: Propios = {};
export const sinOcultos: string[] = [];
