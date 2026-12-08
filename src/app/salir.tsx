"use client";

import { useRouter } from "next/navigation";
import { supabaseNavegador } from "@/lib/supabase/navegador";

export function BotonSalir() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await supabaseNavegador().auth.signOut();
        router.replace("/entrar");
        router.refresh();
      }}
      className="-my-2 py-2 pl-2 font-mono text-[11px] tracking-[0.16em] text-texto-suave"
    >
      SALIR
    </button>
  );
}
