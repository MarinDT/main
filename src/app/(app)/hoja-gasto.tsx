"use client";

import { useState } from "react";
import Link from "next/link";
import { Boton, Chips, Hoja, Interruptor, Paso, SelectorMoneda, estiloInput } from "@/componentes/piezas";
import { diaMes, nombreMes, sumarDias } from "@/lib/fechas";
import { mesDe } from "@/lib/cuotas";
import { formatear, leerMonto, mientrasEscribe, simbolo } from "@/lib/plata";
import { primerVencimiento, tarjetaDe } from "@/lib/resumen";
import type { Gasto, Moneda } from "@/lib/modelo";
import { useDatos } from "./datos";

export interface GastoInicial {
  monto?: number;
  descripcion?: string;
  cuentaId?: string;
  cuotas?: number;
  moneda?: Moneda;
}

export interface GastoGuardado {
  id: string;
  etiqueta: string;
  mensaje: string;
  enCuotas: boolean;
  moneda: Moneda;
  monto: number;
  esTarjeta: boolean;
}

const OPCIONES_CUOTAS = [3, 6, 9, 12, 18];

/** Centavos → texto del campo de monto ("1.234,5"). */
function aTexto(centavos: number) {
  return mientrasEscribe(String(centavos / 100).replace(".", ","));
}

