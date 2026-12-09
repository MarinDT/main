"use client";

import { useState } from "react";
import { Pantalla, Rotulo, useAviso } from "@/componentes/piezas";
import { mesDe, resumenDelPeriodo, sumarMeses } from "@/lib/cuotas";
import { aCsv, coincide, filasCsv } from "@/lib/exportar";
import { DIAS_CORTOS, diaDeSemana, diaMes, nombreMes } from "@/lib/fechas";
import { formatear } from "@/lib/plata";
import { cambioPorcentual, categoriasDelResumen, montoDelPago, primerVencimiento, salioHasta, tarjetaDe } from "@/lib/resumen";
import type { Categoria, Fecha, Gasto, Ingreso, PagoResumen } from "@/lib/modelo";
import { CATEGORIA, PuntoCategoria } from "../categorias";
import { useDatos } from "../datos";
import { HojaGasto } from "../hoja-gasto";
import { HojaPago } from "../hoja-pago";
import { HojaIngreso } from "../ingresos/hojas";
import { useNumeros } from "../numeros";

// Lo que salió y entró, día por día. Comprar con tarjeta es un registro (no
// resta); lo que resta es el pago de la tarjeta, que aparece el día que se pagó.

type Fila = { tipo: "gasto"; g: Gasto } | { tipo: "ingreso"; i: Ingreso } | { tipo: "pago"; p: PagoResumen };

const fechaDe = (f: Fila): Fecha => (f.tipo === "gasto" ? f.g.fecha : f.tipo === "ingreso" ? f.i.fecha : f.p.fecha);

type Filtro = "todo" | Categoria | "sin" | "ingresos" | "tarjeta";

const FILTROS: { valor: Filtro; texto: string }[] = [
  { valor: "todo", texto: "Todo" },
  { valor: "necesidad", texto: CATEGORIA.necesidad.nombre },
  { valor: "gusto", texto: CATEGORIA.gusto.nombre },
  { valor: "ahorro", texto: CATEGORIA.ahorro.nombre },
  { valor: "sin", texto: "Sin categoría" },
  { valor: "ingresos", texto: "Ingresos" },
  { valor: "tarjeta", texto: "Tarjetas" },
];

