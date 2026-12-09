"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ESTILOS, useEstilo } from "@/componentes/fondo";
import { Boton, Campo, Chips, Hoja, estiloInput, salirDeLaHoja, useAviso } from "@/componentes/piezas";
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
  const [cambiando, setCambiando] = useState(false);
  const [mail, setMail] = useState<string | null>(null);
  const { decir, aviso } = useAviso();
  useEffect(() => {
    if (!abierto || mail) return;
    supabaseNavegador()
      .auth.getUser()
      .then(({ data }) => setMail(data.user?.email ?? null))
      .catch(() => {});
  }, [abierto, mail]);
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
            <Link
              key={s.href}
              href={s.href}
              replace
              onClick={() => {
                salirDeLaHoja();
                setAbierto(false);
              }}
              className="flex flex-col gap-0.5 border-b border-white/[.08] py-3">
              <span className="text-[15px]">{s.titulo}</span>
              <span className="text-xs text-texto-suave">{s.sub}</span>
            </Link>
          ))}
        </nav>
        <div className="flex flex-col gap-2.5">
          <span className="text-[13px] text-texto-suave">Fondo</span>
          <Chips opciones={ESTILOS} valor={estilo} onElegir={elegirEstilo} llenar />
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-white/[.08] pt-4">
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-[13px] text-texto-suave">Tu cuenta</span>
            {mail && <span className="truncate text-xs text-texto-tenue">{mail}</span>}
          </span>
          <button
            onClick={() => {
              setAbierto(false);
              setCambiando(true);
            }}
            className="h-9 flex-none rounded-full border border-texto/25 px-3.5 text-[13px]"
          >
            Cambiar contraseña
          </button>
        </div>
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] tracking-[0.12em] text-texto-tenue">main v{process.env.NEXT_PUBLIC_VERSION}</span>
          <button onClick={salir} className="h-10 font-mono text-[11px] tracking-[0.16em] text-texto-suave">
            SALIR
          </button>
        </div>
      </Hoja>
      {cambiando && <HojaContrasena onCerrar={() => setCambiando(false)} onListo={() => decir("Listo: tu contraseña nueva ya funciona.")} />}
      {aviso}
    </>
  );
}

/** Cada persona cambia su contraseña (la primera se la da quien crea el usuario en Supabase). */
function HojaContrasena({ onCerrar, onListo }: { onCerrar: () => void; onListo: () => void }) {
  const [nueva, setNueva] = useState("");
  const [otra, setOtra] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  async function guardar() {
    if (nueva.length < 8) return setError("Que tenga al menos 8 caracteres.");
    if (nueva !== otra) return setError("Las dos no coinciden.");
    setGuardando(true);
    setError(null);
    const { error } = await supabaseNavegador().auth.updateUser({ password: nueva });
    setGuardando(false);
    if (error) {
      const m = error.message.toLowerCase();
      return setError(
        m.includes("different")
          ? "Tiene que ser distinta de la que tenés."
          : m.includes("weak") || m.includes("characters")
            ? "Es muy fácil de adivinar: sumale letras, números o símbolos."
            : "No se pudo cambiar. Revisá la conexión y probá de nuevo.",
      );
    }
    onListo();
    onCerrar();
  }
  return (
    <Hoja abierta onCerrar={onCerrar} titulo="Cambiar contraseña">
      <Campo etiqueta="Contraseña nueva">
        <input type="password" autoComplete="new-password" value={nueva} onChange={(e) => setNueva(e.target.value)} className={estiloInput} />
      </Campo>
      <Campo etiqueta="Repetila">
        <input
          type="password"
          autoComplete="new-password"
          value={otra}
          onChange={(e) => setOtra(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && guardar()}
          className={estiloInput}
        />
      </Campo>
      <span className="text-xs leading-relaxed text-texto-suave">Al menos 8 caracteres. Sigue abierta la sesión en este dispositivo.</span>
      {error && <span className="text-sm text-[#E8957A]">{error}</span>}
      <Boton onClick={guardar} deshabilitado={guardando || !nueva || !otra}>
        {guardando ? "Guardando…" : "Guardar contraseña"}
      </Boton>
    </Hoja>
  );
}
