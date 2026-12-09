"use client";

import { useState } from "react";
import { Boton, Campo, Chips, Hoja, Pantalla, SelectorMoneda, Tarjeta, estiloInput, useAviso } from "@/componentes/piezas";
import { mesDe, sumarMeses } from "@/lib/cuotas";
import { fechaEnMes, mesesEntre, nombreMes } from "@/lib/fechas";
import { formatear, leerMonto, mientrasEscribe, simbolo } from "@/lib/plata";
import { ahorrado, estadoObjetivo, type EstadoObjetivo } from "@/lib/resumen";
import type { Moneda, Objetivo } from "@/lib/modelo";
import { useDatos } from "../datos";

export function Objetivos() {
  const { datos, hoy, listo } = useDatos();
  const { decir, aviso } = useAviso();
  const [aporte, setAporte] = useState<Objetivo | null>(null);
  const [hojaObjetivo, setHojaObjetivo] = useState<{ editar?: Objetivo } | null>(null);
  const [logrado, setLogrado] = useState<Objetivo | null>(null);

  const activos = datos.objetivos.filter((o) => !o.archivado);
  const archivados = datos.objetivos.filter((o) => o.archivado);
  const estados = new Map(datos.objetivos.map((o) => [o.id, estadoObjetivo(datos, o.id, o.meta, hoy || "2000-01-01")]));
  // El mismo total que "Ahorrado" en el inicio: aportes a objetivos (también
  // los archivados) y gastos de Ahorro sin objetivo (un plazo fijo, por ejemplo).
  const juntado = ahorrado(datos);
  const sueltos = { ARS: 0, USD: 0 };
  for (const g of datos.gastos) if (g.categoria === "ahorro") sueltos[g.moneda] += g.monto;

  return (
    <Pantalla titulo="Ahorro" bajada="Tus objetivos: lo que estás juntando y cuándo llegás a este ritmo.">
      {listo && (
        <>
          <div className="aparecer flex gap-6" style={{ animationDelay: ".1s" }}>
            <div className="flex flex-col gap-1">
              <span className="text-[13px] text-texto-suave">Juntado en pesos</span>
              <span className="font-mono text-[26px] font-medium tracking-[-0.02em]">{formatear(juntado.ARS)}</span>
            </div>
            {(juntado.USD > 0 || activos.some((o) => o.moneda === "USD")) && (
              <div className="flex flex-col gap-1">
                <span className="text-[13px] text-texto-suave">En dólares</span>
                <span className="font-mono text-[26px] font-medium tracking-[-0.02em]">{formatear(juntado.USD, "USD")}</span>
              </div>
            )}
          </div>
          {(sueltos.ARS > 0 || sueltos.USD > 0) && (
            <span className="-mt-3 text-xs leading-snug text-texto-suave">
              Incluye{" "}
              <span className="font-mono text-texto">
                {[sueltos.ARS > 0 ? formatear(sueltos.ARS) : null, sueltos.USD > 0 ? formatear(sueltos.USD, "USD") : null].filter(Boolean).join(" y ")}
              </span>{" "}
              de gastos de Ahorro sin objetivo (están en Movimientos).
            </span>
          )}

          {activos.length === 0 && (
            <Tarjeta className="px-[18px] py-4 text-[15px] leading-relaxed text-texto-suave">
              Un buen primer objetivo: un fondo de emergencia de 3 a 6 meses de tus gastos fijos. Ponele nombre, monto y, si querés, fecha.
            </Tarjeta>
          )}

          {activos.map((o, k) => {
            const e = estados.get(o.id)!;
            const linea = textoDeRitmo(o, e, hoy);
            return (
              <Tarjeta key={o.id} className="aparecer flex flex-col gap-3 p-[18px]">
                <div className="flex items-start justify-between gap-3" style={{ animationDelay: `${0.12 + k * 0.08}s` }}>
                  <button onClick={() => setHojaObjetivo({ editar: o })} className="flex flex-col gap-[3px] text-left">
                    <span className="text-base">{o.nombre}</span>
                    <span className="text-xs text-texto-suave">{o.fechaMeta ? `Meta: ${nombreMes(mesDe(o.fechaMeta), true)}` : "Sin fecha"}</span>
                  </button>
                  <button
                    aria-label={`Sumar ahorro a ${o.nombre}`}
                    onClick={() => setAporte(o)}
                    className="h-8 flex-none rounded-full border border-acento px-3.5 text-[13px] text-acento"
                  >
                    + Sumar
                  </button>
                </div>
                <div className="flex items-baseline justify-between font-mono">
                  <span className="text-lg">{formatear(e.juntado, o.moneda)}</span>
                  <span className="text-xs text-texto-suave">de {formatear(o.meta, o.moneda)} · {e.porcentaje}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-texto/10">
                  <div className="barraX h-full rounded-full bg-acento" style={{ width: `${e.porcentaje}%`, animationDelay: `${0.4 + k * 0.1}s` }} />
                </div>
                <span className="text-[13px] leading-snug" style={{ color: linea.color }}>
                  {linea.texto}
                </span>
              </Tarjeta>
            );
          })}

          <Boton tipo="secundario" onClick={() => setHojaObjetivo({})}>
            Nuevo objetivo
          </Boton>

          {archivados.length > 0 && (
            <div className="flex flex-col gap-1">
              <span className="font-mono text-[11px] tracking-[0.16em] text-texto-suave">ARCHIVADOS</span>
              {archivados.map((o) => (
                <button key={o.id} onClick={() => setHojaObjetivo({ editar: o })} className="flex justify-between border-b border-white/[.08] py-3 text-left text-sm text-texto-suave">
                  <span>{o.nombre}</span>
                  <span className="font-mono">{formatear(estados.get(o.id)!.juntado, o.moneda)}</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {aporte && (
        <HojaAporte
          objetivo={aporte}
          estado={estados.get(aporte.id)!}
          onCerrar={() => setAporte(null)}
          onGuardado={(texto, cumplido) => {
            if (cumplido) setTimeout(() => setLogrado(aporte), 500);
            else decir(texto);
          }}
        />
      )}
      {hojaObjetivo && <HojaObjetivo editar={hojaObjetivo.editar} onCerrar={() => setHojaObjetivo(null)} onGuardado={decir} />}
      {logrado && <LoLograste objetivo={logrado} onSeguir={() => setLogrado(null)} />}
      {aviso}
    </Pantalla>
  );
}

function textoDeRitmo(o: Objetivo, e: EstadoObjetivo, hoy: string): { texto: string; color: string } {
  if (e.falta === 0) return { texto: "Cumplido. Ese dinero ya es tuyo.", color: "var(--acento)" };
  if (!e.llegaEn) return { texto: "Sumá tu primer ahorro y te digo cuándo llegás.", color: "var(--texto-suave)" };
  const llega = nombreMes(e.llegaEn, true);
  if (!o.fechaMeta) return { texto: `A este ritmo llegás en ${llega}.`, color: "#D6D1C7" };
  const meta = mesDe(o.fechaMeta);
  if (e.llegaEn <= meta) {
    return { texto: `A este ritmo llegás en ${llega}${e.llegaEn === meta ? ". Justo a tiempo." : ", antes de lo que pensabas."}`, color: "var(--acento)" };
  }
  const tarde = mesesEntre(meta, e.llegaEn);
  const mesesQuedan = Math.max(1, mesesEntre(mesDe(hoy), meta));
  const necesitas = Math.ceil(e.falta / mesesQuedan / 100) * 100;
  return {
    texto: `A este ritmo llegás en ${llega}, ${tarde} ${tarde === 1 ? "mes" : "meses"} tarde. Para llegar en ${nombreMes(meta)} necesitás ${formatear(necesitas, o.moneda)} por mes.`,
    color: "#E8957A",
  };
}

function HojaAporte({ objetivo, estado, onCerrar, onGuardado }: {
  objetivo: Objetivo;
  estado: EstadoObjetivo;
  onCerrar: () => void;
  onGuardado: (texto: string, cumplido: boolean) => void;
}) {
  const { cambiar, hoy } = useDatos();
  const [texto, setTexto] = useState("");
  const [sacar, setSacar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rapidos = objetivo.moneda === "USD" ? [50, 100, 200] : [10000, 50000, 100000];

  async function guardar() {
    const monto = leerMonto(texto);
    if (!monto) return setError("Elegí cuánto.");
    if (sacar && monto > estado.juntado) return setError("No podés sacar más de lo que juntaste.");
    const valor = sacar ? -monto : monto;
    const err = await cambiar((sb) => sb.from("aportes").insert({ objetivo_id: objetivo.id, fecha: hoy, monto_centavos: valor }));
    if (err) return setError(err);
    const juntado = estado.juntado + valor;
    const cumplido = !sacar && juntado >= objetivo.meta && estado.juntado < objetivo.meta;
    onGuardado(sacar ? `Sacaste ${formatear(monto, objetivo.moneda)}. Está bien: para eso estaba.` : `Bien. Faltan ${formatear(Math.max(0, objetivo.meta - juntado), objetivo.moneda)}.`, cumplido);
    onCerrar();
  }

  return (
    <Hoja abierta onCerrar={onCerrar} titulo={objetivo.nombre}>
      <span className="-mt-3 text-sm text-texto-suave">Faltan {formatear(estado.falta, objetivo.moneda)}</span>
      <Chips opciones={[{ valor: "sumar", texto: "Sumar" }, { valor: "sacar", texto: "Sacar" }]} valor={sacar ? "sacar" : "sumar"} onElegir={(v) => setSacar(v === "sacar")} />
      <label className="flex items-baseline gap-2 border-b border-texto/20 pb-2.5">
        <span className="font-mono text-2xl text-texto-suave">{simbolo(objetivo.moneda)}</span>
        <input
          aria-label="Monto"
          inputMode="decimal"
          value={texto}
          onChange={(e) => setTexto(mientrasEscribe(e.target.value))}
          placeholder="0"
          className="min-w-0 flex-1 bg-transparent font-mono text-[40px] font-medium text-texto caret-acento placeholder:text-texto/20 focus:outline-none"
        />
      </label>
      {!sacar && (
        <div className="flex gap-2">
          {rapidos.map((v) => (
            <button key={v} onClick={() => setTexto(mientrasEscribe(String(v)))} className="h-9 flex-1 rounded-full border border-texto/22 font-mono text-[13px]">
              +{v.toLocaleString("es-AR")}
            </button>
          ))}
        </div>
      )}
      {error && <p role="alert" className="text-sm text-[#E8957A]">{error}</p>}
      <Boton onClick={guardar}>{sacar ? "Sacar" : "Sumar"}</Boton>
    </Hoja>
  );
}

function HojaObjetivo({ editar, onCerrar, onGuardado }: { editar?: Objetivo; onCerrar: () => void; onGuardado: (texto: string) => void }) {
  const { cambiar, hoy, datos } = useDatos();
  const [nombre, setNombre] = useState(editar?.nombre ?? "");
  const [moneda, setMoneda] = useState<Moneda>(editar?.moneda ?? "ARS");
  const [texto, setTexto] = useState(editar ? mientrasEscribe(String(editar.meta / 100).replace(".", ",")) : "");
  const [cuando, setCuando] = useState<"nunca" | "6" | "12" | "otra">(editar?.fechaMeta ? "otra" : editar ? "nunca" : "12");
  const [fecha, setFecha] = useState(editar?.fechaMeta ?? "");
  const [error, setError] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  const tieneAportes = !!editar && datos.aportes.some((a) => a.objetivoId === editar.id);

  function fechaMeta(): string | null {
    if (cuando === "nunca") return null;
    if (cuando === "otra") return fecha || null;
    const mes = sumarMeses(mesDe(hoy), Number(cuando));
    return fechaEnMes(mes, 31);
  }

  async function guardar() {
    const meta = leerMonto(texto);
    if (!nombre.trim()) return setError("Ponele un nombre.");
    if (!meta) return setError("Poné cuánto querés juntar.");
    const fila = { nombre: nombre.trim(), moneda, meta_centavos: meta, fecha_meta: fechaMeta() };
    const err = await cambiar((sb) => (editar ? sb.from("objetivos").update(fila).eq("id", editar.id) : sb.from("objetivos").insert(fila)));
    if (err) return setError(err);
    onGuardado(editar ? "Objetivo actualizado." : "Objetivo creado. Empezá con lo que puedas.");
    onCerrar();
  }

  async function archivar() {
    if (!editar) return;
    const err = await cambiar((sb) => sb.from("objetivos").update({ archivado: !editar.archivado }).eq("id", editar.id));
    if (err) return setError(err);
    onGuardado(editar.archivado ? "Objetivo recuperado." : "Objetivo archivado.");
    onCerrar();
  }

  async function borrar() {
    if (!editar) return;
    if (!confirmar) return setConfirmar(true);
    const err = await cambiar((sb) => sb.from("objetivos").delete().eq("id", editar.id));
    if (err) return setError(err);
    onGuardado("Objetivo borrado. Queda en el historial.");
    onCerrar();
  }

  return (
    <Hoja abierta onCerrar={onCerrar} titulo={editar ? "Editar objetivo" : "Nuevo objetivo"} extra={<SelectorMoneda valor={moneda} onElegir={setMoneda} />}>
      <Campo etiqueta="Nombre">
        <input value={nombre} maxLength={40} onChange={(e) => setNombre(e.target.value)} placeholder="Ej. Fondo de emergencia" className={estiloInput} />
      </Campo>
      <label className="flex items-baseline gap-2 border-b border-texto/20 pb-2.5">
        <span className="font-mono text-2xl text-texto-suave">{simbolo(moneda)}</span>
        <input
          aria-label="Cuánto querés juntar"
          inputMode="decimal"
          value={texto}
          onChange={(e) => setTexto(mientrasEscribe(e.target.value))}
          placeholder="0"
          className="min-w-0 flex-1 bg-transparent font-mono text-[36px] font-medium text-texto caret-acento placeholder:text-texto/20 focus:outline-none"
        />
      </label>
      <div className="flex flex-col gap-2">
        <span className="text-[13px] text-texto-suave">Para cuándo</span>
        <Chips
          opciones={[
            { valor: "nunca" as const, texto: "Sin fecha" },
            { valor: "6" as const, texto: "En 6 meses" },
            { valor: "12" as const, texto: "En 1 año" },
            { valor: "otra" as const, texto: "Otra" },
          ]}
          valor={cuando}
          onElegir={setCuando}
        />
        {cuando === "otra" && (
          <input type="date" aria-label="Fecha de la meta" value={fecha} min={hoy} onChange={(e) => setFecha(e.target.value)} className="h-10 rounded-full border border-texto/22 bg-transparent px-3 font-mono text-sm" />
        )}
      </div>
      {error && <p role="alert" className="text-sm text-[#E8957A]">{error}</p>}
      <Boton onClick={guardar}>Guardar</Boton>
      {editar && (
        <div className="-mt-2 flex justify-between">
          <button onClick={archivar} className="h-11 text-sm text-texto-suave">
            {editar.archivado ? "Recuperar" : "Archivar"}
          </button>
          <button onClick={borrar} className="h-11 text-sm text-[#E8957A]">
            {confirmar ? "¿Seguro? Tocá de nuevo" : tieneAportes ? "Borrar con sus ahorros" : "Borrar"}
          </button>
        </div>
      )}
    </Hoja>
  );
}

function LoLograste({ objetivo, onSeguir }: { objetivo: Objetivo; onSeguir: () => void }) {
  return (
    <div role="dialog" aria-label="Objetivo cumplido" className="cubrir pantalla-completa z-50 flex flex-col items-center justify-center gap-7 bg-fondo/80 px-9 text-center backdrop-blur-md">
      <div className="relative flex h-[120px] w-[120px] items-center justify-center">
        {[0, 0.8, 1.6].map((d) => (
          <span key={d} className="pulso absolute inset-0 rounded-full border-[1.5px] border-acento" style={{ animationDelay: `${d}s` }} />
        ))}
        <span className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-acento text-fondo">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </span>
      </div>
      <div className="flex flex-col gap-3">
        <span className="aparecer text-[44px] font-light tracking-[-0.03em]" style={{ animationDelay: ".2s" }}>
          Lo lograste.
        </span>
        <span className="aparecer text-base leading-[1.45] text-[#D6D1C7]" style={{ animationDelay: ".5s" }}>
          Completaste {objetivo.nombre.toLowerCase()}.<br />
          Lo que te propusiste, lo hiciste.
        </span>
      </div>
      <button onClick={onSeguir} className="aparecer h-[52px] rounded-full bg-texto px-10 text-[15px] font-medium text-fondo" style={{ animationDelay: ".9s" }}>
        Seguir
      </button>
    </div>
  );
}
