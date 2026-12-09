"use client";

import { useState } from "react";
import { Pantalla, Rotulo, useAviso } from "@/componentes/piezas";
import { mesDe, resumenDelPeriodo, sumarMeses } from "@/lib/cuotas";
import { DIAS_CORTOS, diaDeSemana, diaMes, nombreMes } from "@/lib/fechas";
import { formatear } from "@/lib/plata";
import { categoriasDelResumen, montoDelPago, primerVencimiento, tarjetaDe } from "@/lib/resumen";
import type { Fecha, Gasto, Ingreso, PagoResumen } from "@/lib/modelo";
import { PuntoCategoria } from "../categorias";
import { useDatos } from "../datos";
import { HojaGasto } from "../hoja-gasto";
import { HojaPago } from "../hoja-pago";
import { HojaIngreso } from "../ingresos/hojas";
import { useNumeros } from "../numeros";

// Lo que salió y entró, día por día. Comprar con tarjeta es un registro (no
// resta); lo que resta es el pago de la tarjeta, que aparece el día que se pagó.

type Fila = { tipo: "gasto"; g: Gasto } | { tipo: "ingreso"; i: Ingreso } | { tipo: "pago"; p: PagoResumen };

const fechaDe = (f: Fila): Fecha => (f.tipo === "gasto" ? f.g.fecha : f.tipo === "ingreso" ? f.i.fecha : f.p.fecha);

