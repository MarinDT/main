"use client";

import { useEffect, useState } from "react";
import type { Franja } from "@/lib/fechas";

// Escenas ilustradas (diseño D). Rotan según la hora del día.
export type Escena = "ciudad" | "naturaleza" | "mar" | "desierto" | "bosque";

export const ESCENAS_POR_FRANJA: Record<Franja, Escena[]> = {
  mañana: ["bosque", "naturaleza"],
  tarde: ["desierto", "naturaleza"],
  noche: ["ciudad", "mar"],
};

const cache = new Map<Escena, string>();

/**
 * Se inserta el SVG en la página (no como <img>) para poder pausar sus
 * animaciones cuando el fondo queda difuminado detrás de los datos.
 * Los archivos son nuestros, de /public/fondos.
 */
function useSvg(escena: Escena) {
  const [, setCargadas] = useState(0);
  useEffect(() => {
    if (cache.has(escena)) return;
    let vivo = true;
    fetch(`/fondos/${escena}.svg`)
      .then((r) => (r.ok ? r.text() : ""))
      .then((texto) => {
        if (!texto.startsWith("<svg")) return;
        cache.set(escena, texto);
        if (vivo) setCargadas((n) => n + 1);
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [escena]);
  return cache.get(escena) ?? null;
}

export function Fondo({ escena, borroso, brillo = false }: { escena: Escena; borroso: boolean; brillo?: boolean }) {
  const svg = useSvg(escena);
  const filtro = brillo ? "blur(8px) brightness(1.15) saturate(1.2)" : borroso ? "blur(18px) saturate(1.15)" : "none";
  const velo = brillo ? 0.15 : borroso ? 0.45 : 0;
  return (
    <div className="fondo-completo overflow-hidden" aria-hidden="true">
      <div
        className={`absolute inset-0 transition-[filter,transform] duration-[1300ms] ${borroso ? "quieto" : ""}`}
        style={{ filter: filtro, transform: borroso ? "scale(1.15)" : "scale(1)" }}
      >
        {svg && (
          <div
            key={escena}
            className="escena absolute inset-0 [&>svg]:h-full [&>svg]:w-full"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        )}
      </div>
      <div className="absolute inset-0 bg-fondo transition-opacity duration-[1300ms]" style={{ opacity: velo }} />
      <Grano />
    </div>
  );
}

/**
 * Fondo de las pantallas secundarias: luces suaves, sin ilustración.
 * Abajo se funde al color base: en iOS 26 el iPhone deja la app instalada más
 * corta que la pantalla y dibuja él mismo una franja negra abajo (error de
 * WebKit 301994), que no se puede pintar desde la página. Así no se nota el
 * corte, como ya pasa en el inicio con la ilustración oscurecida.
 */
export function FondoSuave() {
  return (
    <div className="fondo-completo" aria-hidden="true">
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(70% 38% at 15% 6%,rgba(226,162,75,.18),transparent 70%),radial-gradient(80% 45% at 100% 45%,rgba(74,96,128,.28),transparent 70%)",
        }}
      />
      <Grano />
      <div
        className="absolute inset-x-0"
        style={{
          top: "calc(var(--alto, 100dvh) - 220px)",
          height: 340,
          background: "linear-gradient(to bottom, rgba(12,12,13,0), rgba(12,12,13,.85) 150px, #0c0c0d 220px)",
        }}
      />
    </div>
  );
}

function Grano() {
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[.07]">
      <filter id="grano">
        <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves={2} stitchTiles="stitch" />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <rect width="100%" height="100%" filter="url(#grano)" />
    </svg>
  );
}
