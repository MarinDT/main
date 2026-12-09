"use client";

import { useState } from "react";
import { Pantalla, Rotulo, useAviso } from "@/componentes/piezas";
import { mesDe, sumarMeses } from "@/lib/cuotas";
import { DIAS_CORTOS, diaDeSemana, diaMes, nombreMes } from "@/lib/fechas";
import { formatear } from "@/lib/plata";
import type { Gasto, Ingreso } from "@/lib/modelo";
import { PuntoCategoria } from "../categorias";
import { useDatos } from "../datos";
import { HojaGasto } from "../hoja-gasto";
import { HojaIngreso } from "../ingresos/hojas";

type Fila = { tipo: "gasto"; g: Gasto } | { tipo: "ingreso"; i: Ingreso };

export function Movimientos() {
  const { datos, hoy, listo } = useDatos();
  const { decir, aviso } = useAviso();
  const [desplazamiento, setDesplazamiento] = useState(0);
  const [hojaGasto, setHojaGasto] = useState<Gasto | null>(null);
  const [hojaIngreso, setHojaIngreso] = useState<Ingreso | null>(null);
  const [nuevo, setNuevo] = useState(false);

  const mes = hoy ? sumarMeses(mesDe(hoy), desplazamiento) : "";
  const cuenta = (id: string) => datos.cuentas.find((c) => c.id === id);
  const filas: Fila[] = [
    ...datos.gastos.filter((g) => mesDe(g.fecha) === mes).map((g) => ({ tipo: "gasto" as const, g })),
    ...datos.ingresos.filter((i) => mesDe(i.fecha) === mes).map((i) => ({ tipo: "ingreso" as const, i })),
  ].sort((a, b) => {
    const fa = a.tipo === "gasto" ? a.g.fecha : a.i.fecha;
    const fb = b.tipo === "gasto" ? b.g.fecha : b.i.fecha;
    return fa < fb ? 1 : fa > fb ? -1 : 0;
  });
  const dias = [...new Set(filas.map((f) => (f.tipo === "gasto" ? f.g.fecha : f.i.fecha)))];
  const gastado = { ARS: 0, USD: 0 };
  for (const f of filas) if (f.tipo === "gasto") gastado[f.g.moneda] += f.g.monto;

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
                compraste {formatear(gastado.ARS)}
                {gastado.USD > 0 ? ` + ${formatear(gastado.USD, "USD")}` : ""}
              </span>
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
                .filter((f) => (f.tipo === "gasto" ? f.g.fecha : f.i.fecha) === dia)
                .map((f) =>
                  f.tipo === "gasto" ? (
                    <button key={f.g.id} onClick={() => setHojaGasto(f.g)} className="flex items-center justify-between gap-3 border-b border-white/[.08] py-3 text-left">
                      <span className="flex min-w-0 flex-col gap-[3px]">
                        <span className="flex items-center gap-2">
                          <PuntoCategoria c={f.g.categoria} />
                          <span className="truncate text-[15px]">{f.g.descripcion || "Gasto"}</span>
                        </span>
                        <span className="pl-4 text-xs text-texto-suave">
                          {f.g.categoria ? "" : "sin categoría · "}
                          {cuenta(f.g.cuentaId)?.nombre}
                          {f.g.cuotas > 1 ? ` · ${f.g.cuotas} cuotas de ${formatear(Math.round(f.g.monto / f.g.cuotas), f.g.moneda)}` : ""}
                        </span>
                      </span>
                      <span className="flex-none font-mono text-sm">{formatear(-f.g.monto, f.g.moneda)}</span>
                    </button>
                  ) : (
                    <button key={f.i.id} onClick={() => setHojaIngreso(f.i)} className="flex items-center justify-between gap-3 border-b border-white/[.08] py-3 text-left">
                      <span className="flex flex-col gap-[3px]">
                        <span className="text-[15px]">{f.i.concepto}</span>
                        <span className="text-xs text-texto-suave">{cuenta(f.i.cuentaId)?.nombre} · ingreso</span>
                      </span>
                      <span className="flex-none font-mono text-sm text-acento">{formatear(f.i.monto, f.i.moneda, { signo: true })}</span>
                    </button>
                  ),
                )}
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
      {aviso}
    </Pantalla>
  );
}
