"use client";

import { useState } from "react";
import { Boton, BotonBorrar, Chips, Hoja } from "@/componentes/piezas";
import { mesDe } from "@/lib/cuotas";
import { diaMes, nombreMes } from "@/lib/fechas";
import { formatear, leerMonto, mientrasEscribe, simbolo } from "@/lib/plata";
import type { Cuenta, Fecha, Mes, Moneda, PagoResumen, PorMoneda } from "@/lib/modelo";
import { useDatos } from "./datos";

// Pagar la tarjeta es el gasto: el día del pago y por lo que se pagó baja el
// disponible. El monto viene puesto con la suma de las cuotas, pero el banco
// puede cobrar otra cosa (intereses, impuestos, compras sin cargar).

export interface PagoGuardado {
  mensaje: string;
  /** Vuelve todo como estaba. Devuelve el error, si hubo. */
  deshacer: () => Promise<string | null>;
  /** Se pagó (no se borró ni se corrigió): para festejar las compras que terminan. */
  nuevo: boolean;
}

/** La fila de Supabase de un pago, para poder volverlo a dejar como estaba. */
function filaDe(p: PagoResumen) {
  return { cuenta_id: p.cuentaId, periodo: p.periodo, fecha: p.fecha, monto_ars: p.monto?.ARS ?? null, monto_usd: p.monto?.USD ?? null };
}

function aTexto(centavos: number) {
  return centavos > 0 ? mientrasEscribe(String(centavos / 100).replace(".", ",")) : "";
}

