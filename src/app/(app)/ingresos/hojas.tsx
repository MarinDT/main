"use client";

import { useState } from "react";
import Link from "next/link";
import { Boton, BotonBorrar, Campo, Chips, Hoja, Interruptor, Paso, SelectorMoneda, estiloInput } from "@/componentes/piezas";
import { sumarDias } from "@/lib/fechas";
import { leerMonto, mientrasEscribe, simbolo } from "@/lib/plata";
import type { Categoria, Ingreso, Moneda, Suscripcion } from "@/lib/modelo";
import { SelectorCategoria } from "../categorias";
import { useDatos } from "../datos";

const CONCEPTOS = ["Sueldo", "Freelance", "Venta", "Otro"];

const montoATexto = (centavos?: number) => (centavos ? mientrasEscribe(String(centavos / 100).replace(".", ",")) : "");

function CampoMonto({ texto, onTexto, moneda }: { texto: string; onTexto: (t: string) => void; moneda: Moneda }) {
  return (
    <label className="flex items-baseline gap-2 border-b border-texto/20 pb-2.5">
      <span className="font-mono text-2xl text-texto-suave">{simbolo(moneda)}</span>
      <input
        aria-label="Monto"
        inputMode="decimal"
        value={texto}
        onChange={(e) => onTexto(mientrasEscribe(e.target.value))}
        placeholder="0"
        className="min-w-0 flex-1 bg-transparent font-mono text-[40px] font-medium text-texto caret-acento placeholder:text-texto/20 focus:outline-none"
      />
    </label>
  );
}

/** Para deshacer: la fila de Supabase de un ingreso tal como estaba. */
function filaIngreso(i: Ingreso) {
  return { cuenta_id: i.cuentaId, fecha: i.fecha, monto_centavos: i.monto, moneda: i.moneda, concepto: i.concepto, se_repite: i.seRepite };
}

