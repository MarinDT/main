"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ESCENAS_POR_FRANJA, Fondo } from "@/componentes/fondo";
import { useAviso, useContador } from "@/componentes/piezas";
import { consejoDelDia } from "@/lib/consejos";
import { mesDe } from "@/lib/cuotas";
import { DIAS_CORTOS, diaDeSemana, diaMes, diasEntre, franjaDe, mesCorto, nombreMes, type Franja } from "@/lib/fechas";
import { frases } from "@/lib/frases";
import { corto, formatear, leerMonto } from "@/lib/plata";
import type { Gasto } from "@/lib/modelo";
import type { RecordatorioDeTarjeta } from "@/lib/resumen";
import { useInicioVisible } from "./barra";
import { useDatos } from "./datos";
import { HojaGasto, type GastoGuardado, type GastoInicial } from "./hoja-gasto";
import { HojaIngreso } from "./ingresos/hojas";
import { BotonMenu } from "./menu";
import { useNumeros } from "./numeros";

type Pantalla = "espera" | "entrada" | "flash" | "inicio";

const CLAVE_DIA = "main.ultimaEntrada";
const CLAVE_SESION = "main.sesion";
const CLAVE_CONSEJOS = "main.consejosVistos";

export function Principal() {
  const { listo, hoy, datos, cambiar } = useDatos();
  const numeros = useNumeros();
  const [pantalla, setPantalla] = useState<Pantalla>("espera");
  const [i, setI] = useState(0);
  const [franja, setFranja] = useState<Franja>("noche");
  const [saliendo, setSaliendo] = useState(false);
  const [saltado, setSaltado] = useState(false);
  const [vuelta, setVuelta] = useState(0);
  const [hojaGasto, setHojaGasto] = useState<{ inicial?: GastoInicial } | null>(null);
  const [volando, setVolando] = useState<{ texto: string; vx: number; vy: number; n: number } | null>(null);
  const [resaltado, setResaltado] = useState<string | null>(null);
  const [liberado, setLiberado] = useState<Gasto[] | null>(null);
  const [hojaIngreso, setHojaIngreso] = useState(false);
  const destino = useRef<HTMLAnchorElement>(null);
  const { decir, aviso } = useAviso();
  useInicioVisible(pantalla === "inicio");

  // Al tener los datos: primera apertura del día → entrada completa;
  // si no, la frase sola un momento; si ya se vio en esta sesión, directo al inicio.
  useEffect(() => {
    if (!listo || pantalla !== "espera") return;
    const params = new URLSearchParams(window.location.search);
    const yaVisto = sessionStorage.getItem(CLAVE_SESION) === "1";
    const primeraDelDia = localStorage.getItem(CLAVE_DIA) !== hoy;
    localStorage.setItem(CLAVE_DIA, hoy);
    sessionStorage.setItem(CLAVE_SESION, "1");
    /* eslint-disable react-hooks/set-state-in-effect */
    setI(Math.floor(Math.random() * frases.length));
    setFranja(franjaDe(new Date().getHours()));
    // Atajo del iPhone: /?nuevo=1&monto=12500&desc=Café
    if (params.has("nuevo")) {
      setPantalla("inicio");
      const monto = leerMonto(params.get("monto") ?? "");
      setHojaGasto({ inicial: { monto: monto ?? undefined, descripcion: params.get("desc") ?? undefined } });
    } else if (params.has("inicio") || yaVisto) setPantalla("inicio");
    else setPantalla(primeraDelDia ? "entrada" : "flash");
    /* eslint-enable react-hooks/set-state-in-effect */
    if (params.size > 0) window.history.replaceState(null, "", "/");
  }, [listo, hoy, pantalla]);

  useEffect(() => {
    if (pantalla !== "flash") return;
    const t = setTimeout(() => setPantalla("inicio"), 1900);
    return () => clearTimeout(t);
  }, [pantalla]);

  const escenas = ESCENAS_POR_FRANJA[franja];
  const escena = escenas[i % escenas.length];
  const frase = frases[i % frases.length];
  const libre = numeros?.delMes.libre.ARS ?? 0;
  const cobrado = numeros?.delMes.cobrado.ARS ?? 0;

  const entrar = useCallback(() => {
    setSaliendo(true);
    setTimeout(() => {
      setPantalla("inicio");
      setSaliendo(false);
    }, 500);
  }, []);

  function volverALaEntrada() {
    setI((x) => x + 1);
    setSaltado(false);
    setVuelta((v) => v + 1);
    setPantalla("entrada");
  }

  function otraFrase() {
    setI((x) => x + 1);
    setSaltado(false);
    setVuelta((v) => v + 1);
  }

  function alGuardarGasto(g: GastoGuardado) {
    if (!g.etiqueta) return decir(g.mensaje);
    const r = destino.current?.getBoundingClientRect();
    const origenX = window.innerWidth / 2;
    const origenY = window.innerHeight - 160;
    const vx = r ? r.left + r.width / 2 - origenX : 0;
    const vy = r ? r.top + r.height / 2 - origenY : -400;
    setVolando({ texto: g.etiqueta, vx, vy, n: Date.now() });
    if (g.enCuotas) setResaltado(g.id);
    setTimeout(() => {
      setVolando(null);
      decir(g.mensaje);
    }, 850);
  }

  async function marcarPagado(r: RecordatorioDeTarjeta) {
    if (!r.pago) return;
    const periodo = r.pago.resumen.periodo;
    const err = await cambiar((sb) => sb.from("pagos_resumen").insert({ cuenta_id: r.cuenta.id, periodo }));
    if (err) return decir(err);
    if (r.terminan.length > 0) setLiberado(r.terminan);
    else decir(`Resumen de ${r.cuenta.nombre} pagado.`);
  }

  async function deshacerPago(r: RecordatorioDeTarjeta) {
    const pago = datos.pagos.find((x) => x.cuentaId === r.cuenta.id && x.periodo === r.recienPagado?.periodo);
    if (!pago) return;
    const err = await cambiar((sb) => sb.from("pagos_resumen").delete().eq("id", pago.id));
    decir(err ?? "Listo, quedó sin pagar.");
  }

  const borroso = pantalla !== "entrada" || saliendo;

  return (
    <>
      <Fondo escena={escena} borroso={borroso} brillo={!!liberado} />
      {pantalla === "entrada" && numeros && (
        <Entrada
          key={vuelta}
          frase={frase}
          franja={franja}
          hoy={hoy}
          libre={libre}
          cobrado={cobrado}
          dolares={numeros.delMes.libre.USD}
          hayDolares={numeros.delMes.cobrado.USD > 0}
          quedan={numeros.diasDelMes - numeros.dia + 1}
          saliendo={saliendo}
          saltado={saltado}
          onSaltar={() => setSaltado(true)}
          onEntrar={entrar}
          onOtra={otraFrase}
        />
      )}
      {pantalla === "flash" && (
        <button onClick={() => setPantalla("inicio")} className="pantalla-completa flex items-center justify-center px-10">
          <p className="destello text-center text-[26px] font-light leading-tight tracking-[-0.02em]">{frase}</p>
        </button>
      )}
      {pantalla === "inicio" && numeros && (
        <Inicio
          frase={frase}
          numeros={numeros}
          destino={destino}
          resaltado={resaltado}
          tieneCuentas={datos.cuentas.length > 0}
          onVolver={volverALaEntrada}
          onGasto={() => setHojaGasto({})}
          onIngreso={() => setHojaIngreso(true)}
          onPagar={marcarPagado}
          onDeshacer={deshacerPago}
        />
      )}
      {volando && (
        <div
          key={volando.n}
          className="volar pointer-events-none fixed z-50 flex h-10 items-center rounded-full bg-acento px-4 font-mono text-base font-medium text-fondo"
          style={{ left: "calc(50% - 60px)", bottom: 140, ["--vx" as string]: `${volando.vx}px`, ["--vy" as string]: `${volando.vy}px` }}
        >
          {volando.texto}
        </div>
      )}
      {aviso}
      {hojaGasto && <HojaGasto inicial={hojaGasto.inicial} onCerrar={() => setHojaGasto(null)} onGuardado={alGuardarGasto} />}
      {hojaIngreso && <HojaIngreso onCerrar={() => setHojaIngreso(false)} onGuardado={(texto) => decir(texto)} />}
      {liberado && <UnoMenos gastos={liberado} onSeguir={() => setLiberado(null)} />}
    </>
  );
}

