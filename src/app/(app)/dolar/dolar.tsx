"use client";

import { useMemo, useState } from "react";
import { Pantalla, Tarjeta, estiloInput, useAviso } from "@/componentes/piezas";
import { brecha, conPropios, convertir, haceCuanto, leerDecimal, PAISES, precio, valorAlVender, variacion, type Cotizacion, type Pais, type Propios, type PuntoHistoria } from "@/lib/dolar";
import { diaMes } from "@/lib/fechas";
import { formatear } from "@/lib/plata";
import { useNumeros } from "../numeros";
import { sinOcultos, sinPropios, useCotizaciones, useGuardado, useHistoria } from "./cotizaciones";

// Cotizaciones del dólar por país, con valores propios, un conversor y, para
// Argentina, la brecha y los últimos 90 días. Es solo información: nunca se
// mezcla con los totales de la app (pesos y dólares siguen separados).

const COLOR = { blue: "#5B8FD0", oficial: "#C98A35" };

export function Dolar() {
  const numeros = useNumeros();
  const { decir, aviso } = useAviso();
  const [pais, setPais] = useGuardado<Pais>("main.dolar.pais", "ar");
  const [propios, setPropios] = useGuardado<Propios>(`main.dolar.propios.${pais}`, sinPropios);
  const [ocultos, setOcultos] = useGuardado<string[]>(`main.dolar.ocultos.${pais}`, sinOcultos);
  const [editando, setEditando] = useState(false);
  const { datos, cargando, error, actualizar } = useCotizaciones(pais);
  const moneda = PAISES.find((p) => p.valor === pais)?.moneda ?? "";

  const todas = useMemo(() => conPropios(datos ?? [], propios), [datos, propios]);
  const visibles = todas.filter((c) => !ocultos.includes(c.id));
  const oficial = todas.find((c) => c.id === "oficial") ?? null;
  const ultima = (datos ?? []).map((c) => c.actualizada).filter(Boolean).sort().at(-1) ?? null;

  function cambiarPropio(id: string, campo: "compra" | "venta", texto: string, original: Cotizacion | undefined) {
    const actual = propios[id] ?? { compra: original?.compra ?? null, venta: original?.venta ?? null };
    const valor = texto.trim() === "" ? null : leerDecimal(texto);
    if (texto.trim() !== "" && valor === null) return decir("No entendí ese número. Probá con 1.660 o 1660,50.");
    setPropios({ ...propios, [id]: { ...actual, [campo]: valor } });
  }

  function volverAlDeLaApi(id: string) {
    const resto = { ...propios };
    delete resto[id];
    setPropios(resto);
  }

  return (
    <Pantalla
      titulo="Dólar"
      bajada="Cotizaciones del día. Son solo para mirar: nunca se mezclan con tus números."
      accion={
        <button onClick={() => setEditando((e) => !e)} className="flex h-9 flex-none items-center rounded-full border border-texto/25 bg-fondo/40 px-3.5 text-[13px]">
          {editando ? "Listo" : "Editar"}
        </button>
      }
    >
      <div className="aparecer -mx-6 flex gap-2 overflow-x-auto px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" style={{ animationDelay: ".08s" }}>
        {PAISES.map((p) => {
          const on = p.valor === pais;
          return (
            <button
              key={p.valor}
              aria-pressed={on}
              onClick={() => setPais(p.valor)}
              className="h-8 flex-none rounded-full border px-3 text-[13px]"
              style={on ? { background: "var(--texto)", borderColor: "var(--texto)", color: "var(--fondo)" } : { borderColor: "rgba(237,233,225,.22)", background: "rgba(12,12,13,.3)" }}
            >
              {p.texto}
            </button>
          );
        })}
      </div>

      <Tarjeta className="aparecer flex flex-col px-4 pb-2 pt-3.5">
        <div className="grid grid-cols-[minmax(0,1fr)_84px_84px] gap-2 pb-1 font-mono text-[10px] tracking-[0.16em] text-texto-suave">
          <span>{pais === "ar" ? "DÓLAR" : `EN ${moneda}`}</span>
          <span className="text-right">COMPRA</span>
          <span className="text-right">VENTA</span>
        </div>
        {!datos && cargando && <span className="py-4 text-sm text-texto-suave">Buscando cotizaciones…</span>}
        {!datos && !cargando && error && <span className="py-4 text-sm text-texto-suave">No pude bajar las cotizaciones. Revisá la conexión y probá de nuevo.</span>}
        {(editando ? todas : visibles).map((c) => {
          const oculto = ocultos.includes(c.id);
          const b = pais === "ar" && c.id !== "oficial" && oficial ? brecha(oficial.venta, c.venta) : null;
          const original = datos?.find((x) => x.id === c.id);
          return (
            <div key={c.id} className={`grid grid-cols-[minmax(0,1fr)_84px_84px] items-center gap-2 border-t border-white/[.08] py-2.5 ${oculto ? "opacity-45" : ""}`}>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-[15px]">{c.nombre}</span>
                <span className="truncate text-[11px] text-texto-tenue">
                  {c.propia ? <span className="text-acento">tu valor</span> : haceCuanto(c.actualizada, new Date())}
                  {b !== null && !editando ? ` · ${b > 0 ? "+" : b < 0 ? "−" : ""}${precio(Math.abs(b))}% vs oficial` : ""}
                </span>
                {editando && (
                  <span className="flex gap-3 pt-1 text-[12px]">
                    <button onClick={() => setOcultos(oculto ? ocultos.filter((x) => x !== c.id) : [...ocultos, c.id])} className="text-texto-suave underline-offset-2 hover:underline">
                      {oculto ? "Mostrar" : "Ocultar"}
                    </button>
                    {c.propia && (
                      <button onClick={() => volverAlDeLaApi(c.id)} className="text-acento">
                        {original ? "Usar el de la API" : "Quitar"}
                      </button>
                    )}
                  </span>
                )}
              </span>
              {editando ? (
                <>
                  <EditarPrecio key={`${c.id}-c-${c.compra}`} valor={c.compra} etiqueta={`${c.nombre}: compra`} onCambiar={(t) => cambiarPropio(c.id, "compra", t, original)} />
                  <EditarPrecio key={`${c.id}-v-${c.venta}`} valor={c.venta} etiqueta={`${c.nombre}: venta`} onCambiar={(t) => cambiarPropio(c.id, "venta", t, original)} />
                </>
              ) : (
                <>
                  <span className="text-right font-mono text-sm text-texto-suave">{precio(c.compra)}</span>
                  <span className="text-right font-mono text-[15px]">{precio(c.venta)}</span>
                </>
              )}
            </div>
          );
        })}
        {editando && <AgregarPropio onAgregar={(nombre, venta) => setPropios({ ...propios, [nombre]: { compra: null, venta } })} existe={(n) => todas.some((c) => c.id === n)} />}
        <div className="flex items-center justify-between border-t border-white/[.08] pt-2 text-[11px] text-texto-tenue">
          <span>
            {error ? "Sin conexión: muestro la última que bajé" : ultima ? `DolarApi · actualizado ${haceCuanto(ultima, new Date())}` : "DolarApi"}
          </span>
          <button onClick={actualizar} disabled={cargando} className="-my-2 h-9 px-1 text-texto-suave disabled:opacity-50">
            {cargando ? "…" : "Actualizar"}
          </button>
        </div>
      </Tarjeta>

      {visibles.length > 0 && <Conversor cotizaciones={visibles} moneda={moneda} pais={pais} />}

      {pais === "ar" && numeros && numeros.ahorrado.USD > 0 && (
        <TusDolares dolares={numeros.ahorrado.USD / 100} cotizaciones={visibles} />
      )}

      {pais === "ar" && <Historia />}

      {aviso}
    </Pantalla>
  );
}

