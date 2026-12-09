"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { franjaDe, type Franja } from "@/lib/fechas";

// Escenas ilustradas (diseño D). Rotan según la hora del día.
// Las de San Francisco y las montañas se generan con scripts/fondos.mjs.
export type Escena = "sanfrancisco" | "sf-noche" | "montanas" | "ciudad" | "naturaleza" | "mar" | "desierto" | "bosque";

/** Qué fondos quiere ver la persona (se elige en el menú; se guarda en este dispositivo). */
export type Estilo = "sanfrancisco" | "montanas" | "todos";

export const ESTILOS: { valor: Estilo; texto: string }[] = [
  { valor: "sanfrancisco", texto: "San Francisco" },
  { valor: "montanas", texto: "Montañas" },
  { valor: "todos", texto: "Todos" },
];

const ESCENAS: Record<Estilo, Record<Franja, Escena[]>> = {
  sanfrancisco: { mañana: ["sanfrancisco"], tarde: ["sanfrancisco"], noche: ["sf-noche", "sanfrancisco"] },
  montanas: { mañana: ["montanas"], tarde: ["montanas"], noche: ["montanas"] },
  todos: {
    mañana: ["montanas", "sanfrancisco", "bosque", "naturaleza"],
    tarde: ["sanfrancisco", "desierto", "naturaleza", "montanas"],
    noche: ["sf-noche", "ciudad", "mar"],
  },
};

const CLAVE_ESTILO = "main.fondo";
const CLAVE_ESCENA = "main.escena";
const avisar = new Set<() => void>();

function leerEstilo(): Estilo {
  const v = localStorage.getItem(CLAVE_ESTILO);
  return v === "montanas" || v === "todos" ? v : "sanfrancisco";
}

/** El estilo de fondo elegido. San Francisco si nunca se eligió otro. */
export function useEstilo(): [Estilo, (e: Estilo) => void] {
  const estilo = useSyncExternalStore(
    (cb) => {
      avisar.add(cb);
      return () => avisar.delete(cb);
    },
    leerEstilo,
    () => "sanfrancisco" as Estilo,
  );
  function elegir(e: Estilo) {
    localStorage.setItem(CLAVE_ESTILO, e);
    sessionStorage.removeItem(CLAVE_ESCENA);
    avisar.forEach((cb) => cb());
  }
  return [estilo, elegir];
}

/** Las escenas posibles para esta hora, según el estilo elegido. */
export function escenasPara(estilo: Estilo, franja: Franja): Escena[] {
  return ESCENAS[estilo][franja];
}

/** El inicio avisa qué escena está mostrando, para que las otras pantallas usen la misma. */
export function recordarEscena(e: Escena) {
  try {
    sessionStorage.setItem(CLAVE_ESCENA, e);
  } catch {}
}

function escenaRecordada(estilo: Estilo): Escena {
  const posibles = escenasPara(estilo, franjaDe(new Date().getHours()));
  const guardada = sessionStorage.getItem(CLAVE_ESCENA) as Escena | null;
  return guardada && (Object.values(ESCENAS[estilo]).flat() as string[]).includes(guardada) ? guardada : posibles[0];
}

const cache = new Map<Escena, string>();

/**
 * Se inserta el SVG en la página (no como <img>) para poder pausar sus
 * animaciones cuando el fondo queda difuminado detrás de los datos.
 * Los archivos son nuestros, de /public/fondos.
 */
