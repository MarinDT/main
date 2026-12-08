"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Hoja } from "@/componentes/piezas";
import { supabaseNavegador } from "@/lib/supabase/navegador";

const SECCIONES = [
  { href: "/movimientos", titulo: "Movimientos", sub: "Todo lo que cargaste, mes por mes" },
  { href: "/tarjetas", titulo: "Tarjetas y cuentas", sub: "Cierres, vencimientos y cuentas" },
  { href: "/ingresos", titulo: "Ingresos y suscripciones", sub: "Lo que entra y lo que se renueva" },
  { href: "/objetivos", titulo: "Objetivos", sub: "Lo que estás juntando" },
  { href: "/simulador", titulo: "¿Y si lo compro?", sub: "Simulá una compra en cuotas" },
  { href: "/calendario", titulo: "Calendario", sub: "Tus vencimientos en el iPhone o Google" },
  { href: "/historial", titulo: "Historial de cambios", sub: "Cada alta, cambio y baja, con fecha" },
];

export function BotonMenu() {
  const [abierto, setAbierto] = useState(false);
  const router = useRouter();
  async function salir() {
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