// ---------- entrada ----------

function Entrada(p: {
  frase: string;
  franja: Franja;
  hoy: string;
  libre: number;
  cobrado: number;
  dolares: number;
  hayDolares: boolean;
  quedan: number;
  saliendo: boolean;
  saltado: boolean;
  onSaltar: () => void;
  onEntrar: () => void;
  onOtra: () => void;
}) {
  const palabras = p.frase.split(" ");
  const demoraAnillo = p.saltado ? 0 : 0.3 + palabras.length * 0.14 + 0.5;
  const valor = useContador(p.saltado ? p.libre : p.libre, p.saltado ? 0 : demoraAnillo);
  const largo = 691.15;
  const proporcion = p.cobrado > 0 ? Math.max(0, Math.min(1, p.libre / p.cobrado)) : 0;
  const fecha = `${DIAS_CORTOS[diaDeSemana(p.hoy)]} ${p.hoy.slice(8, 10)} · ${mesCorto(mesDe(p.hoy))} · ${p.franja.toUpperCase()}`;

  return (
    <div
      onClick={p.onSaltar}
      className="pantalla-completa mx-auto flex max-w-[440px] flex-col px-7 transition-[opacity,transform] duration-[450ms]"
      style={{
        paddingTop: "max(36px, env(safe-area-inset-top))",
        paddingBottom: "max(32px, env(safe-area-inset-bottom))",
        opacity: p.saliendo ? 0 : 1,
        transform: p.saliendo ? "translateY(-12px)" : "none",
      }}
    >
      <div className="flex items-center justify-between">
        <span className="font-mono text-sm font-medium tracking-[0.24em]">main</span>
        <span className="font-mono text-[11px] tracking-[0.16em] text-texto-suave">{fecha}</span>
      </div>
      <h1 className="mt-9 min-h-[160px] text-[32px] font-light leading-[1.18] tracking-[-0.025em]">
        {palabras.map((w, k) => (
          <span key={k}>
            <span
              className="palabra"
              style={{ animationDelay: p.saltado ? "0s" : `${(0.3 + k * 0.14).toFixed(2)}s`, animationDuration: p.saltado ? ".2s" : "1s" }}
            >
              {w}
            </span>{" "}
          </span>
        ))}
      </h1>
      <div className="flex flex-1 flex-col items-center justify-center gap-[18px]">
        <div className="relative h-[240px] w-[240px]">
          <div
            className="aparecer absolute left-[10px] top-[10px] h-[220px] w-[220px] rounded-full bg-fondo/50 backdrop-blur-[10px]"
            style={{ animationDelay: `${demoraAnillo}s` }}
          />
          <svg width="240" height="240" viewBox="0 0 240 240" className="relative" aria-hidden="true">
            <circle cx="120" cy="120" r="110" fill="none" stroke="rgba(237,233,225,.14)" strokeWidth="2" />
            <circle
              className="arco"
              cx="120"
              cy="120"
              r="110"
              fill="none"
              stroke="var(--acento)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray={largo}
              transform="rotate(-90 120 120)"
              style={{ ["--largo" as string]: largo, strokeDashoffset: largo * (1 - proporcion), animationDelay: `${demoraAnillo}s`, animationDuration: p.saltado ? ".4s" : "1.8s" }}
            />
          </svg>
          <div className="aparecer absolute inset-0 flex flex-col items-center justify-center gap-1.5" style={{ animationDelay: `${demoraAnillo}s` }}>
            <span className="text-[13px] text-texto-suave">Libre para gastar</span>
            <span className="font-mono text-[32px] font-medium tracking-[-0.02em]">{formatear(valor)}</span>
            <span className="text-xs text-texto-suave">
              {p.cobrado > 0 ? `quedan ${p.quedan} ${p.quedan === 1 ? "día" : "días"}` : "cargá lo que cobraste"}
            </span>
          </div>
        </div>
        {p.hayDolares && (
          <span className="aparecer font-mono text-xs text-texto-suave" style={{ animationDelay: `${demoraAnillo + 0.3}s` }}>
            En dólares: {formatear(p.dolares, "USD")}
          </span>
        )}
        {!p.saltado && <span className="text-[11px] tracking-[0.04em] text-texto-tenue">Tocá en cualquier lado para saltar</span>}
      </div>
      <div className="flex gap-3">
        <button
          onClick={(e) => {
            e.stopPropagation();
            p.onEntrar();
          }}
          className="h-[52px] flex-1 rounded-full bg-texto text-[15px] font-medium text-fondo"
        >
          Entrar
        </button>
        <button
          aria-label="Otra frase y otro fondo"
          onClick={(e) => {
            e.stopPropagation();
            p.onOtra();
          }}
          className="flex h-[52px] w-[52px] items-center justify-center rounded-full border border-texto/25 bg-fondo/60"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 12a9 9 0 1 0 3-6.7" />
            <path d="M3 4v5h5" />
          </svg>
        </button>
      </div>
    </div>
  );
}