export function Movimientos() {
  const { datos, hoy, listo } = useDatos();
  const numeros = useNumeros();
  const { decir, aviso } = useAviso();
  const [desplazamiento, setDesplazamiento] = useState(0);
  const [hojaGasto, setHojaGasto] = useState<Gasto | null>(null);
  const [hojaIngreso, setHojaIngreso] = useState<Ingreso | null>(null);
  const [hojaPago, setHojaPago] = useState<PagoResumen | null>(null);
  const [nuevo, setNuevo] = useState(false);

  const cuotas = numeros?.cuotas ?? [];
  const mes = hoy ? sumarMeses(mesDe(hoy), desplazamiento) : "";
  const cuenta = (id: string) => datos.cuentas.find((c) => c.id === id);
  const conTarjeta = (g: Gasto) => {
    const c = cuenta(g.cuentaId);
    return !!c && !!tarjetaDe(c);
  };
  const filas: Fila[] = [
    ...datos.gastos.filter((g) => mesDe(g.fecha) === mes).map((g) => ({ tipo: "gasto" as const, g })),
    ...datos.ingresos.filter((i) => mesDe(i.fecha) === mes).map((i) => ({ tipo: "ingreso" as const, i })),
    ...datos.pagos.filter((p) => mesDe(p.fecha) === mes).map((p) => ({ tipo: "pago" as const, p })),
  ].sort((a, b) => (fechaDe(a) < fechaDe(b) ? 1 : fechaDe(a) > fechaDe(b) ? -1 : 0));
  const dias = [...new Set(filas.map(fechaDe))];

  // Salió: gastos con cuentas + pagos de tarjeta. Las compras con tarjeta van aparte.
  const salio = { ARS: 0, USD: 0 };
  const enTarjeta = { ARS: 0, USD: 0 };
  for (const f of filas) {
    if (f.tipo === "gasto") (conTarjeta(f.g) ? enTarjeta : salio)[f.g.moneda] += f.g.monto;
    if (f.tipo === "pago") {
      const m = montoDelPago(f.p, cuotas);
      salio.ARS += m.ARS;
      salio.USD += m.USD;
    }
  }
  const pagoAbierto = hojaPago ? { p: hojaPago, c: cuenta(hojaPago.cuentaId) } : null;
  const tjAbierta = pagoAbierto?.c ? tarjetaDe(pagoAbierto.c) : null;

  return (
    <Pantalla titulo="Movimientos" bajada="Tocá cualquiera para corregirlo o borrarlo. Nada se pierde: todo queda en el historial.">
      {listo && (
        <>
          <div className="aparecer flex items-center justify-between" style={{ animationDelay: ".1s" }}>
            <button aria-label="Mes anterior" onClick={() => setDesplazamiento((d) => d - 1)} className="flex h-10 w-10 items-center justify-center rounded-full border border-texto/22">
              ‹
            </button>
            <span className="flex flex-col items-center">
              <span className="text-[17px] first-letter:uppercase">{nombreMes(mes, true)}</span>
              <span className="font-mono text-xs text-texto-suave">
                salió {formatear(salio.ARS)}
                {salio.USD > 0 ? ` + ${formatear(salio.USD, "USD")}` : ""}
              </span>
              {(enTarjeta.ARS > 0 || enTarjeta.USD > 0) && (
                <span className="font-mono text-[11px] text-texto-tenue">
                  compraste con tarjeta {formatear(enTarjeta.ARS)}
                  {enTarjeta.USD > 0 ? ` + ${formatear(enTarjeta.USD, "USD")}` : ""}
                </span>
              )}
            </span>
            <button
              aria-label="Mes siguiente"
              disabled={desplazamiento >= 0}
              onClick={() => setDesplazamiento((d) => Math.min(0, d + 1))}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-texto/22 disabled:opacity-30"
            >
              ›
            </button>
          </div>

          {filas.length === 0 && <span className="text-sm text-texto-suave">No hay movimientos en {nombreMes(mes)}.</span>}

          {dias.map((dia) => (
            <div key={dia} className="flex flex-col">
              <Rotulo>
                {DIAS_CORTOS[diaDeSemana(dia)]} {diaMes(dia)}
              </Rotulo>
              {filas
                .filter((f) => fechaDe(f) === dia)
                .map((f) => {
                  if (f.tipo === "gasto") return <FilaGasto key={f.g.id} g={f.g} onTocar={() => setHojaGasto(f.g)} />;
                  if (f.tipo === "ingreso")
                    return (
                      <button key={f.i.id} onClick={() => setHojaIngreso(f.i)} className="flex items-center justify-between gap-3 border-b border-white/[.08] py-3 text-left">
                        <span className="flex flex-col gap-[3px]">
                          <span className="text-[15px]">{f.i.concepto}</span>
                          <span className="text-xs text-texto-suave">{cuenta(f.i.cuentaId)?.nombre} · ingreso</span>
                        </span>
                        <span className="flex-none font-mono text-sm text-acento">{formatear(f.i.monto, f.i.moneda, { signo: true })}</span>
                      </button>
                    );
                  const m = montoDelPago(f.p, cuotas);
                  const compras = categoriasDelResumen(cuotas, f.p.cuentaId, f.p.periodo);
                  const enElResumen = cuotas.filter((c) => c.cuenta.id === f.p.cuentaId && c.resumen.periodo === f.p.periodo);
                  const enCuotas = enElResumen.filter((c) => c.de > 1).length;
                  const sueltas = enElResumen.length - enCuotas;
                  const contenido = [
                    enCuotas > 0 ? `${enCuotas} ${enCuotas === 1 ? "cuota" : "cuotas"}` : null,
                    sueltas > 0 ? `${sueltas} ${sueltas === 1 ? "compra" : "compras"}` : null,
                  ]
                    .filter(Boolean)
                    .join(" y ");
                  // El resumen se nombra por el mes en que vence, como en el resto de la app.
                  const tj = cuenta(f.p.cuentaId);
                  const t = tj ? tarjetaDe(tj) : null;
                  const mesResumen = t ? mesDe(resumenDelPeriodo(t, f.p.periodo).vencimiento) : f.p.periodo;
                  return (
                    <button key={f.p.id} onClick={() => setHojaPago(f.p)} className="flex items-center justify-between gap-3 border-b border-white/[.08] py-3 text-left">
                      <span className="flex min-w-0 flex-col gap-[3px]">
                        <span className="flex items-center gap-2">
                          <IconoTarjeta />
                          <span className="truncate text-[15px]">Pago {cuenta(f.p.cuentaId)?.nombre ?? "de tarjeta"}</span>
                        </span>
                        <span className="pl-6 text-xs text-texto-suave">
                          resumen de {nombreMes(mesResumen)}
                          {contenido ? ` · ${contenido}` : ""}
                          {f.p.monto && (f.p.monto.ARS !== compras.total.ARS || f.p.monto.USD !== compras.total.USD) ? " · con otros cargos" : ""}
                        </span>
                      </span>
                      <span className="flex flex-none flex-col items-end font-mono text-sm">
                        {m.ARS === 0 && m.USD === 0 && <span className="text-texto-tenue">$ 0</span>}
                        {(["ARS", "USD"] as const)
                          .filter((k) => m[k] > 0)
                          .map((k) => (
                            <span key={k}>{formatear(-m[k], k)}</span>
                          ))}
                      </span>
                    </button>
                  );
                })}
            </div>
          ))}

          <button onClick={() => setNuevo(true)} className="h-[52px] rounded-full bg-texto text-[15px] font-medium text-fondo">
            Cargar gasto
          </button>
        </>
      )}
      {hojaGasto && <HojaGasto editar={hojaGasto} onCerrar={() => setHojaGasto(null)} onGuardado={(g) => decir(g.mensaje, g.deshacer)} />}
      {nuevo && <HojaGasto onCerrar={() => setNuevo(false)} onGuardado={(g) => decir(g.mensaje, g.deshacer)} />}
      {hojaIngreso && <HojaIngreso editar={hojaIngreso} onCerrar={() => setHojaIngreso(null)} onGuardado={(t, _m, deshacer) => decir(t, deshacer)} />}
      {pagoAbierto?.c && tjAbierta && (
        <HojaPago
          cuenta={pagoAbierto.c}
          periodo={pagoAbierto.p.periodo}
          vencimiento={resumenDelPeriodo(tjAbierta, pagoAbierto.p.periodo).vencimiento}
          sugerido={categoriasDelResumen(cuotas, pagoAbierto.p.cuentaId, pagoAbierto.p.periodo).total}
          pago={pagoAbierto.p}
          onCerrar={() => setHojaPago(null)}
          onGuardado={(g) => decir(g.mensaje, g.deshacer)}
        />
      )}
      {aviso}
    </Pantalla>
  );
}

