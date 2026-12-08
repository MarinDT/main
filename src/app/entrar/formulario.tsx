"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseNavegador } from "@/lib/supabase/navegador";

// Entrar con mail y contraseña. El usuario se crea desde el panel de Supabase
// (el registro desde la app está apagado), así que acá solo se inicia sesión.
// Los autocomplete hacen que el iPhone ofrezca la contraseña del llavero con Face ID.

function explicar(mensaje: string): string {
  const m = mensaje.toLowerCase();
  if (m.includes("invalid login credentials")) return "Mail o contraseña incorrectos.";
  if (m.includes("email not confirmed")) return "Ese mail todavía no está confirmado en Supabase.";
  if (m.includes("rate limit") || m.includes("too many")) return "Demasiados intentos seguidos. Esperá un minuto y probá de nuevo.";
  if (m.includes("fetch") || m.includes("network")) return "No hay conexión. Revisá internet y probá de nuevo.";
  return "Algo salió mal. Probá de nuevo en un momento.";
}

export function FormularioEntrar() {
  const router = useRouter();
  const [mail, setMail] = useState("");
  const [clave, setClave] = useState("");
  const [ver, setVer] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setCargando(true);
    setError(null);
    const { error } = await supabaseNavegador().auth.signInWithPassword({
      email: mail.trim(),
      password: clave,
    });
    if (error) {
      setCargando(false);
      return setError(explicar(error.message));
    }
    router.replace("/");
    router.refresh();
  }

  const campo =
    "h-14 w-full border-0 border-b border-linea bg-transparent text-lg text-texto outline-none focus:border-acento caret-acento";

  return (
    <form onSubmit={entrar} className="flex flex-col gap-6">
      <label className="flex flex-col gap-2">
        <span className="text-[13px] text-texto-suave">Mail</span>
        <input
          id="entrar-mail"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          required
          value={mail}
          onChange={(e) => setMail(e.target.value)}
          className={campo}
        />
      </label>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <label htmlFor="entrar-clave" className="text-[13px] text-texto-suave">
            Contraseña
          </label>
          <button
            type="button"
            onClick={() => setVer(!ver)}
            aria-pressed={ver}
            aria-controls="entrar-clave"
            className="-my-2 py-2 pl-3 text-[13px] text-texto-suave"
          >
            {ver ? "Ocultar" : "Mostrar"}
          </button>
        </div>
        <input
          id="entrar-clave"
          name="password"
          type={ver ? "text" : "password"}
          autoComplete="current-password"
          required
          value={clave}
          onChange={(e) => setClave(e.target.value)}
          className={campo}
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-[#e8957a]">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={cargando || !mail.includes("@") || clave.length === 0}
        className="h-[52px] w-full rounded-full bg-texto text-[15px] font-medium text-fondo transition-opacity disabled:opacity-40"
      >
        {cargando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
