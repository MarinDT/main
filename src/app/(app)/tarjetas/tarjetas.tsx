"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Boton, Pantalla, Rotulo, Tarjeta, useAviso } from "@/componentes/piezas";
import { mesDe } from "@/lib/cuotas";
import { DIAS_CORTOS, diaDeSemana, diaMes, mesCorto, nombreMes } from "@/lib/fechas";
import { formatear } from "@/lib/plata";
import { proximoPago } from "@/lib/resumen";
import type { Cuenta } from "@/lib/modelo";
import { useDatos } from "../datos";
import { useNumeros } from "../numeros";
import { CLAVE_AVISO, HojaCuenta } from "./hoja-cuenta";

export function Tarjetas() {
  const { datos, hoy, listo, cambiar } = useDatos();
  const numeros = useNumeros();
  const { decir, aviso } = useAviso();
  const tarjetas = datos.cuentas.filter((c) => c.tipo === "tarjeta" && !c.archivada);
  const cuentas = datos.cuentas.filter((c) => c.tipo === "cuenta" && !c.archivada);
  const archivadas = datos.cuentas.filter((c) => c.archivada);
  const [hoja, setHoja] = useState<{ tipo: "tarjeta" | "cuenta"; editar?: Cuenta } | null>(null);
  const mes = hoy ? mesDe(hoy) : "";
  const fechaTexto = hoy ? `HOY · ${DIAS_CORTOS[diaDeSemana(hoy)]} ${hoy.slice(8, 10)} ${mesCorto(mes)}` : "";

  useEffect(() => {
    const texto = sessionStorage.getItem(CLAVE_AVISO);
    if (!texto) return;
    sessionStorage.removeItem(CLAVE_AVISO);
    decir(texto);
  }, [decir]);

  // Movimiento del mes por cuenta (lo que entra y sale de cuentas comunes).
  function movimientoDelMes(c: Cuenta) {
    const entra = datos.ingresos.filter((i) => i.cuentaId === c.id && mesDe(i.fecha) === mes).reduce((s, i) => s + i.monto, 0);
    const sale = datos.gastos.filter((g) => g.cuentaId === c.id && mesDe(g.fecha) === mes).reduce((s, g) => s + g.monto, 0);
    return { entra, sale };
  }

  return (
    <Pantalla titulo="Tarjetas y cuentas" bajada="Solo apodo y últimos 4. Nunca el número completo." fecha={fechaTexto}>
      {listo && (
        <>
          <div className="aparecer flex flex-col gap-2.5" style={{ animationDelay: ".12s" }}>
            <Rotulo>TARJETAS</Rotulo>
            {tarjetas.length === 0 && (
              <Tarjeta className="px-[18px] py-4 text-[15px] leading-relaxed text-texto-suave">
                Cargá tu primera tarjeta. Con el día de cierre y el de vencimiento, main calcula en qué mes cae cada cuota.
              </Tarjeta>
            )}
            {tarjetas.map((t) => {
              const p = numeros ? proximoPago(datos, numeros.cuotas, t, hoy) : null;
              const montos = p ? (["ARS", "USD"] as const).filter((m) => p.total[m] > 0) : [];
              return (
                <Link
                  key={t.id}
                  href={`/tarjetas/${t.id}`}
                  className="flex items-center gap-3 rounded-[18px] border border-white/10 px-[18px] py-4 backdrop-blur-[16px]"
                  style={{ background: "rgba(22,22,21,.55)" }}
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-base">{t.nombre}</span>
                      <span className="flex-none font-mono text-[13px] text-texto-suave">{t.ultimos4 ? `···· ${t.ultimos4}` : ""}</span>
                    </span>
                    {p && (
                      <span className="flex items-baseline justify-between gap-3 text-[13px]">
                        <span className={p.vencido ? "text-[#E8957A]" : "text-texto-suave"}>
                          {p.vencido ? "venció" : "vence"} {diaMes(p.resumen.vencimiento)}
                        </span>
                        <span className="font-mono">
                          {montos.length === 0 ? <span className="text-texto-tenue">nada por pagar</span> : montos.map((m) => formatear(p.total[m], m)).join(" · ")}
                        </span>
                      </span>
                    )}
                  </span>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="flex-none text-texto-tenue" aria-hidden="true">
                    <path d="M9 6l6 6-6 6" />
                  </svg>
                </Link>
              );
            })}
          </div>

          <div className="aparecer flex flex-col" style={{ animationDelay: ".2s" }}>
            <Rotulo>CUENTAS</Rotulo>
            {cuentas.length === 0 && <span className="py-3 text-sm text-texto-suave">Mercado Pago, banco, efectivo… donde entra y sale tu plata.</span>}
            {cuentas.map((c) => {
              const m = movimientoDelMes(c);
              return (
                <button key={c.id} onClick={() => setHoja({ tipo: "cuenta", editar: c })} className="flex items-center justify-between gap-3 border-b border-white/[.08] py-3 text-left">
                  <span className="flex flex-col gap-[3px]">
                    <span className="text-[15px]">{c.nombre}</span>
                    <span className="text-xs text-texto-suave">Cuenta · {c.moneda === "USD" ? "dólares" : "pesos"}</span>
                  </span>
                  <span className="flex flex-col items-end gap-[3px] font-mono text-[13px]">
                    {m.entra > 0 && <span>{formatear(m.entra, c.moneda, { signo: true })}</span>}
                    {m.sale > 0 && <span className="text-texto-suave">{formatear(-m.sale, c.moneda)}</span>}
                    {m.entra === 0 && m.sale === 0 && <span className="text-texto-tenue">sin movimientos en {nombreMes(mes)}</span>}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="aparecer flex gap-2.5" style={{ animationDelay: ".26s" }}>
            <Boton tipo="secundario" className="flex-1 px-3" onClick={() => setHoja({ tipo: "tarjeta" })}>
              Agregar tarjeta
            </Boton>
            <Boton tipo="secundario" className="flex-1 px-3" onClick={() => setHoja({ tipo: "cuenta" })}>
              Agregar cuenta
            </Boton>
          </div>

          {archivadas.length > 0 && (
            <div className="flex flex-col">
              <Rotulo>ARCHIVADAS</Rotulo>
              {archivadas.map((c) => (
                <div key={c.id} className="flex items-center justify-between border-b border-white/[.08] py-3 text-texto-suave">
                  <span className="text-sm">{c.nombre}</span>
                  <button
                    className="h-9 text-xs text-acento"
                    onClick={async () => decir((await cambiar((sb) => sb.from("cuentas").update({ archivada: false }).eq("id", c.id))) ?? `${c.nombre} volvió.`)}
                  >
                    Recuperar
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
      {hoja && <HojaCuenta tipo={hoja.tipo} editar={hoja.editar} onCerrar={() => setHoja(null)} onGuardado={(texto) => decir(texto)} />}
      {aviso}
    </Pantalla>
  );
}
