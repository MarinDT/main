import { Suspense } from "react";
import { FondoApp } from "@/componentes/fondo";
import { Barra, ProveedorBarra } from "./barra";
import { DatosProvider } from "./datos";
import { AvisoDeEstado } from "./estado";

export default function LayoutApp({ children }: { children: React.ReactNode }) {
  return (
    <DatosProvider>
      <ProveedorBarra>
        <FondoApp>{children}</FondoApp>
        {/* La barra lee la dirección para marcar la sección: en /tarjetas/[id] se conoce recién al abrirla. */}
        <Suspense fallback={null}>
          <Barra />
        </Suspense>
      </ProveedorBarra>
      <AvisoDeEstado />
    </DatosProvider>
  );
}