export function HojaIngreso({ editar, inicial, onCerrar, onGuardado }: {
  editar?: Ingreso;
  inicial?: Partial<Ingreso>;
  onCerrar: () => void;
  /** `deshacer` deja todo como estaba antes de guardar o borrar. */
  onGuardado: (texto: string, moneda: Moneda, deshacer: () => Promise<string | null>) => void;
}) {
  const { datos, hoy, cambiar } = useDatos();
  const cuentas = datos.cuentas.filter((c) => c.tipo === "cuenta" && (!c.archivada || c.id === editar?.cuentaId));
  const base = editar ?? inicial;
  const [cuentaId, setCuentaId] = useState(base?.cuentaId ?? cuentas[0]?.id ?? "");
  const [moneda, setMoneda] = useState<Moneda>(base?.moneda ?? cuentas[0]?.moneda ?? "ARS");
  const [texto, setTexto] = useState(montoATexto(base?.monto));
  const [concepto, setConcepto] = useState(base?.concepto ?? "Sueldo");
  const [otroConcepto, setOtroConcepto] = useState(base?.concepto && !CONCEPTOS.includes(base.concepto) ? base.concepto : "");
  const [seRepite, setSeRepite] = useState(base?.seRepite ?? false);
  const [fecha, setFecha] = useState(editar?.fecha ?? hoy);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const esOtro = !CONCEPTOS.slice(0, 3).includes(concepto);

  if (cuentas.length === 0) {
    return (
      <Hoja abierta titulo="Nuevo ingreso" onCerrar={onCerrar}>
        <p className="text-[15px] leading-relaxed text-texto-suave">Primero cargá la cuenta donde cobrás (Mercado Pago, banco, efectivo).</p>
        <Link href="/tarjetas" className="flex h-[52px] items-center justify-center rounded-full bg-texto text-[15px] font-medium text-fondo">
          Cargar una cuenta
        </Link>
      </Hoja>
    );
  }

  async function guardar() {
    const monto = leerMonto(texto);
    if (!monto) return setError("Poné un monto.");
    if (!cuentaId) return setError("Elegí dónde lo cobraste.");
    const nombre = (esOtro ? otroConcepto.trim() || "Otro" : concepto).slice(0, 40);
    setGuardando(true);
    const fila = { cuenta_id: cuentaId, fecha, monto_centavos: monto, moneda, concepto: nombre, se_repite: seRepite };
    const id = editar?.id ?? crypto.randomUUID();
    const antes = editar;
    const err = await cambiar((sb) => (antes ? sb.from("ingresos").update(fila).eq("id", antes.id) : sb.from("ingresos").insert({ id, ...fila })));
    setGuardando(false);
    if (err) return setError(err);
    onGuardado(antes ? "Ingreso corregido." : `${nombre} guardado.`, moneda, () =>
      cambiar((sb) => (antes ? sb.from("ingresos").update(filaIngreso(antes)).eq("id", antes.id) : sb.from("ingresos").delete().eq("id", id))),
    );
    onCerrar();
  }

  async function borrar() {
    if (!editar) return;
    const antes = editar;
    const err = await cambiar((sb) => sb.from("ingresos").delete().eq("id", antes.id));
    if (err) return setError(err);
    onGuardado("Ingreso borrado.", antes.moneda, () => cambiar((sb) => sb.from("ingresos").insert({ id: antes.id, ...filaIngreso(antes) })));
    onCerrar();
  }

  return (
    <Hoja
      abierta
      onCerrar={onCerrar}
      titulo={editar ? "Corregir ingreso" : "Nuevo ingreso"}
      extra={
        <span className="flex items-center gap-2">
          {editar && <BotonBorrar onClick={borrar} />}
          <SelectorMoneda valor={moneda} onElegir={setMoneda} />
        </span>
      }
    >
      <CampoMonto texto={texto} onTexto={setTexto} moneda={moneda} />
      <div className="flex flex-col gap-2">
        <span className="text-[13px] text-texto-suave">Qué es</span>
        <Chips opciones={CONCEPTOS.map((k) => ({ valor: k, texto: k }))} valor={esOtro ? "Otro" : concepto} onElegir={setConcepto} />
        {esOtro && <input value={otroConcepto} maxLength={40} onChange={(e) => setOtroConcepto(e.target.value)} placeholder="Ej. Aguinaldo" className={estiloInput} />}
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-[13px] text-texto-suave">Dónde entró</span>
        <Chips
          opciones={cuentas.map((c) => ({ valor: c.id, texto: c.nombre }))}
          valor={cuentaId}
          onElegir={(id) => {
            setCuentaId(id);
            const c = cuentas.find((x) => x.id === id);
            if (c) setMoneda(c.moneda);
          }}
        />
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-[13px] text-texto-suave">Cuándo</span>
        <div className="flex flex-wrap items-center gap-2">
          <Chips opciones={[{ valor: hoy, texto: "Hoy" }, { valor: sumarDias(hoy, -1), texto: "Ayer" }]} valor={fecha} onElegir={setFecha} />
          <input type="date" aria-label="Otra fecha" value={fecha} onChange={(e) => e.target.value && setFecha(e.target.value)} className="h-9 rounded-full border border-texto/22 bg-transparent px-3 font-mono text-[13px] text-texto-suave" />
        </div>
      </div>
      <Interruptor prendido={seRepite} onCambiar={setSeRepite} sub="Te lo recuerdo el mes que viene para cargarlo con un toque">
        Se repite todos los meses
      </Interruptor>
      {error && <p role="alert" className="text-sm text-[#E8957A]">{error}</p>}
      <Boton onClick={guardar} deshabilitado={guardando}>
        {guardando ? "Guardando…" : "Guardar"}
      </Boton>
    </Hoja>
  );
}