/** Un precio editable: se guarda al salir del campo. */
function EditarPrecio({ valor, etiqueta, onCambiar }: { valor: number | null; etiqueta: string; onCambiar: (texto: string) => void }) {
  const [texto, setTexto] = useState(valor === null ? "" : precio(valor));
  return (
    <input
      value={texto}
      inputMode="decimal"
      aria-label={etiqueta}
      onChange={(e) => setTexto(e.target.value)}
      onBlur={() => texto !== (valor === null ? "" : precio(valor)) && onCambiar(texto)}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
      className={`${estiloInput} h-9 w-full text-right font-mono text-sm`}
    />
  );
}

function AgregarPropio({ onAgregar, existe }: { onAgregar: (nombre: string, venta: number) => void; existe: (nombre: string) => boolean }) {
  const [nombre, setNombre] = useState("");
  const [venta, setVenta] = useState("");
  const v = leerDecimal(venta);
  const n = nombre.trim();
  const valido = n !== "" && v !== null && !existe(n);
  return (
    <div className="flex flex-col gap-2 border-t border-white/[.08] py-3">
      <span className="text-[12px] text-texto-suave">Agregar uno tuyo (por ejemplo, el que te pasa tu financiera)</span>
      <div className="grid grid-cols-[minmax(0,1fr)_84px_auto] items-end gap-2">
        <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre" aria-label="Nombre de la cotización" maxLength={24} className={`${estiloInput} h-9 text-sm`} />
        <input value={venta} onChange={(e) => setVenta(e.target.value)} placeholder="Venta" inputMode="decimal" aria-label="Precio de venta" className={`${estiloInput} h-9 text-right font-mono text-sm`} />
        <button
          disabled={!valido}
          onClick={() => {
            if (!valido || v === null) return;
            onAgregar(n, v);
            setNombre("");
            setVenta("");
          }}
          className="h-8 rounded-full bg-texto px-3 text-xs font-medium text-fondo disabled:opacity-40"
        >
          Agregar
        </button>
      </div>
    </div>
  );
}