/** Hoja para cargar (o corregir) un gasto. Se monta abierta. */
export function HojaGasto({ editar, inicial, onCerrar, onGuardado }: {
  editar?: Gasto;
  inicial?: GastoInicial;
  onCerrar: () => void;
  onGuardado?: (g: GastoGuardado) => void;
}) {
  const { datos, hoy, cambiar } = useDatos();
  const cuentas = datos.cuentas.filter((c) => !c.archivada || c.id === editar?.cuentaId);
  const primera = cuentas.find((c) => c.id === (editar?.cuentaId ?? inicial?.cuentaId)) ?? cuentas[0];

  const [cuentaId, setCuentaId] = useState(primera?.id ?? "");
  const [moneda, setMoneda] = useState<Moneda>(editar?.moneda ?? inicial?.moneda ?? primera?.moneda ?? "ARS");
  const montoInicial = editar?.monto ?? inicial?.monto;
  const [texto, setTexto] = useState(montoInicial ? aTexto(montoInicial) : "");
  // Lo escrito arriba puede ser el total o lo de cada cuota.
  const [porCuota, setPorCuota] = useState(false);
  const [descripcion, setDescripcion] = useState(editar?.descripcion ?? inicial?.descripcion ?? "");
  const cuotasIniciales = editar?.cuotas ?? inicial?.cuotas ?? 1;
  const [enCuotas, setEnCuotas] = useState(cuotasIniciales > 1);
  const [cuotas, setCuotas] = useState(cuotasIniciales > 1 ? cuotasIniciales : 6);
  const [fecha, setFecha] = useState(editar?.fecha ?? hoy);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);

  const cuenta = cuentas.find((c) => c.id === cuentaId);
  const esTarjeta = !!cuenta && !!tarjetaDe(cuenta);
  const valor = leerMonto(texto);
  const n = esTarjeta && enCuotas ? cuotas : 1;
  const usaPorCuota = porCuota && n > 1;
  const monto = valor && (usaPorCuota ? valor * n : valor);

  /** Pasa lo escrito de total a por cuota (o al revés), para no tener que hacer la cuenta. */
  function elegirPorCuota(v: boolean) {
    if (v === porCuota) return;
    if (valor && n > 1) setTexto(aTexto(v ? Math.round(valor / n) : valor * n));
    setPorCuota(v);
  }

  /** Si deja de ser en cuotas, lo escrito vuelve a ser el total. */
  function dejarDeSerEnCuotas() {
    if (usaPorCuota && valor) setTexto(aTexto(valor * n));
    setPorCuota(false);
  }
  const resumen = cuenta && esTarjeta && fecha ? primerVencimiento(cuenta, fecha) : null;
  const sim = simbolo(moneda);

  const opcionesFecha = [
    { valor: hoy, texto: "Hoy" },
    { valor: sumarDias(hoy, -1), texto: "Ayer" },
  ];
  const esOtraFecha = fecha !== hoy && fecha !== sumarDias(hoy, -1);

  if (cuentas.length === 0) {
    return (
      <Hoja abierta titulo="Nuevo gasto" onCerrar={onCerrar}>
        <p className="text-[15px] leading-relaxed text-texto-suave">Primero cargá una tarjeta o una cuenta, así sé de dónde sale la plata.</p>
        <Link href="/tarjetas" className="flex h-[52px] items-center justify-center rounded-full bg-texto text-[15px] font-medium text-fondo">
          Cargar tarjetas y cuentas
        </Link>
      </Hoja>
    );
  }

  async function guardar() {
    if (!monto) return setError("Poné un monto.");
    if (!cuenta) return setError("Elegí de dónde sale.");
    if (!fecha || fecha > hoy) return setError("La fecha no puede ser futura.");
    setGuardando(true);
    setError(null);
    const fila = {
      cuenta_id: cuenta.id,
      fecha,
      monto_centavos: monto,
      moneda,
      cuotas: n,
      descripcion: descripcion.trim() || null,
    };
    const id = editar?.id ?? crypto.randomUUID();
    const err = await cambiar((sb) => (editar ? sb.from("gastos").update(fila).eq("id", editar.id) : sb.from("gastos").insert({ id, ...fila })));
    setGuardando(false);
    if (err) return setError(err);
    const por = usaPorCuota && valor ? valor : Math.round(monto / n);
    const etiqueta = n > 1 ? `${n} × ${formatear(por, moneda)}` : `− ${formatear(monto, moneda)}`;
    const mensaje = editar
      ? "Gasto corregido."
      : n > 1 && resumen
        ? `${n} cuotas programadas · 1ª en ${nombreMes(mesDe(resumen.vencimiento))}`
        : esTarjeta && resumen
          ? `Guardado en ${cuenta.nombre} · vence el ${diaMes(resumen.vencimiento)}`
          : `Guardado en ${cuenta.nombre}`;
    onGuardado?.({ id, etiqueta, mensaje, enCuotas: n > 1, moneda, monto, esTarjeta });
    onCerrar();
  }

  async function borrar() {
    if (!editar) return;
    if (!confirmarBorrar) return setConfirmarBorrar(true);
    setGuardando(true);
    const err = await cambiar((sb) => sb.from("gastos").delete().eq("id", editar.id));
    setGuardando(false);
    if (err) return setError(err);
    onGuardado?.({ id: editar.id, etiqueta: "", mensaje: "Gasto borrado. Queda en el historial.", enCuotas: false, moneda, monto: 0, esTarjeta });
    onCerrar();
  }

  return (
    <Hoja abierta titulo={editar ? "Corregir gasto" : "Nuevo gasto"} onCerrar={onCerrar} extra={<SelectorMoneda valor={moneda} onElegir={setMoneda} />}>
      <label className="flex items-baseline gap-2 border-b border-texto/20 pb-2.5">
        <span className="font-mono text-2xl text-texto-suave">{sim}</span>
        <input
          aria-label="Monto"
          inputMode="decimal"
          autoFocus={!editar}
          value={texto}
          onChange={(e) => setTexto(mientrasEscribe(e.target.value))}
          placeholder="0"
          className="min-w-0 flex-1 bg-transparent font-mono text-[44px] font-medium text-texto caret-acento placeholder:text-texto/20 focus:outline-none"
        />
        {usaPorCuota && <span className="flex-none font-mono text-sm text-acento">c/cuota</span>}
      </label>

      <input
        aria-label="En qué"
        value={descripcion}
        maxLength={80}
        onChange={(e) => setDescripcion(e.target.value)}
        placeholder="¿En qué? (opcional)"
        className={estiloInput}
      />

      <Chips
        opciones={cuentas.map((c) => ({ valor: c.id, texto: c.nombre }))}
        valor={cuentaId}
        onElegir={(id) => {
          setCuentaId(id);
          const c = cuentas.find((x) => x.id === id);
          if (c && !editar) setMoneda(c.moneda);
          if (c && !tarjetaDe(c)) dejarDeSerEnCuotas();
        }}
      />

      {esTarjeta && (
        <>
          <Interruptor
            prendido={enCuotas}
            onCambiar={(v) => {
              if (!v) dejarDeSerEnCuotas();
              setEnCuotas(v);
            }}
          >
            En cuotas
          </Interruptor>
          {enCuotas && (
            <div className="-mt-2 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-[15px] text-texto-suave">Cantidad de cuotas</span>
                <Paso valor={cuotas} onCambiar={setCuotas} min={2} max={72} etiqueta="Cuotas" acento />
              </div>
              <Chips llenar mono opciones={OPCIONES_CUOTAS.map((k) => ({ valor: k, texto: String(k) }))} valor={cuotas} onElegir={setCuotas} />
              <div className="flex items-center justify-between gap-3">
                <span className="text-[13px] text-texto-suave">El monto de arriba es</span>
                <Chips
                  opciones={[
                    { valor: "total", texto: "El total" },
                    { valor: "cuota", texto: "Cada cuota" },
                  ]}
                  valor={porCuota ? "cuota" : "total"}
                  onElegir={(v) => elegirPorCuota(v === "cuota")}
                />
              </div>
            </div>
          )}
          {monto && resumen && (
            <span className="-mt-2 font-mono text-xs leading-relaxed text-acento">
              {n > 1
                ? `${n} × ${formatear(usaPorCuota && valor ? valor : Math.round(monto / n), moneda)} = ${formatear(monto, moneda)} · 1ª cuota en el resumen que vence el ${diaMes(resumen.vencimiento)}`
                : `Entra en el resumen que vence el ${diaMes(resumen.vencimiento)}`}
            </span>
          )}
        </>
      )}

      <div className="flex flex-col gap-2">
        <span className="text-[13px] text-texto-suave">Cuándo</span>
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
        {enCuotas && esTarjeta && <span className="text-xs text-texto-tenue">¿Una compra vieja que todavía estás pagando? Poné el día en que la hiciste.</span>}
      </div>

      {error && <p role="alert" className="text-sm text-[#E8957A]">{error}</p>}

      <Boton onClick={guardar} deshabilitado={guardando}>
        {guardando ? "Guardando…" : editar ? "Guardar cambios" : "Guardar"}
      </Boton>
      {editar && (
        <button onClick={borrar} disabled={guardando} className="-mt-2 h-11 text-sm text-[#E8957A]">
          {confirmarBorrar ? "¿Seguro? Tocá de nuevo para borrar" : "Borrar gasto"}
        </button>
      )}
    </Hoja>
  );
}
