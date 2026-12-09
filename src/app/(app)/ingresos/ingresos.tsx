"use client";

import { useState } from "react";
import { Boton, Pantalla, Rotulo, Tarjeta, useAviso, useContador } from "@/componentes/piezas";
import { mesDe, sumarMeses } from "@/lib/cuotas";
import { diaMes, nombreMes } from "@/lib/fechas";
import { formatear } from "@/lib/plata";
import { numerosDelMes } from "@/lib/resumen";
import type { Ingreso, Suscripcion } from "@/lib/modelo";
import { useDatos } from "../datos";
import { useNumeros } from "../numeros";
import { HojaIngreso, HojaSuscripcion } from "./hojas";

export function Ingresos() {
  const { datos, listo } = useDatos();
  const numeros = useNumeros();
  const { decir, aviso } = useAviso();
  const [hojaIngreso, setHojaIngreso] = useState<{ editar?: Ingreso; inicial?: Partial<Ingreso> } | null>(null);
  const [hojaSus, setHojaSus] = useState<{ editar?: Suscripcion } | null>(null);

  const mes = numeros?.mes ?? "";
  const n = numeros?.delMes;
  const cobrado = useContador(n?.cobrado.ARS ?? 0, 0.15);
  const delMes = datos.ingresos.filter((i) => mes && mesDe(i.fecha) === mes);
  const cuenta = (id: string) => datos.cuentas.find((c) => c.id === id)?.nombre ?? "";

  // Ingresos que se repiten y todavía no se cargaron este mes.
  const pendientes = mes
    ? datos.ingresos
        .filter((i) => i.seRepite && mesDe(i.fecha) === sumarMeses(mes, -1))
        .filter((i) => !delMes.some((x) => x.concepto === i.concepto && x.cuentaId === i.cuentaId))
    : [];

  function alGuardar(texto: string, _moneda: "ARS" | "USD", deshacer: () => Promise<string | null>) {
    decir(texto, deshacer);
  }

  const total = n?.cobrado.ARS ?? 0;
  const pc = (v: number) => (total > 0 ? `${((Math.max(0, v) / total) * 100).toFixed(2)}%` : "0%");
  const a1 = total - (n?.suscripciones.ARS ?? 0);
  const a2 = a1 - (n?.tarjetas.ARS ?? 0);
  const a3 = a2 - (n?.gastado.ARS ?? 0);
  const a4 = a3 - (n?.aportado.ARS ?? 0);
  const cascada = n
    ? [
        { l: "Cobrado", v: formatear(total, "ARS", { signo: true }), left: "0%", w: "100%", c: "rgba(237,233,225,.55)", lc: "var(--texto)" },
        { l: "Suscripciones", v: formatear(-n.suscripciones.ARS), left: pc(a1), w: pc(n.suscripciones.ARS), c: "rgba(237,233,225,.28)", lc: "#D6D1C7" },
        { l: "Tarjetas pagadas", v: formatear(-n.tarjetas.ARS), left: pc(a2), w: pc(n.tarjetas.ARS), c: "rgba(237,233,225,.28)", lc: "#D6D1C7" },
        { l: "Ya gastado", v: formatear(-n.gastado.ARS), left: pc(a3), w: pc(n.gastado.ARS), c: "rgba(237,233,225,.28)", lc: "#D6D1C7" },
        ...(n.aportado.ARS !== 0
          ? [{ l: "Aportado a objetivos", v: formatear(-n.aportado.ARS), left: pc(a4), w: pc(n.aportado.ARS), c: "rgba(141,191,155,.45)", lc: "#8DBF9B" }]
          : []),
        { l: "Libre para gastar", v: formatear(n.libre.ARS), left: "0%", w: pc(n.libre.ARS), c: "var(--acento)", lc: "var(--acento)" },
      ]
    : [];

  const mesAnterior = mes ? numerosDelMes(datos, sumarMeses(mes, -1), numeros?.cuotas) : null;

  return (
    <Pantalla titulo="Ingresos" bajada={mes ? `Lo que cobraste en ${nombreMes(mes)} y adónde va.` : ""}>
      {listo && n && (
        <>
          <div className="aparecer flex flex-col gap-1" style={{ animationDelay: ".1s" }}>
            <span className="text-[13px] text-texto-suave">Cobrado este mes</span>
            <span className="font-mono text-[40px] font-medium leading-none tracking-[-0.03em]">{formatear(cobrado)}</span>
            {n.cobrado.USD > 0 && <span className="font-mono text-sm text-texto-suave">+ {formatear(n.cobrado.USD, "USD")} en dólares</span>}
            {mesAnterior && mesAnterior.cobrado.ARS > 0 && (
              <span className="text-xs text-texto-tenue">
                En {nombreMes(sumarMeses(mes, -1))} cobraste {formatear(mesAnterior.cobrado.ARS)}.
              </span>
            )}
          </div>

          <Tarjeta className="aparecer flex flex-col gap-3 p-[18px]">
            {total === 0 && <span className="text-sm text-texto-suave">Cuando cargues lo que cobraste, acá ves cómo se reparte hasta tu libre.</span>}
            {total > 0 &&
              cascada.map((f, k) => (
                <div key={f.l} className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-[13px]" style={{ color: f.lc }}>
                    <span>{f.l}</span>
                    <span className="font-mono">{f.v}</span>
                  </div>
                  <div className="relative h-2 rounded-full bg-texto/[.06]">
                    <div className="barraX absolute top-0 h-2 rounded-full" style={{ left: f.left, width: f.w, background: f.c, animationDelay: `${0.3 + k * 0.15}s` }} />
                  </div>
                </div>
              ))}
          </Tarjeta>

          {pendientes.length > 0 && (
            <div className="flex flex-col gap-2">
              <Rotulo>¿YA LOS COBRASTE?</Rotulo>
              {pendientes.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 border-b border-white/[.08] py-3">
                  <span className="flex flex-col gap-[3px]">
                    <span className="text-[15px]">{p.concepto}</span>
                    <span className="text-xs text-texto-suave">
                      El mes pasado: {formatear(p.monto, p.moneda)} el {diaMes(p.fecha)}
                    </span>
                  </span>
                  <button
                    onClick={() => setHojaIngreso({ inicial: { ...p, id: undefined } as Partial<Ingreso> })}
                    className="h-8 flex-none rounded-full border border-acento px-3 text-xs text-acento"
                  >
                    Ya lo cobré
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-col">
            <Rotulo>ESTE MES</Rotulo>
            {delMes.length === 0 && <span className="py-3 text-sm text-texto-suave">Todavía nada cargado en {nombreMes(mes)}.</span>}
            {delMes.map((i) => (
              <button key={i.id} onClick={() => setHojaIngreso({ editar: i })} className="flex items-center justify-between gap-3 border-b border-white/[.08] py-3 text-left">
                <span className="flex flex-col gap-[3px]">
                  <span className="text-[15px]">{i.concepto}</span>
                  <span className="text-xs text-texto-suave">
                    {diaMes(i.fecha)} · {cuenta(i.cuentaId)}
                    {i.seRepite ? " · todos los meses" : ""}
                  </span>
                </span>
                <span className={`font-mono text-sm ${i.moneda === "USD" ? "text-texto-suave" : ""}`}>{formatear(i.monto, i.moneda, { signo: true })}</span>
              </button>
            ))}
          </div>
          <Boton onClick={() => setHojaIngreso({})}>Cargar ingreso</Boton>

          <div className="mt-2 flex flex-col">
            <Rotulo derecha={n.suscripciones.ARS > 0 ? `${formatear(n.suscripciones.ARS)} / MES` : undefined}>SUSCRIPCIONES</Rotulo>
            {datos.suscripciones.length === 0 && <span className="py-3 text-sm text-texto-suave">Spotify, Netflix, el gimnasio… lo que se renueva solo cada mes.</span>}
            {datos.suscripciones.map((s) => (
              <button key={s.id} onClick={() => setHojaSus({ editar: s })} className={`flex items-center justify-between gap-3 border-b border-white/[.08] py-3 text-left ${s.activa ? "" : "opacity-50"}`}>
                <span className="flex flex-col gap-[3px]">
                  <span className="text-[15px]">{s.nombre}</span>
                  <span className="text-xs text-texto-suave">
                    El {s.diaCobro} de cada mes · {cuenta(s.cuentaId)}
                    {s.activa ? "" : " · pausada"}
                  </span>
                </span>
                <span className="font-mono text-sm">{formatear(s.monto, s.moneda)}</span>
              </button>
            ))}
          </div>
          <Boton tipo="secundario" onClick={() => setHojaSus({})}>
            Agregar suscripción
          </Boton>
        </>
      )}
      {hojaIngreso && <HojaIngreso editar={hojaIngreso.editar} inicial={hojaIngreso.inicial} onCerrar={() => setHojaIngreso(null)} onGuardado={alGuardar} />}
      {hojaSus && <HojaSuscripcion editar={hojaSus.editar} onCerrar={() => setHojaSus(null)} onGuardado={decir} />}
      {aviso}
    </Pantalla>
  );
}