function Conversor({ cotizaciones, moneda, pais }: { cotizaciones: Cotizacion[]; moneda: string; pais: Pais }) {
  const [elegida, setElegida] = useState<string | null>(null);
  const [desde, setDesde] = useState<"usd" | "local">("usd");
  const [texto, setTexto] = useState("100");
  // En otros países la lista trae varias monedas: el conversor usa la elegida (dólar por defecto).
  const c = cotizaciones.find((x) => x.id === elegida) ?? cotizaciones.find((x) => x.id === (pais === "ar" ? "blue" : "USD")) ?? cotizaciones[0];
  const monto = leerDecimal(texto) ?? 0;
  const resultado = c ? convertir(monto, desde, c) : null;
  const unidad = pais === "ar" ? "US$" : c?.id.split("-")[0] ?? "US$";
  const local = pais === "ar" ? "$" : moneda;
  const fmt = (n: number) => new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(n);
  return (
    <Tarjeta className="aparecer flex flex-col gap-3 px-4 py-3.5">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[11px] tracking-[0.16em] text-texto-suave">CONVERSOR</span>
        <button onClick={() => setDesde((d) => (d === "usd" ? "local" : "usd"))} className="flex h-8 items-center gap-1.5 rounded-full border border-texto/22 px-3 font-mono text-xs" aria-label="Invertir la conversión">
          {desde === "usd" ? `${unidad} → ${local}` : `${local} → ${unidad}`}
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4" />
          </svg>
        </button>
      </div>
      <label className="flex items-baseline gap-2">
        <span className="font-mono text-lg text-texto-suave">{desde === "usd" ? unidad : local}</span>
        <input value={texto} onChange={(e) => setTexto(e.target.value)} inputMode="decimal" aria-label="Monto a convertir" className={`${estiloInput} min-w-0 flex-1 font-mono text-[22px]`} />
      </label>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {cotizaciones.map((x) => {
          const on = x.id === c?.id;
          return (
            <button
              key={x.id}
              aria-pressed={on}
              onClick={() => setElegida(x.id)}
              className="h-8 flex-none rounded-full border px-3 text-[13px]"
              style={on ? { background: "var(--acento)", borderColor: "var(--acento)", color: "var(--fondo)" } : { borderColor: "rgba(237,233,225,.22)" }}
            >
              {x.nombre}
            </button>
          );
        })}
      </div>
      <span className="font-mono text-[28px] font-medium leading-none tracking-[-0.02em]" aria-live="polite">
        {resultado === null ? "—" : `${desde === "usd" ? local : unidad} ${fmt(resultado)}`}
      </span>
      {c && <span className="text-[11px] text-texto-tenue">A precio de venta del {c.nombre.toLowerCase()}: {precio(c.venta ?? c.compra)}</span>}
    </Tarjeta>
  );
}

