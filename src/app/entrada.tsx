"use client";

import { useEffect, useState } from "react";
import { frases } from "@/lib/frases";

// Entrada provisoria: frase palabra por palabra y el anillo de main.
// Todavía no hay datos reales; eso llega con las tarjetas y los gastos.
export function Entrada() {
  const [frase, setFrase] = useState<string | null>(null);

  useEffect(() => {
    // Se elige en el navegador para que cada apertura traiga una frase distinta.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFrase(frases[Math.floor(Math.random() * frases.length)]);
  }, []);

  const palabras = frase ? frase.split(" ") : [];
  const demoraAnillo = 0.3 + palabras.length * 0.14 + 0.4;
  const largo = 2 * Math.PI * 110;

  return (
    <main
      className="mx-auto flex w-full max-w-[440px] flex-1 flex-col px-7"
      style={{
        paddingTop: "max(36px, env(safe-area-inset-top))",
        paddingBottom: "max(32px, env(safe-area-inset-bottom))",
      }}
    >
      <header className="flex items-center justify-between">
        <span className="font-mono text-sm font-medium tracking-[0.24em]">main</span>
        <span className="font-mono text-[11px] tracking-[0.16em] text-texto-suave">FASE 1</span>
      </header>

      <h1 className="mt-9 min-h-[160px] text-[32px] font-light leading-[1.18] tracking-[-0.025em]">
        {palabras.map((p, i) => (
          <span key={i}>
            <span className="palabra" style={{ animationDelay: `${0.3 + i * 0.14}s` }}>
              {p}
            </span>{" "}
          </span>
        ))}
      </h1>

      <div className="flex flex-1 items-center justify-center">
        {frase && (
          <div className="relative h-[240px] w-[240px]">
            <svg width="240" height="240" viewBox="0 0 240 240" aria-hidden="true">
              <circle cx="120" cy="120" r="110" fill="none" stroke="rgba(237,233,225,.14)" strokeWidth="2" />
              <circle
                className="arco"
                cx="120"
                cy="120"
                r="110"
                fill="none"
                stroke="var(--acento)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray={largo}
                transform="rotate(-90 120 120)"
                style={
                  {
                    "--largo": largo,
                    strokeDashoffset: largo * 0.38,
                    animationDelay: `${demoraAnillo}s`,
                  } as React.CSSProperties
                }
              />
            </svg>
            <div
              className="aparecer absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-center"
              style={{ animationDelay: `${demoraAnillo}s` }}
            >
              <span className="text-[13px] text-texto-suave">Libre para gastar</span>
              <span className="font-mono text-[32px] font-medium tracking-[-0.02em]">$ —</span>
              <span className="text-xs text-texto-suave">en construcción</span>
            </div>
          </div>
        )}
      </div>

      <p
        className="aparecer text-center text-[13px] leading-relaxed text-texto-tenue"
        style={{ animationDelay: `${demoraAnillo + 0.4}s` }}
      >
        Lo próximo: cargar tus tarjetas y tu primer gasto.
      </p>
    </main>
  );
}
