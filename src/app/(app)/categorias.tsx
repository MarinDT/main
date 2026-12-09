"use client";

import type { Categoria } from "@/lib/modelo";

/** Nombre, color y una pista de cada categoría. Los colores se usan en todas las pantallas. */
export const CATEGORIA: Record<Categoria | "sin", { nombre: string; color: string; pista: string }> = {
  necesidad: { nombre: "Necesidad", color: "#8FB1D6", pista: "Lo que hace falta" },
  gusto: { nombre: "Gusto", color: "#E2A24B", pista: "Lo que elegís darte" },
  ahorro: { nombre: "Ahorro", color: "#8DBF9B", pista: "Lo que guardás" },
  sin: { nombre: "Sin categoría", color: "rgba(237,233,225,.35)", pista: "Tocalo para elegir" },
};

function Icono({ c }: { c: Categoria }) {
  const trazo = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  if (c === "necesidad") return <path d="M4 11.2 12 4.5l8 6.7M6.5 9.5V19h11V9.5" {...trazo} />;
  if (c === "gusto") return <path d="M12 19s-7-4.4-7-9.5A3.9 3.9 0 0 1 12 7a3.9 3.9 0 0 1 7 2.5C19 14.6 12 19 12 19Z" {...trazo} />;
  return <path d="M12 4v10M8 10l4 4 4-4M5 19h14" {...trazo} />;
}

/** Tres botones grandes para elegir la categoría. */
export function SelectorCategoria({ valor, onElegir }: { valor: Categoria | null; onElegir: (c: Categoria) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Categoría">
      {(["necesidad", "gusto", "ahorro"] as const).map((c) => {
        const on = valor === c;
        const { nombre, color, pista } = CATEGORIA[c];
        return (
          <button
            key={c}
            role="radio"
            aria-checked={on}
            onClick={() => onElegir(c)}
            className="flex flex-col items-start gap-1.5 rounded-2xl border px-3 py-2.5 text-left transition-colors"
            style={on ? { borderColor: color, background: `color-mix(in srgb, ${color} 16%, transparent)` } : { borderColor: "rgba(237,233,225,.16)" }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style={{ color: on ? color : "var(--texto-suave)" }}>
              <Icono c={c} />
            </svg>
            <span className="text-sm" style={{ color: on ? "var(--texto)" : "var(--texto-suave)" }}>
              {nombre}
            </span>
            <span className="text-[10px] leading-tight text-texto-tenue">{pista}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Punto de color de una categoría (para listas). */
export function PuntoCategoria({ c }: { c: Categoria | null }) {
  return <span className="inline-block h-2 w-2 flex-none rounded-full" style={{ background: CATEGORIA[c ?? "sin"].color }} aria-label={CATEGORIA[c ?? "sin"].nombre} />;
}
