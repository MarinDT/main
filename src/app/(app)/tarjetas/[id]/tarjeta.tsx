"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Pantalla, Rotulo, Tarjeta, useAviso } from "@/componentes/piezas";
import { mesDe } from "@/lib/cuotas";
import { DIAS_CORTOS, diaDeSemana, diaMes, mesCorto, nombreMes } from "@/lib/fechas";
import { formatear } from "@/lib/plata";
import { comprasEnCuotas, proximoPago } from "@/lib/resumen";
import type { Gasto } from "@/lib/modelo";
import { useDatos } from "../../datos";
import { HojaGasto } from "../../hoja-gasto";
import { useNumeros } from "../../numeros";
import { CLAVE_AVISO, HojaCuenta } from "../hoja-cuenta";
import { LineaDeTarjeta } from "../linea";
import { resumenDeCompraHoy } from "../regla";

const volver = { href: "/tarjetas", texto: "Tarjetas" };

/** Página de una tarjeta: qué pagás en el próximo vencimiento y qué tenés en cuotas. */
export function PaginaTarjeta() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { datos, hoy, listo } = useDatos();
  const numeros = useNumeros();
  const { decir, aviso } = useAviso();
  const [editando, setEditando] = useState(false);
  const [gasto, setGasto] = useState<Gasto | null>(null);
  const t = datos.cuentas.find((c) => c.id === id && c.tipo === "tarjeta");

  if (!listo) return <Pantalla titulo="" volver={volver}>{null}</Pantalla>;
  if (!t) {
    return (
      <Pantalla titulo="No está" volver={volver}>
        <p className="text-[15px] text-texto-suave">No encontré esa tarjeta. Puede que se haya borrado.</p>
        <Link href="/tarjetas" className="text-sm text-acento">
          Ver tus tarjetas
        </Link>
      </Pantalla>
    );
  }

  const cuotas = numeros?.cuotas ?? [];
  const pago = proximoPago(datos, cuotas, t, hoy);
  const compras = comprasEnCuotas(datos, cuotas, t.id, hoy);
  const hoyEntra = resumenDeCompraHoy(t, hoy);
  const montos = pago ? (["ARS", "USD"] as const).filter((m) => pago.total[m] > 0) : [];
  const falta = { ARS: 0, USD: 0 };
  for (const c of compras) falta[c.gasto.moneda] += c.queda;
  const fechaLarga = (f: string) => `${DIAS_CORTOS[diaDeSemana(f)]} ${Number(f.slice(8, 10))} ${mesCorto(mesDe(f))}`;

  return (
    <Pantalla
      titulo={t.nombre}
      bajada={[t.ultimos4 ? `···· ${t.ultimos4}` : null, t.archivada ? "archivada" : null].filter(Boolean).join(" · ") || undefined}
      volver={volver}
      accion={
        <button onClick={() => setEditando(true)} className="h-9 flex-none rounded-full border border-texto/25 bg-fondo/40 px-4 text-[13px]">
          Editar
        </button>
      }
    >
      <Tarjeta className="aparecer flex flex-col gap-4 px-[18px] pb-4 pt-[18px]">
        {pago ? (
          <div className="flex flex-col gap-1">
            <Rotulo>{pago.vencido ? "VENCIÓ Y NO ESTÁ MARCADO PAGADO" : "PRÓXIMO VENCIMIENTO"}</Rotulo>
            <div className="flex items-baseline justify-between gap-3">
              <span className={`text-[22px] font-light ${pago.vencido ? "text-[#E8957A]" : ""}`}>{fechaLarga(pago.resumen.vencimiento)}</span>
              <span className="flex flex-col items-end font-mono text-[22px] font-medium">
                {montos.length === 0 ? <span className="text-base font-normal text-texto-tenue">nada por pagar</span> : montos.map((m) => <span key={m}>{formatear(pago.total[m], m)}</span>)}
              </span>
            </div>
            <span className="text-[13px] leading-relaxed text-texto-suave">
              {pago.resumen.cierre >= hoy
                ? `Cierra el ${diaMes(pago.resumen.cierre)}: hasta ese día se le puede sumar algo más.`
                : `Cerró el ${diaMes(pago.resumen.cierre)}. Ese es el total.`}
            </span>
          </div>
        ) : null}
        <LineaDeTarjeta t={t} hoy={hoy} />
        {hoyEntra && (
          <span className="text-[13px] leading-relaxed text-acento">
            Lo que compres hoy lo pagás el {diaMes(hoyEntra.vencimiento)}
            {mesDe(hoyEntra.vencimiento) !== mesDe(hoy) ? ` (en ${nombreMes(mesDe(hoyEntra.vencimiento))})` : ""}.
          </span>
        )}
      </Tarjeta>

      <div className="aparecer flex flex-col" style={{ animationDelay: ".12s" }}>
        <Rotulo derecha={(["ARS", "USD"] as const).filter((m) => falta[m] > 0).map((m) => `faltan ${formatear(falta[m], m)}`).join(" · ") || undefined}>EN CUOTAS</Rotulo>
        {compras.length === 0 && <span className="py-3 text-sm text-texto-suave">No tenés compras en cuotas con esta tarjeta.</span>}
        {compras.map((c) => (
          <button key={c.gasto.id} onClick={() => setGasto(c.gasto)} className="flex items-center gap-3 border-b border-white/[.08] py-3 text-left">
            <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
              <span className="truncate text-[15px]">{c.gasto.descripcion || "Compra sin nombre"}</span>
              <span className="text-xs text-texto-suave">
                cuota {c.actual.numero} de {c.actual.de} · {c.actual.numero === c.actual.de ? "es la última" : `termina en ${nombreMes(c.termina)}`}
              </span>
            </span>
            <span className="flex-none font-mono text-[13px]">{formatear(c.actual.monto, c.actual.moneda)}</span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="flex-none text-texto-tenue" aria-hidden="true">
              <path d="M9 6l6 6-6 6" />
            </svg>
          </button>
        ))}
        {compras.length > 0 && <span className="pt-2.5 text-xs text-texto-tenue">Tocá una compra para corregir el monto, las cuotas o la fecha.</span>}
      </div>

      {editando && (
        <HojaCuenta
          tipo="tarjeta"
          editar={t}
          onCerrar={() => setEditando(false)}
          onGuardado={(texto, resultado) => {
            if (resultado === "guardada") return decir(texto);
            sessionStorage.setItem(CLAVE_AVISO, texto);
            router.push("/tarjetas");
          }}
        />
      )}
      {gasto && <HojaGasto editar={gasto} onCerrar={() => setGasto(null)} onGuardado={(g) => decir(g.mensaje)} />}
      {aviso}
    </Pantalla>
  );
}
