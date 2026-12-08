import { DatosProvider } from "./datos";
import { AvisoDeEstado } from "./estado";

export default function LayoutApp({ children }: { children: React.ReactNode }) {
  return (
    <DatosProvider>
      {children}
      <AvisoDeEstado />
    </DatosProvider>
  );
}
