"use client";

import { useState } from "react";
import { Boton, Campo, Chips, Hoja, Interruptor, Pantalla, Paso, Rotulo, Tarjeta, estiloInput, useAviso } from "@/componentes/piezas";
import { mesDe, resumenDelPeriodo, sumarMeses } from "@/lib/cuotas";
import { DIAS_CORTOS, diaDeSemana, diaMes, mesCorto, nombreMes } from "@/lib/fechas";
import { formatear } from "@/lib/plata";
import { resumenDeCompraHoy } from "./regla";
import { tarjetaDe } from "@/lib/resumen";
import type { Cuenta, Moneda } from "@/lib/modelo";
import { useDatos } from "../datos";

export function Tarjetas() {
  const { datos, hoy, listo, cambiar } = useDatos();
  const { decir, aviso } = useAviso();
  const tarjetas = datos.cuentas.filter((c) => c.tipo === "tarjeta" && !c.archivada);
  const cuentas = datos.cuentas.filter((c) => c.tipo === "cuenta" && !c.archivada);
  const archivadas = datos.cuentas.filter((c) => c.archivada);
  const [elegidaId, setElegidaId] = useState<string | null>(null);
  const [hoja, setHoja] = useState<{ tipo: "tarjeta" | "cuenta"; editar?: Cuenta } | null>(null);
  const elegida = tarjetas.find((t) => t.id === elegidaId) ?? tarjetas[0];
  const mes = hoy ? mesDe(hoy) : "";
  const fechaTexto = hoy ? `HOY · ${DIAS_CORTOS[diaDeSemana(hoy)]} ${hoy.slice(8, 10)} ${mesCorto(mes)}` : "";

  // Movimiento del mes por cuenta (lo que entra y sale de cuentas comunes).
  function movimientoDelMes(c: Cuenta) {
    const entra = datos.ingresos.filter((i) => i.cuentaId === c.id && mesDe(i.fecha) === mes).reduce((s, i) => s + i.monto, 0);
    const sale = datos.gastos.filter((g) => g.cuentaId === c.id && mesDe(g.fecha) === mes).reduce((s, g) => s + g.monto, 0);
    return { entra, sale };
  }

  return (
    <Pantalla titulo="Tarjetas y cuentas" bajada="Solo apodo y últimos 4. Nunca el número completo." fecha={fechaTexto}>
      {listo && (
        <>
          <div className="aparecer flex flex-col gap-2.5" style={{ animationDelay: ".12s" }}>
            {tarjetas.length === 0 && (
              <Tarjeta className="px-[18px] py-4 text-[15px] leading-relaxed text-texto-suave">
                Cargá tu primera tarjeta. Con el día de cierre y el de vencimiento, main calcula en qué mes cae cada cuota.
              </Tarjeta>
            )}
            {tarjetas.map((t) => (
              <LineaDeTarjeta key={t.id} t={t} hoy={hoy} elegida={t.id === elegida?.id} onElegir={() => setElegidaId(t.id)} />
            ))}
            {tarjetas.length > 0 && <span className="text-xs text-texto-tenue">La rayita blanca es hoy. Tocá una tarjeta para elegirla.</span>}
          </div>

          {elegida && <EditorDeTarjeta key={elegida.id + JSON.stringify(elegida)} t={elegida} hoy={hoy} onEditar={() => setHoja({ tipo: "tarjeta", editar: elegida })} onAviso={decir} />}

          <div className="aparecer flex flex-col" style={{ animationDelay: ".28s" }}>
            <Rotulo>CUENTAS</Rotulo>
            {cuentas.length === 0 && <span className="py-3 text-sm text-texto-suave">Mercado Pago, banco, efectivo… donde entra y sale tu plata.</span>}
            {cuentas.map((c) => {
              const m = movimientoDelMes(c);
              return (
                <button key={c.id} onClick={() => setHoja({ tipo: "cuenta", editar: c })} className="flex items-center justify-between gap-3 border-b border-white/[.08] py-3 text-left">
                  <span className="flex flex-col gap-[3px]">
                    <span className="text-[15px]">{c.nombre}</span>
                    <span className="text-xs text-texto-suave">Cuenta · {c.moneda === "USD" ? "dólares" : "pesos"}</span>
                  </span>
                  <span className="flex flex-col items-end gap-[3px] font-mono text-[13px]">
                    {m.entra > 0 && <span>{formatear(m.entra, c.moneda, { signo: true })}</span>}
                    {m.sale > 0 && <span className="text-texto-suave">{formatear(-m.sale, c.moneda)}</span>}
                    {m.entra === 0 && m.sale === 0 && <span className="text-texto-tenue">sin movimientos en {nombreMes(mes)}</span>}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="aparecer flex gap-2.5" style={{ animationDelay: ".34s" }}>
            <Boton tipo="secundario" className="flex-1 px-3" onClick={() => setHoja({ tipo: "tarjeta" })}>
              Agregar tarjeta
            </Boton>
            <Boton tipo="secundario" className="flex-1 px-3" onClick={() => setHoja({ tipo: "cuenta" })}>
              Agregar cuenta
            </Boton>
          </div>

          {archivadas.length > 0 && (
            <div className="flex flex-col">
              <Rotulo>ARCHIVADAS</Rotulo>
              {archivadas.map((c) => (
                <div key={c.id} className="flex items-center justify-between border-b border-white/[.08] py-3 text-texto-suave">
                  <span className="text-sm">{c.nombre}</span>
                  <button
                    className="text-xs text-acento"
                    onClick={async () => decir((await cambiar((sb) => sb.from("cuentas").update({ archivada: false }).eq("id", c.id))) ?? `${c.nombre} volvió.`)}
                  >
                    Recuperar
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
      {hoja && (
        <HojaCuenta
          tipo={hoja.tipo}
          editar={hoja.editar}
          onCerrar={() => setHoja(null)}
          onGuardado={(texto, id) => {
            decir(texto);
            if (id) setElegidaId(id);
          }}
        />
      )}
      {aviso}
    </Pantalla>
  );
}

// ---------- línea de tiempo de cada tarjeta ----------

function LineaDeTarjeta({ t, hoy, elegida, onElegir }: { t: Cuenta; hoy: string; elegida: boolean; onElegir: () => void }) {
  const r = resumenDeCompraHoy(t, hoy);
  const cierre = r ? Number(r.cierre.slice(8, 10)) : t.diaCierre!;
  const pos = (d: number) => `${(((d - 1) / 30) * 100).toFixed(1)}%`;
  const etiqueta = (d: number) => `${Math.min(88, Math.max(9, ((d - 1) / 30) * 100)).toFixed(1)}%`;
  return (
    <button
      onClick={onElegir}
      aria-pressed={elegida}
      className="flex flex-col gap-2.5 rounded-[18px] border px-[18px] pb-3 pt-4 text-left backdrop-blur-[16px] transition-colors"
      style={{ borderColor: elegida ? "rgba(226,162,75,.55)" : "rgba(237,233,225,.1)", background: elegida ? "rgba(22,22,21,.72)" : "rgba(22,22,21,.42)" }}
    >
      <span className="flex w-full items-baseline justify-between">
        <span className="text-base">{t.nombre}</span>
        <span className="font-mono text-[13px] text-texto-suave">{t.ultimos4 ? `···· ${t.ultimos4}` : t.moneda === "USD" ? "US$" : ""}</span>
      </span>
      <span className="relative block h-11 w-full">
        <span className="absolute top-0 -translate-x-1/2 whitespace-nowrap font-mono text-[10px] text-acento" style={{ left: etiqueta(cierre) }}>
          cierra {cierre}
        </span>
        <span className="absolute inset-x-0 top-[21px] h-px bg-texto/22" />
        <span className="absolute top-[14px] h-[15px] w-px bg-texto" style={{ left: pos(Number(hoy.slice(8, 10))) }} />
        <span className="absolute top-4 -ml-[5.5px] h-[11px] w-[11px] rounded-full border-[1.5px] border-acento bg-fondo" style={{ left: pos(cierre) }} />
        <span className="absolute top-4 -ml-[5.5px] h-[11px] w-[11px] rounded-full bg-acento" style={{ left: pos(t.diaVencimiento!) }} />
        <span className="absolute top-[31px] -translate-x-1/2 whitespace-nowrap font-mono text-[10px] text-[#D6D1C7]" style={{ left: etiqueta(t.diaVencimiento!) }}>
          vence {t.diaVencimiento}
        </span>
      </span>
    </button>
  );
}

// ---------- editar cierre y vencimiento ----------

function EditorDeTarjeta({ t, hoy, onEditar, onAviso }: { t: Cuenta; hoy: string; onEditar: () => void; onAviso: (s: string) => void }) {
  const { cambiar } = useDatos();
  const mes = mesDe(hoy);
  const [cierre, setCierre] = useState(t.diaCierre!);
  const [vence, setVence] = useState(t.diaVencimiento!);
  const corridoGuardado = t.cierresCorridos[mes];
  const [corrido, setCorrido] = useState(corridoGuardado !== undefined);
  const [diaCorrido, setDiaCorrido] = useState(corridoGuardado ?? t.diaCierre!);
  const [guardando, setGuardando] = useState(false);

  const cierresCorridos = { ...t.cierresCorridos };
  if (corrido) cierresCorridos[mes] = diaCorrido;
  else delete cierresCorridos[mes];
  const borrador: Cuenta = { ...t, diaCierre: cierre, diaVencimiento: vence, cierresCorridos };
  const r = resumenDeCompraHoy(borrador, hoy);
  const cambio = cierre !== t.diaCierre || vence !== t.diaVencimiento || JSON.stringify(cierresCorridos) !== JSON.stringify(t.cierresCorridos);

  async function guardar() {
    setGuardando(true);
    const err = await cambiar((sb) =>
      sb.from("cuentas").update({ dia_cierre: cierre, dia_vencimiento: vence, cierres_corridos: cierresCorridos }).eq("id", t.id),
    );
    setGuardando(false);
    onAviso(err ?? `${t.nombre} actualizada. Las cuotas se recalculan solas.`);
  }

  return (
    <Tarjeta className="aparecer flex flex-col px-[18px] pb-4 pt-1">
      <div className="flex h-[52px] items-center justify-between border-b border-white/[.08]">
        <span className="text-[15px]">Día de cierre</span>
        <Paso valor={cierre} onCambiar={setCierre} etiqueta="Cierre" />
      </div>
      <div className="flex h-[52px] items-center justify-between border-b border-white/[.08]">
        <span className="text-[15px]">Día de vencimiento</span>
        <Paso valor={vence} onCambiar={setVence} etiqueta="Vencimiento" />
      </div>
      <Interruptor
        prendido={corrido}
        onCambiar={(v) => {
          setCorrido(v);
          setDiaCorrido(cierre);
        }}
      >
        Este mes cierra otro día
      </Interruptor>
      {corrido && (
        <div className="flex h-[52px] items-center justify-between border-t border-white/[.08]">
          <span className="text-[15px] text-[#D6D1C7]">Cierre de {nombreMes(mes)}</span>
          <Paso valor={diaCorrido} onCambiar={setDiaCorrido} etiqueta={`Cierre de ${nombreMes(mes)}`} acento />
        </div>
      )}
      {r && (
        <p className="mt-2.5 text-sm leading-[1.45] text-acento">
          Si comprás hoy con {t.nombre}, entra en el resumen que cierra el {diaMes(r.cierre)} y vence el {diaMes(r.vencimiento)}. La primera cuota la pagás en{" "}
          {nombreMes(mesDe(r.vencimiento))}.
        </p>
      )}
      <div className="mt-3 flex gap-2.5">
        {cambio && (
          <Boton onClick={guardar} deshabilitado={guardando} className="flex-1">
            {guardando ? "Guardando…" : "Guardar cambios"}
          </Boton>
        )}
        <Boton tipo="secundario" onClick={onEditar} className={cambio ? "" : "flex-1"}>
          {cambio ? "Más" : "Nombre, últimos 4 y más"}
        </Boton>
      </div>
      <ProximosCierres t={borrador} mes={mes} />
    </Tarjeta>
  );
}

function ProximosCierres({ t, mes }: { t: Cuenta; mes: string }) {
  const tj = tarjetaDe(t);
  if (!tj) return null;
  const lista = [0, 1, 2].map((i) => resumenDelPeriodo(tj, sumarMeses(mes, i)));
  return (
    <div className="mt-4 flex flex-col gap-1 font-mono text-[11px] text-texto-suave">
      {lista.map((r) => (
        <span key={r.periodo} className="flex justify-between">
          <span>cierra {diaMes(r.cierre)}</span>
          <span>vence {diaMes(r.vencimiento)}</span>
        </span>
      ))}
    </div>
  );
}

// ---------- alta y edición ----------

function HojaCuenta({ tipo, editar, onCerrar, onGuardado }: {
  tipo: "tarjeta" | "cuenta";
  editar?: Cuenta;
  onCerrar: () => void;
  onGuardado: (texto: string, id?: string) => void;
}) {
  const { cambiar, datos } = useDatos();
  const [nombre, setNombre] = useState(editar?.nombre ?? "");
  const [ultimos4, setUltimos4] = useState(editar?.ultimos4 ?? "");
  const [moneda, setMoneda] = useState<Moneda>(editar?.moneda ?? "ARS");
  const [cierre, setCierre] = useState(editar?.diaCierre ?? 20);
  const [vence, setVence] = useState(editar?.diaVencimiento ?? 5);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [confirmar, setConfirmar] = useState<"borrar" | null>(null);
  const esTarjeta = tipo === "tarjeta";
  const tieneMovimientos = !!editar && (datos.gastos.some((g) => g.cuentaId === editar.id) || datos.ingresos.some((i) => i.cuentaId === editar.id));

  async function guardar() {
    const n = nombre.trim();
    if (!n) return setError("Poné un apodo.");
    if (ultimos4 && !/^\d{4}$/.test(ultimos4)) return setError("Los últimos 4 son 4 números.");
    setGuardando(true);
    const id = editar?.id ?? crypto.randomUUID();
    const fila = esTarjeta
      ? { nombre: n, moneda, ultimos4: ultimos4 || null, ...(editar ? {} : { dia_cierre: cierre, dia_vencimiento: vence }) }
      : { nombre: n, moneda, ultimos4: null };
    const err = await cambiar((sb) => (editar ? sb.from("cuentas").update(fila).eq("id", editar.id) : sb.from("cuentas").insert({ id, tipo, ...fila })));
    setGuardando(false);
    if (err) return setError(err);
    onGuardado(editar ? `${n} actualizada.` : esTarjeta ? `${n} guardada. Ya podés cargarle cuotas.` : `${n} guardada.`, esTarjeta ? id : undefined);
    onCerrar();
  }

  async function archivar() {
    if (!editar) return;
    const err = await cambiar((sb) => sb.from("cuentas").update({ archivada: true }).eq("id", editar.id));
    if (err) return setError(err);
    onGuardado(`${editar.nombre} archivada. Sus movimientos siguen contando.`);
    onCerrar();
  }

  async function borrar() {
    if (!editar) return;
    if (confirmar !== "borrar") return setConfirmar("borrar");
    const err = await cambiar((sb) => sb.from("cuentas").delete().eq("id", editar.id));
    if (err) return setError(err);
    onGuardado(`${editar.nombre} borrada. Queda en el historial.`);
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
      {esTarjeta && !editar && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] text-texto-suave">Cierra el día</span>
              <Paso valor={cierre} onCambiar={setCierre} etiqueta="Cierre" />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] text-texto-suave">Vence el día</span>
              <Paso valor={vence} onCambiar={setVence} etiqueta="Vencimiento" />
            </div>
          </div>
          <span className="-mt-2 text-xs text-texto-tenue">Los dos días están en tu resumen, arriba a la derecha.</span>
        </>
      )}
      {error && <p role="alert" className="text-sm text-[#E8957A]">{error}</p>}
      <Boton onClick={guardar} deshabilitado={guardando}>
        {guardando ? "Guardando…" : editar ? "Guardar" : esTarjeta ? "Guardar tarjeta" : "Guardar cuenta"}
      </Boton>
      {editar && (
        <div className="-mt-2 flex justify-between">
          <button onClick={archivar} className="h-11 text-sm text-texto-suave">
            Archivar
          </button>
          {!tieneMovimientos && (
            <button onClick={borrar} className="h-11 text-sm text-[#E8957A]">
              {confirmar === "borrar" ? "¿Seguro? Tocá de nuevo" : "Borrar"}
            </button>
          )}
        </div>
      )}
    </Hoja>
  );
}
