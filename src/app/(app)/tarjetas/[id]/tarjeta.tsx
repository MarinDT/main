"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Pantalla, Rotulo, Tarjeta, useAviso } from "@/componentes/piezas";
import { mesDe, resumenDelPeriodo, sumarMeses, type Resumen } from "@/lib/cuotas";
import { DIAS_CORTOS, diaDeSemana, diaMes, diasEntre, mesCorto, nombreMes } from "@/lib/fechas";
import { formatear } from "@/lib/plata";
import { comprasEnCuotas, contenidoDelResumen, montoDelPago, pagoDe, proximoPago, tarjetaDe } from "@/lib/resumen";
import type { Gasto, PagoResumen, PorMoneda } from "@/lib/modelo";
import { useDatos } from "../../datos";
import { HojaGasto } from "../../hoja-gasto";
import { HojaPago } from "../../hoja-pago";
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
  const [pagando, setPagando] = useState<{ r: Resumen; total: PorMoneda; pago: PagoResumen | null } | null>(null);
  const t =datos.cuentas.find((c) => c.id === id && c.tipo === "tarjeta");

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

  // Los últimos resúmenes y el que viene, con su marca de pagado: para ver y corregir de un toque.
  const tj = tarjetaDe(t);
  const resumenes = tj
    ? [-2, -1, 0, 1]
        .map((i) => resumenDelPeriodo(tj, sumarMeses(mesDe(hoy), i)))
        .map((r) => ({ r, total: contenidoDelResumen(cuotas, t.id, r.periodo).total, pago: pagoDe(datos, t.id, r.periodo) }))
        .filter((x) => x.total.ARS > 0 || x.total.USD > 0 || x.pago)
        // Solo resúmenes ya cerrados (se pueden pagar) y que vencieron hace menos de 45 días.
        .filter((x) => x.r.cierre <= hoy && diasEntre(x.r.vencimiento, hoy) <= 45)
        .slice(-3)
    : [];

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
            <Rotulo>{pago.vencido ? "VENCIÓ Y NO ESTÁ PAGADO" : "PRÓXIMO VENCIMIENTO"}</Rotulo>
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

      {resumenes.length > 0 && (
        <div className="aparecer flex flex-col" style={{ animationDelay: ".08s" }}>
          <Rotulo>PAGOS</Rotulo>
          {resumenes.map(({ r, total, pago: p }) => {
            const monto = p ? montoDelPago(p, cuotas) : total;
            return (
              <div key={r.periodo} className="flex items-center justify-between gap-3 border-b border-white/[.08] py-2.5">
                <span className="flex flex-col gap-0.5">
                  <span className="text-sm">Resumen de {nombreMes(mesDe(r.vencimiento))}</span>
                  <span className="text-[11px] text-texto-tenue">
                    {p ? `pagado el ${diaMes(p.fecha)}` : `${r.vencimiento < hoy ? "venció" : "vence"} ${diaMes(r.vencimiento)}`} ·{" "}
                    {(["ARS", "USD"] as const).filter((m) => monto[m] > 0).map((m) => formatear(monto[m], m)).join(" + ") || "$ 0"}
                  </span>
                </span>
                <button
                  onClick={() => setPagando({ r, total, pago: p })}
                  className="h-8 flex-none rounded-full border px-3 text-xs"
                  style={p ? { borderColor: "#8DBF9B", color: "#8DBF9B" } : { borderColor: "var(--acento)", background: "var(--acento)", color: "var(--fondo)" }}
                >
                  {p ? "✓ Pagado ›" : "Pagar"}
                </button>
              </div>
            );
          })}
          <span className="pt-2 text-[11px] text-texto-tenue">Pagar baja tu disponible del mes en que pagás. Tocá un pago para corregir el monto o borrarlo.</span>
        </div>
      )}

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
      {gasto && <HojaGasto editar={gasto} onCerrar={() => setGasto(null)} onGuardado={(g) => decir(g.mensaje, g.deshacer)} />}
      {pagando && (
        <HojaPago
          cuenta={t}
          periodo={pagando.r.periodo}
          vencimiento={pagando.r.vencimiento}
          sugerido={pagando.total}
          pago={pagando.pago}
          onCerrar={() => setPagando(null)}
          onGuardado={(g) => decir(g.mensaje, g.deshacer)}
        />
      )}
      {aviso}
    </Pantalla>
  );
}
