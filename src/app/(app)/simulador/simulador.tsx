"use client";

import { useState } from "react";
import { Boton, Chips, Pantalla, Tarjeta, useAviso } from "@/componentes/piezas";
import { mesDe } from "@/lib/cuotas";
import { diaMes, mesCorto, nombreMes } from "@/lib/fechas";
import { corto, formatear, leerMonto, mientrasEscribe } from "@/lib/plata";
import { mejorTarjetaParaHoy, simular } from "@/lib/simulador";
import { useDatos } from "../datos";
import { HojaGasto } from "../hoja-gasto";
import { useNumeros } from "../numeros";

const OPCIONES = [1, 3, 6, 9, 12, 18];

export function Simulador() {
  const { datos, hoy, listo } = useDatos();
  const numeros = useNumeros();
  const { decir, aviso } = useAviso();
  const tarjetas = datos.cuentas.filter((c) => c.tipo === "tarjeta" && !c.archivada);
  const [texto, setTexto] = useState("");
  const [n, setN] = useState(6);
  const [tarjetaId, setTarjetaId] = useState<string | null>(null);
  const [comprar, setComprar] = useState(false);
  const tarjeta = tarjetas.find((t) => t.id === tarjetaId) ?? tarjetas[0];
  const monto = leerMonto(texto) ?? 0;
  const sim = numeros && tarjeta ? simular(numeros.cuotas, tarjeta, hoy, monto || 1, n) : null;
  const ranking = hoy ? mejorTarjetaParaHoy(tarjetas, hoy) : [];

  let consejo = "";
  if (tarjeta && ranking.length > 1) {
    const esta = ranking.find((r) => r.cuenta.id === tarjeta.id)!;
    const mejor = ranking[0];
    if (mejor.cuenta.id === tarjeta.id || mejor.vencimiento === esta.vencimiento) {
      const otra = ranking.find((r) => r.cuenta.id !== tarjeta.id)!;
      consejo =
        otra.vencimiento === esta.vencimiento
          ? `Con ${otra.cuenta.nombre} la primera cuota cae igual.`
          : `Con ${tarjeta.nombre} ganás tiempo: con ${otra.cuenta.nombre} la primera vencería el ${diaMes(otra.vencimiento)}.`;
    } else {
      consejo = `Si la pagás con ${mejor.cuenta.nombre}, la primera cuota vence el ${diaMes(mejor.vencimiento)}: ganás tiempo.`;
    }
  }

  const H = 104;
  const maximo = sim ? Math.max(1, ...sim.meses.map((m) => m.antes + (monto ? m.agregado : 0))) : 1;
  const denso = (sim?.meses.length ?? 0) > 9;

  return (
    <Pantalla titulo="¿Y si lo compro?" bajada="Mirá cómo cambia tu línea antes de decidir. No se guarda nada.">
      {listo && tarjetas.length === 0 && (
        <Tarjeta className="px-[18px] py-4 text-[15px] leading-relaxed text-texto-suave">Para simular cuotas necesito al menos una tarjeta cargada.</Tarjeta>
      )}
      {listo && tarjeta && sim && (
        <>
          <label className="aparecer flex items-baseline gap-2 border-b border-texto/20 pb-2.5" style={{ animationDelay: ".1s" }}>
            <span className="font-mono text-2xl text-texto-suave">$</span>
            <input
              aria-label="Precio"
              inputMode="decimal"
              value={texto}
              onChange={(e) => setTexto(mientrasEscribe(e.target.value))}
              placeholder="Precio"
              className="min-w-0 flex-1 bg-transparent font-mono text-[40px] font-medium text-texto caret-acento placeholder:text-texto/20 focus:outline-none"
            />
          </label>
          <div className="flex flex-col gap-2">
            <Chips llenar mono acento opciones={OPCIONES.map((k) => ({ valor: k, texto: String(k) }))} valor={n} onElegir={setN} />
            <span className="text-xs text-texto-suave">{n === 1 ? "Un pago" : `${n} cuotas`}</span>
          </div>
          {tarjetas.length > 1 && <Chips opciones={tarjetas.map((t) => ({ valor: t.id, texto: t.nombre }))} valor={tarjeta.id} onElegir={setTarjetaId} />}

          <Tarjeta className="flex flex-col gap-3 p-[18px]">
            <div className="grid items-end border-b border-texto/18" style={{ gridTemplateColumns: `repeat(${sim.meses.length},minmax(0,1fr))`, gap: denso ? 3 : 8, height: H + 18 }}>
              {sim.meses.map((m, k) => {
                const agregado = monto ? m.agregado : 0;
                const esPico = monto && sim.pico?.mes === m.mes;
                return (
                  <div key={m.mes} className="flex h-full flex-col items-center justify-end">
                    <span className="mb-1 font-mono text-[10px] text-texto-suave">{esPico ? corto(m.antes + agregado) : ""}</span>
                    <div
                      className="barra w-full rounded-t-[3px]"
                      style={{ height: Math.round((agregado / maximo) * H), background: "var(--acento)", animationDelay: `${(0.3 + k * 0.04).toFixed(2)}s` }}
                    />
                    <div
                      className="barra w-full"
                      style={{
                        height: Math.round((m.antes / maximo) * H),
                        background: "rgba(237,233,225,.16)",
                        borderRadius: agregado ? 0 : "3px 3px 0 0",
                        animationDelay: `${(0.3 + k * 0.04).toFixed(2)}s`,
                      }}
                    />
                  </div>
                );
              })}
            </div>
            <div className="grid text-center font-mono text-[10px] text-texto-suave" style={{ gridTemplateColumns: `repeat(${sim.meses.length},minmax(0,1fr))`, gap: denso ? 3 : 8 }}>
              {sim.meses.map((m, k) => (
                <span key={m.mes}>{denso && k % 3 !== 0 ? "" : mesCorto(m.mes)}</span>
              ))}
            </div>
            <div className="flex gap-4 text-[11px] text-texto-suave">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-acento" />
                esta compra
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-texto/16" />
                lo que ya tenés
              </span>
            </div>
          </Tarjeta>

          {monto > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-texto-suave">{n === 1 ? "Un pago de" : `${n} cuotas de`}</span>
                <span className="font-mono text-2xl font-medium">{formatear(sim.porCuota)}</span>
              </div>
              <span className="text-sm leading-relaxed text-[#D6D1C7]">
                La primera la pagás en {nombreMes(mesDe(sim.primerVencimiento))} (vence el {diaMes(sim.primerVencimiento)}) y terminás en {nombreMes(sim.ultimoMes, sim.ultimoMes.slice(0, 4) !== hoy.slice(0, 4))}.
              </span>
              {sim.pico && (
                <span className="text-sm leading-relaxed text-acento">
                  Tu mes más cargado pasa a ser {nombreMes(sim.pico.mes)}: {formatear(sim.pico.total)} en tarjetas.
                </span>
              )}
              {numeros && numeros.delMes.cobrado.ARS > 0 && sim.pico && (
                <span className="text-xs text-texto-suave">
                  Es el {Math.round((sim.pico.total / numeros.delMes.cobrado.ARS) * 100)}% de lo que cobraste este mes.
                </span>
              )}
              {consejo && <span className="text-xs text-texto-suave">{consejo}</span>}
            </div>
          )}
          {monto === 0 && <span className="text-sm text-texto-suave">Poné un precio para ver el impacto.</span>}

          <div className="flex gap-2.5">
            <Boton tipo="secundario" className="flex-1" onClick={() => decir("Bien pensado. No se guardó nada.")}>
              Mejor no
            </Boton>
            <Boton className="flex-1" onClick={() => (monto ? setComprar(true) : decir("Poné un precio primero."))}>
              Lo compro
            </Boton>
          </div>
        </>
      )}
      {comprar && tarjeta && (
        <HojaGasto
          inicial={{ monto, cuentaId: tarjeta.id, cuotas: n, moneda: "ARS" }}
          onCerrar={() => setComprar(false)}
          onGuardado={(g) => {
            decir(g.mensaje, g.deshacer);
            setTexto("");
          }}
        />
      )}
      {aviso}
    </Pantalla>
  );
}
