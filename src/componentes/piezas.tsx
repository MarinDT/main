"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useFondo } from "./fondo";

// Piezas comunes del diseño: hoja que sube, aviso, interruptor, chips,
// botón de + y −, y el armazón de las pantallas secundarias.

// ---------- "Atrás" cierra la hoja ----------
// En Android (botón o gesto de volver) y en la compu (flecha del navegador),
// volver con una hoja abierta tiene que cerrar la hoja, no irse de la
// pantalla y perder lo que se estaba cargando. Al abrir se suma una entrada al
// historial con la misma dirección; volver la saca y cierra la hoja. Si la hoja
// se cierra de otra forma (Guardar, la cruz, tocar afuera), se saca la entrada.

let secuencia = 0;
let atrasPendiente: ReturnType<typeof setTimeout> | null = null;
let saliendo = false;

/**
 * Para un link adentro de una hoja (el menú): se va a otra pantalla
 * reemplazando la entrada de la hoja (usar con `<Link replace>`), así después
 * "Atrás" vuelve directo a la pantalla de antes.
 */
export function salirDeLaHoja() {
  saliendo = true;
}

function useAtrasCierra(abierta: boolean, onCerrar: () => void) {
  const cerrar = useRef(onCerrar);
  useEffect(() => {
    cerrar.current = onCerrar;
  });
  useEffect(() => {
    if (!abierta) return;
    const id = ++secuencia;
    // Si otra hoja recién se cerró y todavía no sacó su entrada, se reusa
    // (pasa al cambiar de una hoja a otra, y con el doble montaje de desarrollo).
    if (atrasPendiente) {
      clearTimeout(atrasPendiente);
      atrasPendiente = null;
      window.history.replaceState({ __hoja: id }, "");
    } else {
      window.history.pushState({ __hoja: id }, "");
    }
    let porAtras = false;
    const alVolver = () => {
      if ((window.history.state as { __hoja?: number } | null)?.__hoja === id) return;
      porAtras = true;
      cerrar.current();
    };
    window.addEventListener("popstate", alVolver);
    return () => {
      window.removeEventListener("popstate", alVolver);
      if (porAtras) return;
      if (saliendo) {
        saliendo = false;
        return;
      }
      atrasPendiente = setTimeout(() => {
        atrasPendiente = null;
        if ((window.history.state as { __hoja?: number } | null)?.__hoja === id) window.history.back();
      }, 0);
    };
  }, [abierta]);
}

