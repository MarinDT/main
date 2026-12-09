"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

// Barra fija abajo: la casa al medio (inicio) y a los costados las secciones
// que más se usan. El resto queda en el menú del inicio.

const Contexto = createContext<{ inicioVisible: boolean; setInicioVisible: (v: boolean) => void }>({
  inicioVisible: false,
  setInicioVisible: () => {},
});

export function ProveedorBarra({ children }: { children: ReactNode }) {
  const [inicioVisible, setInicioVisible] = useState(false);
  return <Contexto.Provider value={{ inicioVisible, setInicioVisible }}>{children}</Contexto.Provider>;
}

/** El inicio avisa cuándo está a la vista: durante la entrada animada la barra no se muestra. */
export function useInicioVisible(visible: boolean) {
  const { setInicioVisible } = useContext(Contexto);
  useEffect(() => {
    setInicioVisible(visible);
    return () => setInicioVisible(false);
  }, [visible, setInicioVisible]);
}

const trazo = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const IZQUIERDA = [
  {
    href: "/movimientos",
    texto: "Movimientos",
    icono: <path d="M5 7h14M5 12h14M5 17h9" {...trazo} />,
  },
  {
    href: "/tarjetas",
    texto: "Tarjetas",
    icono: (
      <>
        <rect x="3" y="6" width="18" height="12" rx="2.5" {...trazo} />
        <path d="M3 10.5h18M7 14.5h4" {...trazo} />
      </>
    ),
  },
];

const DERECHA = [
  {
    href: "/calendario",
    texto: "Calendario",
    icono: (
      <>
        <rect x="4" y="5.5" width="16" height="14.5" rx="2.5" {...trazo} />
        <path d="M4 10h16M9 3.5v4M15 3.5v4" {...trazo} />
      </>
    ),
  },
  {
    href: "/objetivos",
    texto: "Ahorro",
    icono: (
      <>
        <circle cx="12" cy="12" r="8" {...trazo} />
        <circle cx="12" cy="12" r="4" {...trazo} />
        <circle cx="12" cy="12" r="0.6" {...trazo} />
      </>
    ),
  },
];

export function Barra() {
  const ruta = usePathname();
  const { inicioVisible } = useContext(Contexto);
  const enInicio = ruta === "/";
  if (enInicio && !inicioVisible) return null;

  const item = (s: (typeof IZQUIERDA)[number]) => {
    const activo = ruta.startsWith(s.href);
    return (
      <Link
        key={s.href}
        href={s.href}
        aria-current={activo ? "page" : undefined}
        className="flex h-[52px] flex-col items-center justify-center gap-1 text-[10px] tracking-[0.02em] transition-colors"
        style={{ color: activo ? "var(--texto)" : "var(--texto-tenue)" }}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
          {s.icono}
        </svg>
        {s.texto}
      </Link>
    );
  };

  return (
    <nav
      aria-label="Secciones"
      className="aparecer pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-3"
      style={{ paddingBottom: "max(10px, env(safe-area-inset-bottom))" }}
    >
      {/* Lo que pasa por detrás de la barra se funde a negro antes del borde de
          abajo. En iOS 26 el iPhone dibuja una franja negra abajo de la app
          instalada (error de WebKit 301994) que no se puede pintar: si lo que
          llega al borde es gris (tarjetas, paneles), la franja se nota. */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 -z-10"
        style={{
          top: -36,
          bottom: -120,
          background: "linear-gradient(to bottom, rgba(12,12,13,0), rgba(12,12,13,.85) 60px, #0c0c0d 110px)",
        }}
      />
      <div
        className="pointer-events-auto grid w-full max-w-[416px] grid-cols-5 items-end rounded-[28px] border border-white/10 px-1.5 py-1.5"
        style={{ background: "rgba(22,22,21,.93)", backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)" }}
      >
        {IZQUIERDA.map(item)}
        <Link
          href="/?inicio"
          aria-label="Inicio"
          aria-current={enInicio ? "page" : undefined}
          onClick={(e) => {
            if (!enInicio) return;
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className="-mt-6 flex h-[60px] w-[60px] items-center justify-center justify-self-center rounded-full border-4 text-fondo shadow-[0_8px_24px_rgba(0,0,0,.45)] transition-colors"
          style={{ background: enInicio ? "var(--acento)" : "var(--texto)", borderColor: "var(--fondo)" }}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 11.2 12 4.5l8 6.7M6.5 9.5V19h11V9.5M10 19v-4.5h4V19" {...trazo} strokeWidth={1.9} />
          </svg>
        </Link>
        {DERECHA.map(item)}
      </div>
    </nav>
  );
}