// ---------- inicio ----------

type Numeros = NonNullable<ReturnType<typeof useNumeros>>;

function Inicio({ frase, numeros, destino, resaltado, tieneCuentas, onVolver, onGasto, onIngreso, onPagar, onDeshacer }: {
  frase: string;
  numeros: Numeros;
  destino: React.RefObject<HTMLAnchorElement | null>;
  resaltado: string | null;
  tieneCuentas: boolean;
  onVolver: () => void;
  onGasto: () => void;
  onIngreso: () => void;
  onPagar: (r: RecordatorioDeTarjeta) => Promise<void>;
  onDeshacer: (r: RecordatorioDeTarjeta) => void;
}) {
  const { datos } = useDatos();
  const { delMes, mes, dia, diasDelMes, linea, ultimoMesConCuotas, cuotas, recordatorios, ahorrado } = numeros;
  const libre = useContador(delMes.libre.ARS, 0.3);
  // Todo lo que se paga este mes: tarjetas que vencen, suscripciones y lo pagado con cuentas.
  const gastos = {
    ARS: delMes.tarjetas.ARS + delMes.suscripciones.ARS + delMes.gastado.ARS,
    USD: delMes.tarjetas.USD + delMes.suscripciones.USD + delMes.gastado.USD,
  };
  const [descartados, setDescartados] = useState<string[]>([]);

  useEffect(() => {
    try {
      const guardado = JSON.parse(localStorage.getItem(CLAVE_CONSEJOS) ?? "{}") as { dia?: string; ids?: string[] };
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (guardado.dia === numeros.hoy) setDescartados(guardado.ids ?? []);
    } catch {}
  }, [numeros.hoy]);

  const consejo = useMemo(() => {
    const semilla = diasEntre(`${numeros.hoy.slice(0, 4)}-01-01`, numeros.hoy) + descartados.length;
    return consejoDelDia(
      {
        dia,
        diasDelMes,
        cobrado: delMes.cobrado.ARS,
        libre: delMes.libre.ARS,
        tarjetas: delMes.tarjetas.ARS,
        suscripciones: delMes.suscripciones.ARS,
        tarjetasProximoMes: numeros.proximoMes.tarjetas.ARS,
        libreDeCuotasEn: ultimoMesConCuotas,
        tieneFondoDeEmergencia: datos.objetivos.some((o) => !o.archivado && /emergencia/i.test(o.nombre)),
        cantidadObjetivos: datos.objetivos.filter((o) => !o.archivado).length,
      },
      semilla,
      descartados,
    );
  }, [numeros, descartados, dia, diasDelMes, delMes, ultimoMesConCuotas, datos.objetivos]);

  function descartar(id: string) {
    const ids = [...descartados, id];
    setDescartados(ids);
    localStorage.setItem(CLAVE_CONSEJOS, JSON.stringify({ dia: numeros.hoy, ids }));
  }

  const maximo = Math.max(1, ...linea.map((l) => l.total.ARS));
  const conResaltado = new Set(cuotas.filter((c) => c.gasto.id === resaltado).map((c) => mesDe(c.resumen.vencimiento)));
  const ultimoConValor = [...linea].reverse().find((l) => l.total.ARS > 0);
  const textoLinea = resaltado
    ? "Sumaste cuotas nuevas: mirá cómo se mueve tu línea."
    : !ultimoMesConCuotas
      ? linea[0].total.ARS > 0
        ? "Sin cuotas por delante: solo lo de este mes."
        : "Sin cuotas por delante. Todo lo que entra es tuyo."
      : ultimoMesConCuotas <= linea[linea.length - 1].mes
        ? `En ${nombreMes(ultimoMesConCuotas)} pagás la última cuota.`
        : `En ${nombreMes(linea[linea.length - 1].mes)} te quedan solo ${formatear(linea[linea.length - 1].total.ARS)} comprometidos.`;

  const tile = "flex flex-col gap-1 rounded-[18px] border border-white/10 bg-[rgba(22,22,21,.55)] px-4 py-3.5 backdrop-blur-[16px]";

  return (
    <main
      className="relative mx-auto flex min-h-dvh w-full max-w-[440px] flex-col gap-[26px] px-6"
      style={{ paddingTop: "max(32px, env(safe-area-inset-top))", paddingBottom: "calc(max(16px, env(safe-area-inset-bottom)) + 108px)" }}
    >
      <div className="aparecer flex items-center justify-between">
        <button onClick={onVolver} aria-label="Volver a la entrada" className="-my-2 py-2 pr-2 font-mono text-sm font-medium tracking-[0.24em]">
          main
        </button>
        <div className="flex items-center gap-4">
          <span className="font-mono text-[11px] tracking-[0.16em] text-texto-suave">
            {mesCorto(mes)} · DÍA {String(dia).padStart(2, "0")}/{diasDelMes}
          </span>
          <BotonMenu />
        </div>
      </div>

      <p className="aparecer text-[22px] font-light leading-[1.3] tracking-[-0.02em] text-[#D6D1C7]" style={{ animationDelay: ".1s" }}>
        {frase}
      </p>

      <div className="aparecer flex flex-col gap-2" style={{ animationDelay: ".2s" }}>
        <span className="text-[13px] text-texto-suave">Disponible para gastar</span>
        <span className="font-mono text-[44px] font-medium leading-none tracking-[-0.03em]">{formatear(libre)}</span>
        {(delMes.cobrado.USD !== 0 || delMes.libre.USD !== 0) && (
          <span className="font-mono text-xs text-texto-suave">En dólares: {formatear(delMes.libre.USD, "USD")}</span>
        )}
        {delMes.cobrado.ARS === 0 && tieneCuentas && (
          <button onClick={onIngreso} className="self-start text-left text-sm text-acento">
            Cargá lo que cobraste este mes para ver tu disponible real →
          </button>
        )}
      </div>

      <div className="aparecer -mt-1 grid grid-cols-2 gap-2.5" style={{ animationDelay: ".25s" }}>
        <Link ref={destino} href="/movimientos" className={tile}>
          <span className="flex justify-between text-xs text-texto-suave">
            Gastos del mes <span aria-hidden="true">›</span>
          </span>
          <span className="font-mono text-lg">{formatear(gastos.ARS)}</span>
          {gastos.USD !== 0 && <span className="font-mono text-xs text-texto-suave">{formatear(gastos.USD, "USD")}</span>}
        </Link>
        <Link href="/objetivos" className={tile}>
          <span className="flex justify-between text-xs text-texto-suave">
            Ahorrado <span aria-hidden="true">›</span>
          </span>
          <span className="font-mono text-lg">{formatear(ahorrado.ARS)}</span>
          {ahorrado.USD !== 0 && <span className="font-mono text-xs text-texto-suave">{formatear(ahorrado.USD, "USD")}</span>}
        </Link>
      </div>

      <div className="aparecer flex gap-2.5" style={{ animationDelay: ".3s" }}>
        <button onClick={onGasto} className="flex h-[52px] flex-1 items-center justify-center gap-2 rounded-full bg-texto text-[15px] font-medium text-fondo">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M5 12h14" />
          </svg>
          Gasto
        </button>
        <button onClick={onIngreso} className="flex h-[52px] flex-1 items-center justify-center gap-2 rounded-full border border-texto/25 bg-fondo/40 text-[15px]">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Ingreso
        </button>
      </div>

      <div className="aparecer flex flex-col gap-3" style={{ animationDelay: ".3s" }}>
        <div className="flex justify-between font-mono text-[11px] tracking-[0.16em] text-texto-suave">
          <span>LÍNEA DE LIBERTAD</span>
          <span>TARJETAS / MES</span>
        </div>
        <div className="grid h-[126px] grid-cols-7 items-end gap-2 border-b border-texto/18">
          {linea.map((l, k) => {
            const alto = Math.round((l.total.ARS / maximo) * 100 * 0.84);
            const mostrarValor = l.total.ARS > 0 && (k === 0 || l === ultimoConValor);
            return (
              <div key={l.mes} className="flex h-full flex-col items-center justify-end gap-1.5">
                <span className="font-mono text-[10px] text-texto-suave">{mostrarValor ? corto(l.total.ARS) : ""}</span>
                <div
                  className="barra w-full rounded-t-[3px]"
                  style={{
                    height: Math.max(l.total.ARS > 0 ? 3 : 0, alto),
                    background: k === 0 ? "var(--acento)" : conResaltado.has(l.mes) ? "rgba(226,162,75,.45)" : "rgba(237,233,225,.16)",
                    animationDelay: `${(0.4 + k * 0.08).toFixed(2)}s`,
                  }}
                />
              </div>
            );
          })}
        </div>
        <div className="grid grid-cols-7 gap-2 text-center font-mono text-[10px] text-texto-suave">
          {linea.map((l) => (
            <span key={l.mes}>{mesCorto(l.mes)}</span>
          ))}
        </div>
        <span className="text-sm text-acento">{textoLinea}</span>
      </div>

      {(!tieneCuentas || recordatorios.length > 0) && (
        <div className="aparecer flex flex-col" style={{ animationDelay: ".4s" }}>
          <span className="mb-1 font-mono text-[11px] tracking-[0.16em] text-texto-suave">TARJETAS</span>
          {!tieneCuentas && (
            <Link href="/tarjetas" className="mt-1.5 rounded-2xl border border-acento/40 px-4 py-3.5 text-[15px] leading-snug">
              Empezá cargando tus tarjetas y cuentas: con el cierre y el vencimiento armo todo lo demás. <span className="text-acento">→</span>
            </Link>
          )}
          {recordatorios.map((r) => (
            <FilaTarjeta key={r.cuenta.id} r={r} onPagar={onPagar} onDeshacer={onDeshacer} />
          ))}
        </div>
      )}

      {consejo && (
        <div className="aparecer flex flex-col gap-1.5 rounded-[18px] border border-white/10 bg-[rgba(22,22,21,.45)] px-4 py-3.5 backdrop-blur-[16px]" style={{ animationDelay: ".5s" }}>
          <div className="flex items-start justify-between gap-3">
            <span className="font-mono text-[10px] tracking-[0.16em] text-acento">CONSEJO</span>
            <button onClick={() => descartar(consejo.id)} className="-m-2 p-2 text-xs text-texto-suave" aria-label="Ver otro consejo">
              Otro
            </button>
          </div>
          <span className="text-sm">{consejo.titulo}</span>
          <p className="text-xs leading-relaxed text-texto-suave">{consejo.texto}</p>
        </div>
      )}
    </main>
  );
}