export function HojaPago({ cuenta, periodo, vencimiento, sugerido, pago, onCerrar, onGuardado }: {
  cuenta: Cuenta;
  periodo: Mes;
  vencimiento: Fecha;
  /** La suma de las cuotas del resumen. */
  sugerido: PorMoneda;
  /** Si ya está pagado: se corrige o se borra. */
  pago?: PagoResumen | null;
  onCerrar: () => void;
  onGuardado: (p: PagoGuardado) => void;
}) {
  const { hoy, cambiar } = useDatos();
  const inicial = pago?.monto ?? sugerido;
  const monedas: Moneda[] = inicial.USD > 0 || sugerido.USD > 0 ? (inicial.ARS > 0 || sugerido.ARS > 0 ? ["ARS", "USD"] : ["USD"]) : ["ARS"];
  const [textos, setTextos] = useState<Record<Moneda, string>>({ ARS: aTexto(inicial.ARS), USD: aTexto(inicial.USD) });
  const [fecha, setFecha] = useState<Fecha>(pago?.fecha ?? hoy);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const monto: PorMoneda = { ARS: leerMonto(textos.ARS) ?? 0, USD: leerMonto(textos.USD) ?? 0 };
  const total = monedas.filter((m) => monto[m] > 0).map((m) => formatear(monto[m], m)).join(" + ");
  const yaVencio = vencimiento < hoy;
  const opcionesFecha = [{ valor: hoy, texto: "Hoy" }, ...(yaVencio ? [{ valor: vencimiento, texto: `El día que venció (${diaMes(vencimiento)})` }] : [])];
  const esOtraFecha = !opcionesFecha.some((o) => o.valor === fecha);

  async function guardar() {
    if (monto.ARS === 0 && monto.USD === 0) return setError("Poné cuánto pagaste.");
    if (!fecha || fecha > hoy) return setError("La fecha no puede ser futura.");
    setGuardando(true);
    setError(null);
    const fila = { fecha, monto_ars: monto.ARS, monto_usd: monto.USD };
    const antes = pago;
    const id = antes?.id ?? crypto.randomUUID();
    const err = await cambiar((sb) =>
      antes ? sb.from("pagos_resumen").update(fila).eq("id", antes.id) : sb.from("pagos_resumen").insert({ id, cuenta_id: cuenta.id, periodo, ...fila }),
    );
    setGuardando(false);
    if (err) return setError(err);
    onGuardado({
      mensaje: antes ? "Pago corregido." : `Pagaste ${total} de ${cuenta.nombre}.`,
      nuevo: !antes,
      deshacer: () =>
        cambiar((sb) => (antes ? sb.from("pagos_resumen").update(filaDe(antes)).eq("id", antes.id) : sb.from("pagos_resumen").delete().eq("id", id))),
    });
    onCerrar();
  }

  async function borrar() {
    if (!pago) return;
    const antes = pago;
    setGuardando(true);
    const err = await cambiar((sb) => sb.from("pagos_resumen").delete().eq("id", antes.id));
    setGuardando(false);
    if (err) return setError(err);
    onGuardado({
      mensaje: `Pago de ${cuenta.nombre} borrado: vuelve a quedar sin pagar.`,
      nuevo: false,
      deshacer: () => cambiar((sb) => sb.from("pagos_resumen").insert({ id: antes.id, ...filaDe(antes) })),
    });
    onCerrar();
  }

  return (
    <Hoja abierta titulo={pago ? `Pago de ${cuenta.nombre}` : `Pagar ${cuenta.nombre}`} onCerrar={onCerrar} extra={pago ? <BotonBorrar onClick={borrar} deshabilitado={guardando} /> : undefined}>
      <span className="-mt-3 text-sm text-texto-suave">
        Resumen de {nombreMes(mesDe(vencimiento))} · {yaVencio ? "venció" : "vence"} el {diaMes(vencimiento)}
      </span>

      {monedas.map((m) => (
        <div key={m} className="flex flex-col gap-1">
          <label className="flex items-baseline gap-2 border-b border-texto/20 pb-2.5">
            <span className="font-mono text-2xl text-texto-suave">{simbolo(m)}</span>
            <input
              aria-label={`Monto pagado en ${m === "ARS" ? "pesos" : "dólares"}`}
              inputMode="decimal"
              value={textos[m]}
              onChange={(e) => setTextos((t) => ({ ...t, [m]: mientrasEscribe(e.target.value) }))}
              placeholder="0"
              className="min-w-0 flex-1 bg-transparent font-mono text-[40px] font-medium text-texto caret-acento placeholder:text-texto/20 focus:outline-none"
            />
          </label>
          {sugerido[m] > 0 && monto[m] !== sugerido[m] && (
            <button onClick={() => setTextos((t) => ({ ...t, [m]: aTexto(sugerido[m]) }))} className="self-start py-1 text-xs text-acento">
              Las cuotas suman {formatear(sugerido[m], m)} · usar ese
            </button>
          )}
        </div>
      ))}
      <span className="-mt-2 text-xs leading-relaxed text-texto-tenue">
        Poné lo que dice el resumen del banco: si trae intereses o impuestos, también cuentan.
      </span>

      <div className="flex flex-col gap-2">
        <span className="text-[13px] text-texto-suave">Cuándo lo pagaste</span>
        <div className="flex flex-wrap items-center gap-2">
          <Chips opciones={opcionesFecha} valor={esOtraFecha ? "" : fecha} onElegir={setFecha} />
          <input
            type="date"
            aria-label="Otra fecha"
            value={fecha}
            max={hoy}
            onChange={(e) => e.target.value && setFecha(e.target.value)}
            className="h-9 rounded-full border px-3 font-mono text-[13px]"
            style={esOtraFecha ? { background: "var(--texto)", color: "var(--fondo)", borderColor: "var(--texto)" } : { background: "transparent", color: "var(--texto-suave)", borderColor: "rgba(237,233,225,.22)" }}
          />
        </div>
        <span className="text-xs text-texto-tenue">Baja tu disponible del mes en que lo pagaste.</span>
      </div>

      {error && <p role="alert" className="text-sm text-[#E8957A]">{error}</p>}

      <Boton onClick={guardar} deshabilitado={guardando}>
        {guardando ? "Guardando…" : pago ? "Guardar cambios" : total ? `Pagar ${total}` : "Pagar"}
      </Boton>
    </Hoja>
  );
}
