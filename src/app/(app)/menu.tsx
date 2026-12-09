"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ESTILOS, useEstilo } from "@/componentes/fondo";
import { Chips, Hoja } from "@/componentes/piezas";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { borrarCopias } from "./datos";

// Movimientos, Tarjetas, Calendario y Ahorro están en la barra de abajo.
const SECCIONES = [
  { href: "/ingresos", titulo: "Ingresos y suscripciones", sub: "Lo que entra y lo que se renueva" },
  { href: "/dolar", titulo: "Dólar", sub: "Cotizaciones, conversor y brecha" },
  { href: "/simulador", titulo: "¿Y si lo compro?", sub: "Simulá una compra en cuotas" },
  { href: "/historial", titulo: "Historial de cambios", sub: "Cada alta, cambio y baja, con fecha" },
];

export function BotonMenu() {
  const [abierto, setAbierto] = useState(false);
  const router = useRouter();
  const [estilo, elegirEstilo] = useEstilo();
  async function salir() {
    borrarCopias();
    await supabaseNavegador().auth.signOut();
    router.replace("/entrar");
    router.refresh();
  }
  return (
    <>
      <button aria-label="Menú" onClick={() => setAbierto(true)} className="-my-2 -mr-2 flex h-10 w-10 items-center justify-center">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
          <path d="M4 8h16M4 16h16" />
        </svg>
      </button>
      <Hoja abierta={abierto} titulo="main" onCerrar={() => setAbierto(false)}>
        <nav className="-mt-2 flex flex-col">
          {SECCIONES.map((s) => (
            <Link key={s.href} href={s.href} className="flex flex-col gap-0.5 border-b border-white/[.08] py-3">
              <span className="text-[15px]">{s.titulo}</span>
              <span className="text-xs text-texto-suave">{s.sub}</span>
            </Link>
          ))}
        </nav>
        <div className="flex flex-col gap-2.5">
          <span className="text-[13px] text-texto-suave">Fondo</span>
          <Chips opciones={ESTILOS} valor={estilo} onElegir={elegirEstilo} llenar />
        </div>
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] tracking-[0.12em] text-texto-tenue">main v{process.env.NEXT_PUBLIC_VERSION}</span>
          <button onClick={salir} className="h-10 font-mono text-[11px] tracking-[0.16em] text-texto-suave">
            SALIR
          </button>
        </div>
      </Hoja>
    </>
  );
}