function TusDolares({ dolares, cotizaciones }: { dolares: number; cotizaciones: Cotizacion[] }) {
  const filas = cotizaciones
    .filter((c) => ["blue", "bolsa", "oficial"].includes(c.id))
    .map((c) => ({ c, valor: valorAlVender(dolares, c) }))
    .filter((x) => x.valor !== null);
  if (filas.length === 0) return null;
  return (
    <Tarjeta className="aparecer flex flex-col gap-2 px-4 py-3.5">
      <span className="font-mono text-[11px] tracking-[0.16em] text-texto-suave">TUS DÓLARES AHORRADOS</span>
      <span className="text-sm">
        Tenés <span className="font-mono">{formatear(Math.round(dolares * 100), "USD")}</span> en tus objetivos. Si los vendieras hoy:
      </span>
      {filas.map(({ c, valor }) => (
        <span key={c.id} className="flex justify-between border-t border-white/[.08] pt-2 text-sm">
          <span className="text-texto-suave">al {c.nombre}</span>
          <span className="font-mono">{formatear(Math.round((valor ?? 0) * 100))}</span>
        </span>
      ))}
      <span className="text-[11px] text-texto-tenue">Es una referencia: en Ahorro siguen contando como dólares.</span>
    </Tarjeta>
  );
}

