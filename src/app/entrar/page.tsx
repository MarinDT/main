import type { Metadata } from "next";
import { FormularioEntrar } from "./formulario";

export const metadata: Metadata = { title: "Entrar · main" };

export default function Entrar() {
  return (
    <main
      className="mx-auto flex w-full max-w-[440px] flex-1 flex-col px-7"
      style={{
        paddingTop: "max(36px, env(safe-area-inset-top))",
        paddingBottom: "max(32px, env(safe-area-inset-bottom))",
      }}
    >
      <span className="font-mono text-sm font-medium tracking-[0.24em]">main</span>
      <div className="flex flex-1 flex-col justify-center gap-10">
        <h1 className="aparecer text-[32px] font-light leading-[1.18] tracking-[-0.025em]">
          Tu plata, tus reglas.
          <br />
          <span className="text-texto-suave">Entrá con tu mail.</span>
        </h1>
        <div className="aparecer" style={{ animationDelay: "0.15s" }}>
          <FormularioEntrar />
        </div>
      </div>
    </main>
  );
}