function useSvg(escena: Escena | null) {
  const [, setCargadas] = useState(0);
  useEffect(() => {
    if (!escena || cache.has(escena)) return;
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
  return escena ? (cache.get(escena) ?? null) : null;
}

function Escenario({ escena, filtro, escala, quieto }: { escena: Escena | null; filtro: string; escala: number; quieto: boolean }) {
  const svg = useSvg(escena);
  return (
    <div
      className={`absolute inset-0 transition-[filter,transform] duration-[1300ms] ${quieto ? "quieto" : ""}`}
      style={{ filter: filtro, transform: `scale(${escala})` }}
    >
      {svg && (
        <div key={escena} className="escena absolute inset-0 [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
      )}
    </div>
  );
}

type Modo = "nitido" | "borroso" | "brillo" | "suave";
type Pedido = { modo: Modo; escena: Escena | null };

const ContextoFondo = createContext<((p: Pedido) => void) | null>(null);

const MODOS: Record<Modo, { filtro: string; escala: number; velo: number; quieto: boolean }> = {
  // La entrada: la escena nítida y animada.
  nitido: { filtro: "none", escala: 1, velo: 0, quieto: false },
  // Detrás de los datos, apenas desenfocada: se reconoce la ciudad y el texto se lee.
  borroso: { filtro: "blur(3px) saturate(1.3)", escala: 1.06, velo: 0.5, quieto: true },
  // "Uno menos": se ilumina un momento.
  brillo: { filtro: "blur(8px) brightness(1.15) saturate(1.2)", escala: 1.06, velo: 0.15, quieto: true },
  // Pantallas con listas: un poco más oscura.
  suave: { filtro: "blur(3px) saturate(1.3)", escala: 1.06, velo: 0.58, quieto: true },
};

/**
 * Un solo fondo para toda la app (va en el layout): al navegar no se vuelve a
 * cargar ni a dibujar la escena, solo cambia el modo con una transición.
 * Cada pantalla pide el suyo con `useFondo`.
 * Abajo, en las pantallas con listas, se funde al color base: en iOS 26 el
 * iPhone deja la app instalada más corta que la pantalla y dibuja él mismo una
 * franja negra abajo (error de WebKit 301994), que no se puede pintar desde la
 * página. Así no se nota el corte.
 */
export function FondoApp({ children }: { children: ReactNode }) {
  const [estilo] = useEstilo();
  const [pedido, setPedido] = useState<Pedido>({ modo: "suave", escena: null });
  // La escena que se ve: la que pide el inicio o, en las otras pantallas, la
  // última que se mostró (así al navegar no parpadea).
  const [actual, setActual] = useState<Escena | null>(null);
  useEffect(() => {
    if (pedido.escena) recordarEscena(pedido.escena);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setActual((a) => pedido.escena ?? a ?? escenaRecordada(estilo));
  }, [estilo, pedido.escena]);
  const escena = pedido.escena ?? actual;
  const m = MODOS[pedido.modo];
  return (
    <ContextoFondo.Provider value={setPedido}>
      <div className="fondo-completo overflow-hidden" aria-hidden="true">
        <Escenario escena={escena} filtro={m.filtro} escala={m.escala} quieto={m.quieto} />
        <div className="absolute inset-0 bg-fondo transition-opacity duration-[1300ms]" style={{ opacity: m.velo }} />
        <Grano />
        {/* En la entrada, la escena nítida se oscurece un poco abajo para leer los textos chicos y los botones. */}
        <div
          className="absolute inset-x-0 top-0 transition-opacity duration-700"
          style={{
            height: "var(--alto, 100dvh)",
            opacity: pedido.modo === "nitido" ? 1 : 0,
            background: "linear-gradient(to bottom, rgba(12,12,13,0) 55%, rgba(12,12,13,.55) 80%, rgba(12,12,13,.7))",
          }}
        />
        <div
          className="absolute inset-x-0 transition-opacity duration-700"
          style={{
            top: "calc(var(--alto, 100dvh) - 220px)",
            height: 340,
            opacity: pedido.modo === "suave" ? 1 : 0,
            background: "linear-gradient(to bottom, rgba(12,12,13,0), rgba(12,12,13,.85) 150px, #0c0c0d 220px)",
          }}
        />
      </div>
      {children}
    </ContextoFondo.Provider>
  );
}

/** Pide el modo del fondo (y la escena, en el inicio) mientras la pantalla está abierta. */
export function useFondo(modo: Modo, escena: Escena | null = null) {
  const pedir = useContext(ContextoFondo);
  useEffect(() => {
    pedir?.({ modo, escena });
  }, [pedir, modo, escena]);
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