/** Una tarjeta en el inicio: cuándo vence, cuándo cierra y cuánto. Tocando el nombre se abre su página. */
function FilaTarjeta({ r, onPagar, onDeshacer }: {
  r: RecordatorioDeTarjeta;
  onPagar: (r: RecordatorioDeTarjeta) => Promise<void>;
  onDeshacer: (r: RecordatorioDeTarjeta) => void;
}) {
  const [ocupado, setOcupado] = useState(false);
  const p = r.pago;
  const montos = p ? (["ARS", "USD"] as const).filter((m) => p.total[m] > 0) : [];
  // Cierre y vencimiento en el orden en que pasan.
  const fechas = [
    { fecha: r.cierre, texto: `cierra ${diaMes(r.cierre)}` },
    ...(p ? [{ fecha: p.resumen.vencimiento, texto: p.vencido ? `venció ${diaMes(p.resumen.vencimiento)} · ¿ya lo pagaste?` : `vence ${diaMes(p.resumen.vencimiento)}` }] : []),
  ]
    .sort((a, b) => (a.fecha < b.fecha ? -1 : 1))
    .map((f) => f.texto);
  const nombres = r.terminan.map((g) => g.descripcion ?? "una compra");
  return (
    <div className="flex items-center justify-between gap-3 border-b border-white/[.08] py-3">
      <Link href={`/tarjetas/${r.cuenta.id}`} className="flex min-w-0 flex-col gap-[3px]">
        <span className="text-[15px]">{r.cuenta.nombre}</span>
        <span className={`text-xs ${p?.vencido ? "text-[#E8957A]" : "text-texto-suave"}`}>{fechas.join(" · ")}</span>
        {montos.length > 0 && nombres.length > 0 && (
          <span className="text-xs text-acento">
            Última cuota de {nombres.slice(0, 2).join(" y ")}
            {nombres.length > 2 ? " y más" : ""}
          </span>
        )}
      </Link>
      <div className="flex flex-none flex-col items-end gap-1.5">
        <span className="font-mono text-sm">
          {montos.length === 0 ? <span className="text-texto-tenue">nada por pagar</span> : montos.map((m) => formatear(p!.total[m], m)).join(" + ")}
        </span>
        {montos.length > 0 && (
          <button
            disabled={ocupado}
            onClick={async () => {
              setOcupado(true);
              await onPagar(r);
              setOcupado(false);
            }}
            className="h-7 rounded-full border border-acento px-3 text-xs text-acento disabled:opacity-50"
          >
            Marcar pagado
          </button>
        )}
        {r.recienPagado && (
          <button onClick={() => onDeshacer(r)} className="text-[11px] text-texto-tenue">
            Deshacer el pago del {diaMes(r.recienPagado.vencimiento)}
          </button>
        )}
      </div>
    </div>
  );
}

function UnoMenos({ gastos, onSeguir }: { gastos: Gasto[]; onSeguir: () => void }) {
  const nombres = gastos.map((g) => g.descripcion ?? "una compra en cuotas");
  const lista = nombres.length === 1 ? nombres[0] : `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
  return (
    <div role="dialog" aria-label="Compra terminada de pagar" className="cubrir pantalla-completa z-50 flex flex-col items-center justify-center gap-7 bg-fondo/35 px-9 text-center">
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
          {gastos.length > 1 ? `${gastos.length} menos.` : "Uno menos."}
        </span>
        <span className="aparecer text-base leading-[1.45] text-[#D6D1C7]" style={{ animationDelay: ".5s" }}>
          Terminaste de pagar {lista}.
          <br />
          Así se construye la libertad.
        </span>
      </div>
      <button onClick={onSeguir} className="aparecer h-[52px] rounded-full bg-texto px-10 text-[15px] font-medium text-fondo" style={{ animationDelay: ".9s" }}>
        Seguir
      </button>
    </div>
  );
}
