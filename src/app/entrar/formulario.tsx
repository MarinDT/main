"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseNavegador } from "@/lib/supabase/navegador";

type Paso = "mail" | "codigo";

// Traduce los errores de Supabase a algo que se entienda.
function explicar(mensaje: string): string {
  const m = mensaje.toLowerCase();
  if (m.includes("signups not allowed") || m.includes("signup is disabled")) return "Este main es privado. Ese mail no tiene acceso.";
  if (m.includes("rate limit") || m.includes("security purposes")) return "Pediste muchos códigos seguidos. Esperá un minuto y probá de nuevo.";
  if (m.includes("expired") || m.includes("invalid")) return "El código no es válido o ya venció. Pedí uno nuevo.";
  if (m.includes("fetch")) return "No hay conexión. Revisá internet y probá de nuevo.";
  return "Algo salió mal. Probá de nuevo en un momento.";
}

export function FormularioEntrar() {
  const router = useRouter();
  const [paso, setPaso] = useState<Paso>("mail");
  const [mail, setMail] = useState("");
  const [codigo, setCodigo] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pedirCodigo(e: React.FormEvent) {
    e.preventDefault();
    setCargando(true);
    setError(null);
    const { error } = await supabaseNavegador().auth.signInWithOtp({
      email: mail.trim(),
      options: { shouldCreateUser: true },
    });
    setCargando(false);
    if (error) return setError(explicar(error.message));
    setPaso("codigo");
  }

  async function verificar(e: React.FormEvent) {
    e.preventDefault();
    setCargando(true);
    setError(null);
    const { error } = await supabaseNavegador().auth.verifyOtp({
      email: mail.trim(),
      token: codigo.trim(),
      type: "email",
    });
    if (error) {
      setCargando(false);
      return setError(explicar(error.message));
    }
    router.replace("/");
    router.refresh();
  }

  const campo =
    "h-14 w-full border-0 border-b border-linea bg-transparent text-texto outline-none focus:border-acento caret-acento";
  const boton =
    "h-[52px] w-full rounded-full bg-texto text-[15px] font-medium text-fondo transition-opacity disabled:opacity-40";

  if (paso === "mail") {
    return (
      <form onSubmit={pedirCodigo} className="flex flex-col gap-6">
        <label className="flex flex-col gap-2">
          <span className="text-[13px] text-texto-suave">Tu mail</span>
          <input
            id="entrar-mail"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            value={mail}
            onChange={(e) => setMail(e.target.value)}
            className={`${campo} text-lg`}
          />
        </label>
        {error && <p role="alert" className="text-sm text-[#e8957a]">{error}</p>}
        <button type="submit" disabled={cargando || !mail.includes("@")} className={boton}>
          {cargando ? "Enviando…" : "Mandame un código"}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={verificar} className="flex flex-col gap-6">
      <p className="text-[15px] leading-relaxed text-texto-suave">
        Te mandamos un código a <span className="text-texto">{mail.trim()}</span>. Puede tardar un minuto; revisá también spam.
      </p>
      <label className="flex flex-col gap-2">
        <span className="text-[13px] text-texto-suave">Código</span>
        <input
          id="entrar-codigo"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6,10}"
          required
          value={codigo}
          onChange={(e) => setCodigo(e.target.value.replace(/\D/g, "").slice(0, 10))}
          className={`${campo} font-mono text-[32px] tracking-[0.3em]`}
        />
      </label>
      {error && <p role="alert" className="text-sm text-[#e8957a]">{error}</p>}
      <button type="submit" disabled={cargando || codigo.length < 6} className={boton}>
        {cargando ? "Entrando…" : "Entrar"}
      </button>
      <button
        type="button"
        onClick={() => {
          setPaso("mail");
          setCodigo("");
          setError(null);
        }}
        className="h-11 text-sm text-texto-suave"
      >
        Usar otro mail o pedir otro código
      </button>
    </form>
  );
}
