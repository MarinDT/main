"use client";

import { useState } from "react";
import { Boton, Campo, Chips, Hoja, Interruptor, Paso, estiloInput } from "@/componentes/piezas";
import { mesDe } from "@/lib/cuotas";
import { diaMes, nombreMes } from "@/lib/fechas";
import type { Cuenta, Moneda } from "@/lib/modelo";
import { useDatos } from "../datos";
import { resumenDeCompraHoy } from "./regla";

export type Resultado = "guardada" | "archivada" | "borrada";

/** Aviso que deja la página de una tarjeta para mostrar al volver a la lista (por ejemplo, después de archivarla). */
export const CLAVE_AVISO = "main.avisoTarjetas";

/** Alta y edición de una tarjeta o cuenta: nombre, últimos 4, moneda y, si es tarjeta, cierre y vencimiento. */
export function HojaCuenta({ tipo, editar, onCerrar, onGuardado }: {
  tipo: "tarjeta" | "cuenta";
  editar?: Cuenta;
  onCerrar: () => void;
  onGuardado: (texto: string, resultado: Resultado, id: string) => void;
}) {
  const { cambiar, datos, hoy } = useDatos();
  const esTarjeta = tipo === "tarjeta";
  const [nombre, setNombre] = useState(editar?.nombre ?? "");
  const [ultimos4, setUltimos4] = useState(editar?.ultimos4 ?? "");
  const [moneda, setMoneda] = useState<Moneda>(editar?.moneda ?? "ARS");
  const [cierre, setCierre] = useState(editar?.diaCierre ?? 20);
  const [vence, setVence] = useState(editar?.diaVencimiento ?? 5);

  // El cierre que viene (el del resumen en el que entraría una compra de hoy)
  // a veces el banco lo corre unos días: se guarda solo para ese mes.
  const periodo = (editar && resumenDeCompraHoy(editar, hoy)?.periodo) || (hoy ? mesDe(hoy) : "");
  const corridoGuardado = editar?.cierresCorridos[periodo];
  const [corrido, setCorrido] = useState(corridoGuardado !== undefined);
  const [diaCorrido, setDiaCorrido] = useState(corridoGuardado ?? editar?.diaCierre ?? 20);

  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);
  const tieneMovimientos = !!editar && (datos.gastos.some((g) => g.cuentaId === editar.id) || datos.ingresos.some((i) => i.cuentaId === editar.id));

  const cierresCorridos = { ...(editar?.cierresCorridos ?? {}) };
  if (corrido) cierresCorridos[periodo] = diaCorrido;
  else delete cierresCorridos[periodo];
  const borrador: Cuenta | null = esTarjeta && hoy
    ? { id: editar?.id ?? "nueva", nombre: nombre || "esta tarjeta", tipo: "tarjeta", moneda, ultimos4: null, diaCierre: cierre, diaVencimiento: vence, cierresCorridos, archivada: false }
    : null;
  const regla = borrador ? resumenDeCompraHoy(borrador, hoy) : null;
  const cambiaronLosDias =
    !!editar && (cierre !== editar.diaCierre || vence !== editar.diaVencimiento || JSON.stringify(cierresCorridos) !== JSON.stringify(editar.cierresCorridos));

  async function guardar() {
    const n = nombre.trim();
    if (!n) return setError("Poné un apodo.");
    if (ultimos4 && !/^\d{4}$/.test(ultimos4)) return setError("Los últimos 4 son 4 números.");
    setGuardando(true);
    const id = editar?.id ?? crypto.randomUUID();
    const fila = esTarjeta
      ? { nombre: n, moneda, ultimos4: ultimos4 || null, dia_cierre: cierre, dia_vencimiento: vence, ...(editar ? { cierres_corridos: cierresCorridos } : {}) }
      : { nombre: n, moneda, ultimos4: null };
    const err = await cambiar((sb) => (editar ? sb.from("cuentas").update(fila).eq("id", editar.id) : sb.from("cuentas").insert({ id, tipo, ...fila })));
    setGuardando(false);
    if (err) return setError(err);
    const texto = editar
      ? cambiaronLosDias
        ? `${n} actualizada. Las cuotas se recalculan solas.`
        : `${n} actualizada.`
      : esTarjeta
        ? `${n} guardada. Ya podés cargarle cuotas.`
        : `${n} guardada.`;
    onGuardado(texto, "guardada", id);
    onCerrar();
  }

  async function archivar() {
    if (!editar) return;
    const err = await cambiar((sb) => sb.from("cuentas").update({ archivada: true }).eq("id", editar.id));
    if (err) return setError(err);
    onGuardado(`${editar.nombre} archivada. Sus movimientos siguen contando.`, "archivada", editar.id);
    onCerrar();
  }

  async function borrar() {
    if (!editar) return;
    if (!confirmarBorrar) return setConfirmarBorrar(true);
    const err = await cambiar((sb) => sb.from("cuentas").delete().eq("id", editar.id));
    if (err) return setError(err);
    onGuardado(`${editar.nombre} borrada. Queda en el historial.`, "borrada", editar.id);
    onCerrar();
  }

  return (
    <Hoja abierta onCerrar={onCerrar} titulo={editar ? `Editar ${editar.nombre}` : esTarjeta ? "Nueva tarjeta" : "Nueva cuenta"}>
      <Campo etiqueta="Apodo">
        <input value={nombre} maxLength={40} onChange={(e) => setNombre(e.target.value)} placeholder={esTarjeta ? "Ej. Visa Galicia" : "Ej. Mercado Pago"} className={estiloInput} />
      </Campo>
      {esTarjeta && (
        <Campo etiqueta="Últimos 4 números (opcional)">
          <input
            inputMode="numeric"
            value={ultimos4}
            onChange={(e) => setUltimos4(e.target.value.replace(/\D/g, "").slice(0, 4))}
            placeholder="0000"
            autoComplete="off"
            className={`${estiloInput} font-mono text-xl tracking-[.2em]`}
          />
        </Campo>
      )}
      <div className="flex flex-col gap-2">
        <span className="text-[13px] text-texto-suave">{esTarjeta ? "Moneda que más usás con esta tarjeta" : "Moneda de la cuenta"}</span>
        <Chips opciones={[{ valor: "ARS" as Moneda, texto: "Pesos" }, { valor: "USD" as Moneda, texto: "Dólares" }]} valor={moneda} onElegir={setMoneda} />
      </div>
      {esTarjeta && (
        <div className="flex flex-col">
          <div className="flex h-[52px] items-center justify-between border-b border-white/[.08]">
            <span className="text-[15px]">Cierra el día</span>
            <Paso valor={cierre} onCambiar={setCierre} etiqueta="Día de cierre" />
          </div>
          <div className="flex h-[52px] items-center justify-between border-b border-white/[.08]">
            <span className="text-[15px]">Vence el día</span>
            <Paso valor={vence} onCambiar={setVence} etiqueta="Día de vencimiento" />
          </div>
          {editar && (
            <>
              <Interruptor
                prendido={corrido}
                onCambiar={(v) => {
                  setCorrido(v);
                  setDiaCorrido(cierre);
                }}
                sub="Pasa cuando cae en feriado o fin de semana."
              >
                El cierre de {nombreMes(periodo)} es otro día
              </Interruptor>
              {corrido && (
                <div className="flex h-[52px] items-center justify-between border-t border-white/[.08]">
                  <span className="text-[15px] text-[#D6D1C7]">Cierre de {nombreMes(periodo)}</span>
                  <Paso valor={diaCorrido} onCambiar={setDiaCorrido} etiqueta={`Cierre de ${nombreMes(periodo)}`} acento />
                </div>
              )}
            </>
          )}
          <span className="mt-2 text-xs text-texto-tenue">Los dos días están en tu resumen, arriba a la derecha.</span>
          {regla && (
            <p className="mt-3 text-sm leading-[1.45] text-acento">
              Si comprás hoy, entra en el resumen que cierra el {diaMes(regla.cierre)} y vence el {diaMes(regla.vencimiento)}.
            </p>
          )}
        </div>
      )}
      {error && <p role="alert" className="text-sm text-[#E8957A]">{error}</p>}
      <Boton onClick={guardar} deshabilitado={guardando}>
        {guardando ? "Guardando…" : editar ? "Guardar cambios" : esTarjeta ? "Guardar tarjeta" : "Guardar cuenta"}
      </Boton>
      {editar && (
        <div className="-mt-2 flex justify-between">
          <button onClick={archivar} className="h-11 text-sm text-texto-suave">
            Archivar
          </button>
          {!tieneMovimientos && (
            <button onClick={borrar} className="h-11 text-sm text-[#E8957A]">
              {confirmarBorrar ? "¿Seguro? Tocá de nuevo" : "Borrar"}
            </button>
          )}
        </div>
      )}
    </Hoja>
  );
}