/** Un gasto. Con tarjeta es un registro: se ve apagado, sin signo, y dice cuándo se paga. */
function FilaGasto({ g, onTocar }: { g: Gasto; onTocar: () => void }) {
  const { datos } = useDatos();
  const c = datos.cuentas.find((x) => x.id === g.cuentaId);
  const primero = c ? primerVencimiento(c, g.fecha) : null;
  const registro = primero !== null;
  const cuando = primero ? (g.cuotas > 1 ? `se paga desde ${nombreMes(mesDe(primero.vencimiento))}` : `se paga el ${diaMes(primero.vencimiento)}`) : "";
  return (
    <button onClick={onTocar} className="flex items-center justify-between gap-3 border-b border-white/[.08] py-3 text-left">
      <span className="flex min-w-0 flex-col gap-[3px]">
        <span className="flex items-center gap-2">
          <PuntoCategoria c={g.categoria} />
          <span className="truncate text-[15px]">{g.descripcion || "Gasto"}</span>
        </span>
        <span className="pl-4 text-xs text-texto-suave">
          {g.categoria ? "" : "sin categoría · "}
          {c?.nombre}
          {g.cuotas > 1 ? ` · ${g.cuotas} cuotas de ${formatear(Math.round(g.monto / g.cuotas), g.moneda)}` : ""}
          {registro ? ` · ${cuando}` : ""}
        </span>
      </span>
      {registro ? (
        <span className="flex flex-none flex-col items-end gap-0.5">
          <span className="font-mono text-sm text-texto-suave">{formatear(g.monto, g.moneda)}</span>
          <span className="text-[10px] text-texto-tenue">con tarjeta</span>
        </span>
      ) : (
        <span className="flex-none font-mono text-sm">{formatear(-g.monto, g.moneda)}</span>
      )}
    </button>
  );
}

function IconoTarjeta() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="flex-none text-acento" aria-hidden="true">
      <rect x="3" y="6" width="18" height="13" rx="2" />
      <path d="M3 10h18M7 15h4" />
    </svg>
  );
}