export function Movimientos() {
  const { datos, hoy, listo } = useDatos();
  const numeros = useNumeros();
  const { decir, aviso } = useAviso();
  const [desplazamiento, setDesplazamiento] = useState(0);
  const [hojaGasto, setHojaGasto] = useState<Gasto | null>(null);
  const [hojaIngreso, setHojaIngreso] = useState<Ingreso | null>(null);
  const [hojaPago, setHojaPago] = useState<PagoResumen | null>(null);
  const [nuevo, setNuevo] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todo");

  const cuotas = numeros?.cuotas ?? [];
  const mes = hoy ? sumarMeses(mesDe(hoy), desplazamiento) : "";
  const cuenta = (id: string) => datos.cuentas.find((c) => c.id === id);
  const conTarjeta = (g: Gasto) => {
    const c = cuenta(g.cuentaId);
    return !!c && !!tarjetaDe(c);
  };
  // Buscando, se busca en todos los meses: "¿cuándo pagué tal cosa?".
  const buscando = busqueda.trim() !== "";
  const enElMes = (f: Fecha) => buscando || mesDe(f) === mes;
  const textoDe = (f: Fila) =>
    f.tipo === "gasto"
      ? `${f.g.descripcion ?? "gasto"} ${cuenta(f.g.cuentaId)?.nombre ?? ""}`
      : f.tipo === "ingreso"
        ? `${f.i.concepto} ${cuenta(f.i.cuentaId)?.nombre ?? ""} ingreso`
        : `pago ${cuenta(f.p.cuentaId)?.nombre ?? ""} tarjeta`;
  const pasaFiltro = (f: Fila) => {
    if (filtro === "todo") return true;
    if (filtro === "ingresos") return f.tipo === "ingreso";
    if (filtro === "tarjeta") return f.tipo === "pago" || (f.tipo === "gasto" && conTarjeta(f.g));
    if (f.tipo !== "gasto") return false;
    return filtro === "sin" ? f.g.categoria === null : f.g.categoria === filtro;
  };
  const delMes: Fila[] = [
    ...datos.gastos.filter((g) => enElMes(g.fecha)).map((g) => ({ tipo: "gasto" as const, g })),
    ...datos.ingresos.filter((i) => enElMes(i.fecha)).map((i) => ({ tipo: "ingreso" as const, i })),
    ...datos.pagos.filter((p) => enElMes(p.fecha)).map((p) => ({ tipo: "pago" as const, p })),
  ].sort((a, b) => (fechaDe(a) < fechaDe(b) ? 1 : fechaDe(a) > fechaDe(b) ? -1 : 0));
  const filas = delMes.filter((f) => pasaFiltro(f) && (!buscando || coincide(textoDe(f), busqueda)));
  const filtrando = buscando || filtro !== "todo";
  const dias = [...new Set(filas.map(fechaDe))];

  // Salió: gastos con cuentas + pagos de tarjeta. Las compras con tarjeta van aparte.
  const salio = { ARS: 0, USD: 0 };
  const enTarjeta = { ARS: 0, USD: 0 };
  for (const f of delMes) {
    if (f.tipo === "gasto") (conTarjeta(f.g) ? enTarjeta : salio)[f.g.moneda] += f.g.monto;
    if (f.tipo === "pago") {
      const m = montoDelPago(f.p, cuotas);
      salio.ARS += m.ARS;
      salio.USD += m.USD;
    }
  }
  // Con un filtro o una búsqueda: cuánto suman las filas que se ven.
  const suma = { ARS: 0, USD: 0 };
  for (const f of filas) {
    if (f.tipo === "gasto") suma[f.g.moneda] -= f.g.monto;
    if (f.tipo === "ingreso") suma[f.i.moneda] += f.i.monto;
    if (f.tipo === "pago") {
      const m = montoDelPago(f.p, cuotas);
      suma.ARS -= m.ARS;
      suma.USD -= m.USD;
    }
  }
  // En el mes actual: comparado con el mes pasado hasta el mismo día.
  const cambio = desplazamiento === 0 && hoy
    ? cambioPorcentual(
        salioHasta(datos, cuotas, sumarMeses(mes, -1), Number(hoy.slice(8, 10))).ARS,
        salioHasta(datos, cuotas, mes, Number(hoy.slice(8, 10))).ARS,
      )
    : null;
  const pagoAbierto = hojaPago ?{ p: hojaPago, c: cuenta(hojaPago.cuentaId) } : null;
  const tjAbierta = pagoAbierto?.c ? tarjetaDe(pagoAbierto.c) : null;

  async function exportar() {
    const nombre = `main-movimientos-${hoy}.csv`;
    // Con BOM para que las planillas lean bien las tildes.
    const archivo = new File(["﻿" + aCsv(filasCsv(datos, (p) => montoDelPago(p, cuotas)))], nombre, { type: "text/csv" });
    // En el celular, la hoja de compartir (guardar en Archivos, mandarlo, etc.).
    if (window.matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [archivo] })) {
      try {
        await navigator.share({ files: [archivo], title: nombre });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    const url = URL.createObjectURL(archivo);
    const a = document.createElement("a");
    a.href = url;
    a.download = nombre;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    decir("Listo: se descargó el CSV con todos tus movimientos.");
  }

  return (
    <Pantalla
      titulo="Movimientos"
      bajada="Tocá cualquiera para corregirlo o borrarlo. Nada se pierde: todo queda en el historial."
      accion={
        listo && datos.gastos.length + datos.ingresos.length > 0 ? (
          <button onClick={exportar} aria-label="Exportar todos los movimientos a CSV" className="flex h-9 flex-none items-center gap-1.5 rounded-full border border-texto/25 bg-fondo/40 px-3 font-mono text-xs">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
            </svg>
            CSV
          </button>
        ) : undefined
      }
    >
      {listo && (
        <>
          <div className="aparecer flex flex-col gap-3" style={{ animationDelay: ".08s" }}>
            <label className="flex h-11 items-center gap-2.5 rounded-full border border-white/10 bg-[rgba(22,22,21,.55)] px-4">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="flex-none text-texto-suave" aria-hidden="true">
                <circle cx="11" cy="11" r="6.5" />
                <path d="M16 16l4 4" />
              </svg>
              <input
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar en todos los meses"
                aria-label="Buscar movimientos"
                className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-texto placeholder:text-[#8E8A82] focus:outline-none [&::-webkit-search-cancel-button]:hidden"
              />
              {buscando && (
                <button onClick={() => setBusqueda("")} aria-label="Borrar la búsqueda" className="-mr-2 flex h-9 w-9 flex-none items-center justify-center text-texto-suave">
                  ✕
                </button>
              )}
            </label>
            <div className="-mx-6 flex gap-2 overflow-x-auto px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {FILTROS.map((o) => {
                const on = o.valor === filtro;
                return (
                  <button
                    key={o.valor}
                    aria-pressed={on}
                    onClick={() => setFiltro(o.valor)}
                    className="flex h-8 flex-none items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors"
                    style={on ? { background: "var(--texto)", borderColor: "var(--texto)", color: "var(--fondo)" } : { borderColor: "rgba(237,233,225,.22)", background: "rgba(12,12,13,.3)" }}
                  >
                    {(o.valor === "necesidad" || o.valor === "gusto" || o.valor === "ahorro") && (
                      <span className="h-2 w-2 rounded-full" style={{ background: CATEGORIA[o.valor].color }} />
                    )}
                    {o.texto}
                  </button>
                );
              })}
            </div>
          </div>

          {!buscando && (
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
              {cambio !== null && cambio !== 0 && (
                <span className="text-[11px]" style={{ color: cambio < 0 ? CATEGORIA.ahorro.color : "#E8957A" }}>
                  gastaste {Math.abs(cambio)}% {cambio < 0 ? "menos" : "más"} que en {nombreMes(sumarMeses(mes, -1))} a esta altura
                </span>
              )}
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
          )}

          {filtrando && filas.length > 0 && (
            <span className="-mt-2 font-mono text-xs text-texto-suave">
              {filas.length} {filas.length === 1 ? "movimiento" : "movimientos"}
              {buscando ? " en todos los meses" : ""} · suman{" "}
              {[suma.ARS !== 0 || suma.USD === 0 ? formatear(suma.ARS, "ARS", { signo: suma.ARS !== 0 }) : null, suma.USD !== 0 ? formatear(suma.USD, "USD", { signo: true }) : null]
                .filter(Boolean)
                .join(" y ")}
            </span>
          )}

          {filas.length === 0 && (
            <span className="text-sm text-texto-suave">
              {buscando ? `No encontré nada con "${busqueda.trim()}".` : filtrando ? `Nada con ese filtro en ${nombreMes(mes)}.` : `No hay movimientos en ${nombreMes(mes)}.`}
            </span>
          )}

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