/** Blue y oficial en los últimos 90 días: dos líneas en la misma escala, con la brecha al pasar el dedo. */
function Historia() {
  const blue = useHistoria("blue");
  const oficial = useHistoria("oficial");
  const [marca, setMarca] = useState<number | null>(null);
  const b = blue.datos ?? [];
  const o = oficial.datos ?? [];
  if (b.length < 2 || o.length < 2) {
    if (blue.cargando || oficial.cargando) return <span className="text-sm text-texto-suave">Buscando los últimos 90 días…</span>;
    return null;
  }
  // Fechas comunes a las dos series, para comparar el mismo día.
  const deOficial = new Map(o.map((p) => [p.fecha, p.venta]));
  const puntos = b.filter((p) => deOficial.has(p.fecha)).map((p) => ({ fecha: p.fecha, blue: p.venta, oficial: deOficial.get(p.fecha) ?? 0 }));
  if (puntos.length < 2) return null;
  const W = 320;
  const H = 120;
  const arriba = 10;
  const abajo = 18;
  const valores = puntos.flatMap((p) => [p.blue, p.oficial]);
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  const rango = max - min || 1;
  const x = (i: number) => (i / (puntos.length - 1)) * (W - 40);
  const y = (v: number) => arriba + (1 - (v - min) / rango) * (H - arriba - abajo);
  const linea = (k: "blue" | "oficial") => puntos.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(p[k]).toFixed(1)}`).join(" ");
  const ult = puntos[puntos.length - 1];
  const sel = marca === null ? null : puntos[marca];
  const varBlue = variacion(puntos.map((p) => ({ fecha: p.fecha, venta: p.blue })) as PuntoHistoria[]);
  const varOficial = variacion(puntos.map((p) => ({ fecha: p.fecha, venta: p.oficial })) as PuntoHistoria[]);

  function mover(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    setMarca(Math.max(0, Math.min(puntos.length - 1, Math.round((px / (W - 40)) * (puntos.length - 1)))));
  }

  return (
    <Tarjeta className="aparecer flex flex-col gap-3 px-4 py-3.5">
      <div className="flex items-baseline justify-between">
        <span className="font-mono text-[11px] tracking-[0.16em] text-texto-suave">ÚLTIMOS {puntos.length} DÍAS</span>
        <span className="font-mono text-[11px] text-texto-suave">brecha hoy {precio(brecha(ult.oficial, ult.blue))}%</span>
      </div>
      <div className="flex gap-4 text-xs text-texto-suave">
        {(["blue", "oficial"] as const).map((k) => (
          <span key={k} className="flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded-full" style={{ background: COLOR[k] }} />
            {k === "blue" ? "Blue" : "Oficial"}
            <span className="font-mono text-texto">
              {(() => {
                const v = k === "blue" ? varBlue : varOficial;
                return v === null ? "" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${precio(Math.abs(v))}%`;
              })()}
            </span>
          </span>
        ))}
      </div>
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full touch-pan-y overflow-visible"
          role="img"
          aria-label={`Blue de ${precio(puntos[0].blue)} a ${precio(ult.blue)}; oficial de ${precio(puntos[0].oficial)} a ${precio(ult.oficial)}`}
          onPointerMove={mover}
          onPointerDown={mover}
          onPointerLeave={() => setMarca(null)}
        >
          <line x1="0" x2={W - 40} y1={H - abajo} y2={H - abajo} stroke="rgba(237,233,225,.18)" />
          <text x="0" y={H - 4} className="fill-[#8E8A82] font-mono text-[9px]">{diaMes(puntos[0].fecha)}</text>
          <text x={W - 40} y={H - 4} textAnchor="end" className="fill-[#8E8A82] font-mono text-[9px]">{diaMes(ult.fecha)}</text>
          {(["oficial", "blue"] as const).map((k) => (
            <path key={k} d={linea(k)} fill="none" stroke={COLOR[k]} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {/* Etiquetas directas al final de cada línea. */}
          {(["blue", "oficial"] as const).map((k) => {
            const yy = y(ult[k]);
            const otro = y(ult[k === "blue" ? "oficial" : "blue"]);
            const ajuste = Math.abs(yy - otro) < 12 ? (yy < otro ? -6 : 6) : 0;
            return (
              <text key={k} x={W - 34} y={yy + 3 + ajuste} className="fill-[#EDE9E1] font-mono text-[10px]">
                {precio(Math.round(ult[k]))}
              </text>
            );
          })}
          {sel && marca !== null && (
            <g>
              <line x1={x(marca)} x2={x(marca)} y1={arriba - 4} y2={H - abajo} stroke="rgba(237,233,225,.4)" />
              {(["blue", "oficial"] as const).map((k) => (
                <circle key={k} cx={x(marca)} cy={y(sel[k])} r="4" fill={COLOR[k]} stroke="#161615" strokeWidth="2" />
              ))}
            </g>
          )}
        </svg>
        {sel && marca !== null && (
          <div
            className="pointer-events-none absolute top-0 rounded-lg border border-white/12 bg-[rgba(22,22,21,.94)] px-2.5 py-1.5 font-mono text-[11px] leading-relaxed"
            style={{ left: `${(x(marca) / W) * 100}%`, transform: `translateX(${marca > puntos.length / 2 ? "-105%" : "5%"})` }}
          >
            <div className="text-texto-suave">{diaMes(sel.fecha)}</div>
            <div>Blue {precio(sel.blue)}</div>
            <div>Oficial {precio(sel.oficial)}</div>
            <div className="text-texto-suave">brecha {precio(brecha(sel.oficial, sel.blue))}%</div>
          </div>
        )}
      </div>
      <span className="text-[11px] text-texto-tenue">Precio de venta, de ArgentinaDatos. Tocá el gráfico para ver cada día.</span>
    </Tarjeta>
  );
}