export function HojaSuscripcion({ editar, onCerrar, onGuardado }: { editar?: Suscripcion; onCerrar: () => void; onGuardado: (texto: string) => void }) {
  const { datos, cambiar } = useDatos();
  const cuentas = datos.cuentas.filter((c) => !c.archivada || c.id === editar?.cuentaId);
  const [nombre, setNombre] = useState(editar?.nombre ?? "");
  const [cuentaId, setCuentaId] = useState(editar?.cuentaId ?? cuentas[0]?.id ?? "");
  const [moneda, setMoneda] = useState<Moneda>(editar?.moneda ?? cuentas[0]?.moneda ?? "ARS");
  const [texto, setTexto] = useState(montoATexto(editar?.monto));
  const [dia, setDia] = useState(editar?.diaCobro ?? 1);
  const [activa, setActiva] = useState(editar?.activa ?? true);
  const [categoria, setCategoria] = useState<Categoria | null>(editar?.categoria ?? null);
  const [error, setError] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState(false);

  async function guardar() {
    const monto = leerMonto(texto);
    if (!nombre.trim()) return setError("Poné un nombre.");
    if (!monto) return setError("Poné un monto.");
    if (!categoria) return setError("Elegí si es necesidad, gusto o ahorro.");
    if (!cuentaId) return setError("Elegí de dónde se paga.");
    const fila = { nombre: nombre.trim(), cuenta_id: cuentaId, moneda, monto_centavos: monto, dia_cobro: dia, activa, categoria };
    const err = await cambiar((sb) => (editar ? sb.from("suscripciones").update(fila).eq("id", editar.id) : sb.from("suscripciones").insert(fila)));
    if (err) return setError(err);
    onGuardado(editar ? `${fila.nombre} actualizada.` : `${fila.nombre} guardada. Ya se descuenta de tu libre.`);
    onCerrar();
  }

  async function borrar() {
    if (!editar) return;
    if (!confirmar) return setConfirmar(true);
    const err = await cambiar((sb) => sb.from("suscripciones").delete().eq("id", editar.id));
    if (err) return setError(err);
    onGuardado(`${editar.nombre} borrada. Queda en el historial.`);
    onCerrar();
  }

  return (
    <Hoja abierta onCerrar={onCerrar} titulo={editar ? "Editar suscripción" : "Nueva suscripción"} extra={<SelectorMoneda valor={moneda} onElegir={setMoneda} />}>
      <Campo etiqueta="Qué es">
        <input value={nombre} maxLength={40} onChange={(e) => setNombre(e.target.value)} placeholder="Ej. Spotify" className={estiloInput} />
      </Campo>
      <CampoMonto texto={texto} onTexto={setTexto} moneda={moneda} />
      <SelectorCategoria valor={categoria} onElegir={setCategoria} />
      <div className="flex flex-col gap-2">
        <span className="text-[13px] text-texto-suave">De dónde se paga</span>
        <Chips opciones={cuentas.map((c) => ({ valor: c.id, texto: c.nombre }))} valor={cuentaId} onElegir={setCuentaId} />
      </div>
      <div className="flex items-center justify-between">
        <span className="text-[15px]">Se cobra el día</span>
        <Paso valor={dia} onCambiar={setDia} etiqueta="Día de cobro" />
      </div>
      {editar && (
        <Interruptor prendido={activa} onCambiar={setActiva} sub="Apagala si la pausaste: deja de restar">
          Activa
        </Interruptor>
      )}
      <span className="-mt-2 text-xs leading-relaxed text-texto-tenue">
        Las suscripciones se restan aparte. Si se pagan con tarjeta, no las cargues también como gasto.
      </span>
      {error && <p role="alert" className="text-sm text-[#E8957A]">{error}</p>}
      <Boton onClick={guardar}>Guardar</Boton>
      {editar && (
        <button onClick={borrar} className="-mt-2 h-11 text-sm text-[#E8957A]">
          {confirmar ? "¿Seguro? Tocá de nuevo para borrar" : "Borrar suscripción"}
        </button>
      )}
    </Hoja>
  );
}