export function Hoja({ abierta, onCerrar, titulo, extra, children }: {
  abierta: boolean;
  onCerrar: () => void;
  titulo: string;
  extra?: ReactNode;
  children: ReactNode;
}) {
  useAtrasCierra(abierta, onCerrar);
  useEffect(() => {
    if (!abierta) return;
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", tecla);
    // Mientras la hoja está abierta, la pantalla de atrás no se mueve.
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", tecla);
      document.body.style.overflow = antes;
    };
  }, [abierta, onCerrar]);
  if (!abierta || typeof document === "undefined") return null;
  // Se dibuja directo en <body>: si quedara adentro de algo animado o con
  // desenfoque, el iPhone la ubicaría ahí (arriba) y no sobre la pantalla.
  return createPortal(
    <div className="pantalla-completa z-40">
      <button aria-label="Cerrar" onClick={onCerrar} className="cubrir absolute inset-0 w-full cursor-default bg-black/50" />
      <div
        role="dialog"
        aria-label={titulo}
        className="hoja absolute inset-x-0 bottom-0 mx-auto flex max-h-[88%] max-w-[440px] flex-col gap-5 overflow-y-auto [&>*]:flex-none overscroll-contain rounded-t-3xl border-t border-white/10 px-6 pt-3.5"
        style={{
          // Abajo se oscurece hasta el color base: así la franja negra que
          // dibuja el iPhone debajo (iOS 26) no corta la hoja gris.
          background: "linear-gradient(to bottom, rgba(22,22,21,.86) calc(100% - 110px), rgba(12,12,13,.98))",
          backdropFilter: "blur(24px)",
          WebkitBackdropFilter: "blur(24px)",
          paddingBottom: "max(28px, env(safe-area-inset-bottom))",
        }}
      >
        <div className="h-1 w-10 flex-none self-center rounded-full bg-texto/25" />
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[22px] font-normal tracking-[-0.02em]">{titulo}</h2>
          {extra}
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** Botón de borrar para el encabezado de una hoja: a la vista, con tacho y texto. */
export function BotonBorrar({ onClick, deshabilitado = false }: { onClick: () => void; deshabilitado?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={deshabilitado}
      className="flex h-9 flex-none items-center gap-1.5 rounded-full border border-[#E8957A]/45 px-3 text-[13px] text-[#E8957A] disabled:opacity-50"
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
      </svg>
      Borrar
    </button>
  );
}

type Deshacer = () => Promise<string | null>;

/**
 * Aviso corto abajo de la pantalla. `decir(texto)` lo muestra 2,7 s.
 * Con `deshacer`, suma un botón Deshacer y queda 6 s: todo lo que se guarda
 * o se borra se puede volver atrás con un toque.
 */
export function useAviso() {
  const [aviso, setAviso] = useState<{ texto: string; n: number; deshacer?: Deshacer } | null>(null);
  const [deshaciendo, setDeshaciendo] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const decir = useCallback((texto: string, deshacer?: Deshacer) => {
    clearTimeout(t.current);
    setAviso((a) => ({ texto, n: (a?.n ?? 0) + 1, deshacer }));
    t.current = setTimeout(() => setAviso(null), deshacer ? 6000 : 2700);
  }, []);
  useEffect(() => () => clearTimeout(t.current), []);

  async function alDeshacer() {
    if (!aviso?.deshacer || deshaciendo) return;
    setDeshaciendo(true);
    const err = await aviso.deshacer();
    setDeshaciendo(false);
    decir(err ?? "Listo, quedó como estaba.");
  }

  const nodo = aviso ? createPortal(
    <div
      key={aviso.n}
      role="status"
      className="aviso fixed left-1/2 z-50 flex w-max max-w-[340px] items-center gap-3 rounded-[20px] border border-white/12 py-2.5 pl-4 text-[13px]"
      style={{
        paddingRight: aviso.deshacer ? 8 : 16,
        bottom: "calc(max(10px, env(safe-area-inset-bottom)) + 84px)",
        background: "rgba(22,22,21,.94)",
        backdropFilter: "blur(16px)",
        WebkitBackdropFilter: "blur(16px)",
      }}
    >
      <span className={aviso.deshacer ? "" : "w-full text-center"}>{aviso.texto}</span>
      {aviso.deshacer && (
        <button onClick={alDeshacer} disabled={deshaciendo} className="-my-1 h-8 flex-none rounded-full bg-texto px-3.5 text-xs font-medium text-fondo disabled:opacity-50">
          {deshaciendo ? "…" : "Deshacer"}
        </button>
      )}
    </div>,
    document.body,
  ) : null;
  return { decir, aviso: nodo };
}

export function Interruptor({ prendido, onCambiar, children, sub }: {
  prendido: boolean;
  onCambiar: (v: boolean) => void;
  children: ReactNode;
  sub?: ReactNode;
}) {
  return (
    <button
      role="switch"
      aria-checked={prendido}
      onClick={() => onCambiar(!prendido)}
      className="flex min-h-11 w-full items-center justify-between gap-4 py-1 text-left text-[15px]"
    >
      <span className="flex flex-col gap-0.5">
        <span>{children}</span>
        {sub && <span className="text-xs text-texto-suave">{sub}</span>}
      </span>
      <span
        className="relative h-[26px] w-11 flex-none rounded-full transition-colors"
        style={{ background: prendido ? "var(--acento)" : "rgba(237,233,225,.2)" }}
      >
        <span
          className="absolute top-[3px] h-5 w-5 rounded-full bg-fondo transition-[left] duration-200"
          style={{ left: prendido ? 21 : 3 }}
        />
      </span>
    </button>
  );
}

export function Chips<T extends string | number>({ opciones, valor, onElegir, acento = false, mono = false, llenar = false }: {
  opciones: { valor: T; texto: string }[];
  valor: T;
  onElegir: (v: T) => void;
  acento?: boolean;
  mono?: boolean;
  llenar?: boolean;
}) {
  return (
    <div className={`flex gap-2 ${llenar ? "" : "flex-wrap"}`}>
      {opciones.map((o) => {
        const on = o.valor === valor;
        return (
          <button
            key={String(o.valor)}
            aria-pressed={on}
            onClick={() => onElegir(o.valor)}
            className={`h-9 whitespace-nowrap rounded-full border text-[13px] transition-colors ${llenar ? "min-w-0 flex-1 px-2" : "px-3.5"} ${mono ? "font-mono" : ""}`}
            style={
              on
                ? { background: acento ? "var(--acento)" : "var(--texto)", borderColor: acento ? "var(--acento)" : "var(--texto)", color: "var(--fondo)" }
                : { background: "transparent", borderColor: "rgba(237,233,225,.22)", color: "var(--texto)" }
            }
          >
            {o.texto}
          </button>
        );
      })}
    </div>
  );
}

/** Selector chico de moneda: ARS / USD. */
export function SelectorMoneda({ valor, onElegir }: { valor: "ARS" | "USD"; onElegir: (m: "ARS" | "USD") => void }) {
  return (
    <div className="flex rounded-full border border-texto/20 p-[3px]">
      {(["ARS", "USD"] as const).map((m) => (
        <button
          key={m}
          aria-pressed={valor === m}
          onClick={() => onElegir(m)}
          className="h-[30px] rounded-full px-3 text-xs"
          style={valor === m ? { background: "var(--texto)", color: "var(--fondo)" } : { color: "var(--texto-suave)" }}
        >
          {m}
        </button>
      ))}
    </div>
  );
}

export function Paso({ valor, onCambiar, min = 1, max = 31, etiqueta, acento = false }: {
  valor: number;
  onCambiar: (v: number) => void;
  min?: number;
  max?: number;
  etiqueta: string;
  acento?: boolean;
}) {
  const boton = "h-9 w-9 rounded-full border border-texto/22 text-lg";
  return (
    <div className="flex items-center gap-0.5">
      <button aria-label={`${etiqueta}: uno menos`} className={boton} onClick={() => onCambiar(Math.max(min, valor - 1))}>−</button>
      <span className="w-10 text-center font-mono text-base" style={acento ? { color: "var(--acento)" } : undefined} aria-live="polite">
        {valor}
      </span>
      <button aria-label={`${etiqueta}: uno más`} className={boton} onClick={() => onCambiar(Math.min(max, valor + 1))}>+</button>
    </div>
  );
}

export function Boton({ children, onClick, tipo = "principal", deshabilitado = false, className = "" }: {
  children: ReactNode;
  onClick?: () => void;
  tipo?: "principal" | "secundario" | "acento";
  deshabilitado?: boolean;
  className?: string;
}) {
  const estilos = {
    principal: "bg-texto text-fondo font-medium",
    secundario: "border border-texto/25 bg-fondo/40 text-texto",
    acento: "border border-acento text-acento",
  }[tipo];
  return (
    <button onClick={onClick} disabled={deshabilitado} className={`h-[52px] rounded-full px-6 text-[15px] disabled:opacity-50 ${estilos} ${className}`}>
      {children}
    </button>
  );
}

export function Campo({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] text-texto-suave">{etiqueta}</span>
      {children}
    </label>
  );
}

