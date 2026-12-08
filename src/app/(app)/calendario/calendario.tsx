"use client";

import { useEffect, useState } from "react";
import { Chips, Interruptor, Pantalla, Rotulo, Tarjeta, useAviso } from "@/componentes/piezas";
import { DIAS_CORTOS, diaDeSemana, mesCorto } from "@/lib/fechas";
import { eventosDelCalendario } from "@/lib/ics";
import type { Preferencias } from "@/lib/modelo";
import { useDatos } from "../datos";

type Clave = "calVencimientos" | "calCierres" | "calSuscripciones" | "calUltimas" | "calObjetivos" | "calMontos";

const TIPOS: { clave: Clave; columna: string; titulo: string; sub: string }[] = [
  { clave: "calVencimientos", columna: "cal_vencimientos", titulo: "Vencimientos de tarjetas", sub: "Con el total del resumen" },
  { clave: "calCierres", columna: "cal_cierres", titulo: "Cierres de tarjetas", sub: "Lo que compres después entra al mes siguiente" },
  { clave: "calSuscripciones", columna: "cal_suscripciones", titulo: "Suscripciones", sub: "El día que se renuevan" },
  { clave: "calUltimas", columna: "cal_ultimas", titulo: "Últimas cuotas", sub: "El día que terminás de pagar algo" },
  { clave: "calObjetivos", columna: "cal_objetivos", titulo: "Objetivos", sub: "La fecha límite de cada meta" },
  { clave: "calMontos", columna: "cal_montos", titulo: "Mostrar montos", sub: "Apagalo si compartís tu calendario" },
];

function tokenNuevo() {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

export function Calendario() {
  const { datos, hoy, listo, preferencias, faltaMigracion, cambiar } = useDatos();
  const { decir, aviso } = useAviso();
  const [origen, setOrigen] = useState("");
  const [copiado, setCopiado] = useState(false);
  const [confirmar, setConfirmar] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOrigen(window.location.origin);
  }, []);

  if (!listo) return <Pantalla titulo="Calendario">{null}</Pantalla>;
  if (faltaMigracion || !preferencias) {
    return (
      <Pantalla titulo="Calendario" bajada="Tus vencimientos en el calendario del iPhone o de Google.">
        <Tarjeta className="px-[18px] py-4 text-[15px] leading-relaxed text-texto-suave">Falta actualizar la base de datos (migración 0002) para activar el calendario.</Tarjeta>
      </Pantalla>
    );
  }

  const p: Preferencias = preferencias;
  const link = `${origen}/cal/${p.calendarioToken}.ics`;
  const webcal = link.replace(/^https?:/, "webcal:");
  const google = `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`;
  const eventos = eventosDelCalendario({ prefs: p, cuentas: datos.cuentas, gastos: datos.gastos, suscripciones: datos.suscripciones, objetivos: datos.objetivos }, hoy)
    .filter((e) => e.fecha >= hoy)
    .slice(0, 5);
  const avisoTexto = ["Aviso el mismo día, 9:00", "Aviso el día antes, 9:00", "Aviso 2 días antes, 9:00"][p.calAvisoDias];

  async function cambiarPreferencia(columna: string, valor: boolean | number) {
    const err = await cambiar((sb) => sb.from("preferencias").update({ [columna]: valor, actualizado: new Date().toISOString() }).eq("calendario_token", p.calendarioToken));
    if (err) decir(err);
  }

  async function regenerar() {
    if (!confirmar) return setConfirmar(true);
    setConfirmar(false);
    const err = await cambiar((sb) => sb.from("preferencias").update({ calendario_token: tokenNuevo(), actualizado: new Date().toISOString() }).eq("calendario_token", p.calendarioToken));
    decir(err ?? "Link nuevo. El anterior dejó de funcionar: volvé a suscribirte.");
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(link);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1800);
    } catch {
      decir("No pude copiar. Mantené apretado el link para copiarlo.");
    }
  }

  return (
    <Pantalla titulo="Calendario" bajada="Tus vencimientos en el calendario del iPhone o de Google. Es de solo lectura: para cambiar algo, entrás a main.">
      <div className="aparecer flex flex-col gap-2" style={{ animationDelay: ".1s" }}>
        <Rotulo>ASÍ SE VE</Rotulo>
        {eventos.length === 0 && <span className="text-sm text-texto-suave">Todavía no hay nada para mostrar. Cargá una tarjeta con gastos o una suscripción.</span>}
        {eventos.map((e) => (
          <div key={e.uid} className="flex items-center gap-4 border-b border-white/[.08] py-2.5">
            <span className="flex w-10 flex-none flex-col items-center font-mono">
              <span className="text-[10px] text-texto-suave">{DIAS_CORTOS[diaDeSemana(e.fecha)]}</span>
              <span className="text-lg leading-tight">{e.fecha.slice(8, 10)}</span>
              <span className="text-[10px] text-texto-suave">{mesCorto(e.fecha.slice(0, 7))}</span>
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="text-[15px]">{e.titulo}</span>
              <span className="text-xs text-texto-suave">Todo el día · {e.aviso ? avisoTexto : "sin aviso"}</span>
            </span>
          </div>
        ))}
      </div>

      <Tarjeta className="flex flex-col gap-3 p-[18px]">
        <span className="text-[15px]">Tu link privado</span>
        <span className="break-all font-mono text-[11px] leading-relaxed text-texto-suave">{origen ? link : "…"}</span>
        <div className="flex flex-col gap-2">
          <a href={webcal} className="flex h-11 items-center justify-center rounded-full bg-texto text-sm font-medium text-fondo">
            Agregar al calendario del iPhone
          </a>
          <a href={google} target="_blank" rel="noreferrer" className="flex h-11 items-center justify-center rounded-full border border-texto/25 text-sm">
            Agregar a Google Calendar
          </a>
          <button onClick={copiar} className="h-11 rounded-full border border-texto/25 text-sm" style={copiado ? { background: "var(--acento)", color: "var(--fondo)", borderColor: "var(--acento)" } : undefined}>
            {copiado ? "Copiado" : "Copiar link"}
          </button>
        </div>
        <span className="text-xs leading-relaxed text-texto-tenue">
          Quien tenga este link ve estos eventos. No lo compartas; si se filtró, generá uno nuevo. El calendario se actualiza solo cada algunas horas.
        </span>
      </Tarjeta>

      <Tarjeta className="flex flex-col px-[18px] py-2">
        {TIPOS.map((t, k) => (
          <div key={t.clave} className={k < TIPOS.length - 1 ? "border-b border-white/[.08]" : ""}>
            <Interruptor prendido={p[t.clave]} onCambiar={(v) => cambiarPreferencia(t.columna, v)} sub={t.sub}>
              {t.titulo}
            </Interruptor>
          </div>
        ))}
      </Tarjeta>

      <div className="flex flex-col gap-2">
        <Rotulo>AVISO</Rotulo>
        <Chips
          opciones={[
            { valor: 0, texto: "El mismo día" },
            { valor: 1, texto: "1 día antes" },
            { valor: 2, texto: "2 días antes" },
          ]}
          valor={p.calAvisoDias}
          onElegir={(v) => cambiarPreferencia("cal_aviso_dias", v)}
        />
      </div>

      <button onClick={regenerar} className="h-11 self-start text-sm text-[#E8957A]">
        {confirmar ? "¿Seguro? El link actual deja de andar. Tocá de nuevo" : "Generar un link nuevo"}
      </button>
      {aviso}
    </Pantalla>
  );
}
