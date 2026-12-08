import type { Cuenta } from "@/lib/modelo";
import { resumenDeCompraHoy } from "./regla";

/** Línea del mes de una tarjeta: dónde cae el cierre, el vencimiento y hoy. */
export function LineaDeTarjeta({ t, hoy }: { t: Cuenta; hoy: string }) {
  const r = resumenDeCompraHoy(t, hoy);
  const cierre = r ? Number(r.cierre.slice(8, 10)) : t.diaCierre!;
  const pos = (d: number) => `${(((d - 1) / 30) * 100).toFixed(1)}%`;
  const etiqueta = (d: number) => `${Math.min(88, Math.max(9, ((d - 1) / 30) * 100)).toFixed(1)}%`;
  return (
    <span className="relative block h-11 w-full" aria-label={`Cierra el ${cierre}, vence el ${t.diaVencimiento}`} role="img">
      <span className="absolute top-0 -translate-x-1/2 whitespace-nowrap font-mono text-[10px] text-acento" style={{ left: etiqueta(cierre) }}>
        cierra {cierre}
      </span>
      <span className="absolute inset-x-0 top-[21px] h-px bg-texto/22" />
      <span className="absolute top-[14px] h-[15px] w-px bg-texto" style={{ left: pos(Number(hoy.slice(8, 10))) }} />
      <span className="absolute top-4 -ml-[5.5px] h-[11px] w-[11px] rounded-full border-[1.5px] border-acento bg-fondo" style={{ left: pos(cierre) }} />
      <span className="absolute top-4 -ml-[5.5px] h-[11px] w-[11px] rounded-full bg-acento" style={{ left: pos(t.diaVencimiento!) }} />
      <span className="absolute top-[31px] -translate-x-1/2 whitespace-nowrap font-mono text-[10px] text-[#D6D1C7]" style={{ left: etiqueta(t.diaVencimiento!) }}>
        vence {t.diaVencimiento}
      </span>
    </span>
  );
}