export const estiloInput = "h-[46px] border-0 border-b border-texto/22 bg-transparent p-0 text-[17px] text-texto placeholder:text-[#6F6B64] focus:border-acento focus:outline-none";

export function Rotulo({ children, derecha }: { children: ReactNode; derecha?: ReactNode }) {
  return (
    <div className="flex justify-between font-mono text-[11px] tracking-[0.16em] text-texto-suave">
      <span>{children}</span>
      {derecha && <span>{derecha}</span>}
    </div>
  );
}

export function Tarjeta({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-[18px] border border-white/10 ${className}`}
      style={{ background: "rgba(22,22,21,.6)", backdropFilter: "blur(16px)", WebkitBackdropFilter: "blur(16px)" }}
    >
      {children}
    </div>
  );
}

/** Armazón de las pantallas secundarias: volver, fecha, título y bajada. */
export function Pantalla({ titulo, bajada, fecha, volver, accion, children }: {
  titulo: string;
  bajada?: ReactNode;
  fecha?: string;
  volver?: { href: string; texto: string };
  /** Botón chico a la derecha del título (por ejemplo, Editar). */
  accion?: ReactNode;
  children: ReactNode;
}) {
  useFondo("suave");
  return (
    <>
      <main
        className="relative mx-auto flex w-full max-w-[440px] flex-col gap-[22px] px-6"
        // Abajo deja lugar para la barra de secciones.
        style={{ paddingTop: "max(32px, env(safe-area-inset-top))", paddingBottom: "calc(max(16px, env(safe-area-inset-bottom)) + 108px)" }}
      >
        {(volver || fecha) && (
          <div className="aparecer flex min-h-6 items-center justify-between">
            {volver ? (
              <Link href={volver.href} className="-my-2 flex items-center gap-1 py-2 pr-2 text-sm">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M15 6l-6 6 6 6" />
                </svg>
                {volver.texto}
              </Link>
            ) : (
              <span />
            )}
            {fecha && <span className="font-mono text-[11px] tracking-[0.16em] text-texto-suave">{fecha}</span>}
          </div>
        )}
        <div className="aparecer flex items-end justify-between gap-3" style={{ animationDelay: ".05s" }}>
          <div className="flex min-w-0 flex-col gap-1.5">
            <h1 className="text-[30px] font-light leading-[1.1] tracking-[-0.025em]">{titulo}</h1>
            {bajada && <p className="text-sm text-texto-suave">{bajada}</p>}
          </div>
          {accion}
        </div>
        {children}
      </main>
    </>
  );
}

/** Número que sube de `desde` a `hasta` en ~1,3 s (o directo si se pide menos movimiento). */
export function useContador(hasta: number, demora = 0, desde = 0) {
  const [valor, setValor] = useState(desde);
  const previo = useRef(desde);
  useEffect(() => {
    const inicio = previo.current;
    previo.current = hasta;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const r = requestAnimationFrame(() => setValor(hasta));
      return () => cancelAnimationFrame(r);
    }
    let raf = 0;
    const t = setTimeout(() => {
      const t0 = performance.now();
      const paso = () => {
        const p = Math.min(1, (performance.now() - t0) / 1300);
        setValor(Math.round(inicio + (hasta - inicio) * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(paso);
      };
      raf = requestAnimationFrame(paso);
    }, demora * 1000);
    return () => {
      clearTimeout(t);
      cancelAnimationFrame(raf);
    };
  }, [hasta, demora]);
  return valor;
}
