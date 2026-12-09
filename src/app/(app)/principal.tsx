"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { escenasPara, useEstilo, useFondo } from "@/componentes/fondo";
import { useAviso, useContador } from "@/componentes/piezas";
import { consejoDelDia } from "@/lib/consejos";
import { mesDe } from "@/lib/cuotas";
import { DIAS_CORTOS, diaDeSemana, diaMes, diasEntre, franjaDe, mesCorto, nombreMes, type Franja } from "@/lib/fechas";
import { frases } from "@/lib/frases";
import { corto, formatear, leerMonto } from "@/lib/plata";
import type { Gasto, Mes } from "@/lib/modelo";
import { detalleDelMes, montoDelPago, ultimoMesConCuotas, type CuotaDeGasto, type NumerosDelMes, type PagoDelMes } from "@/lib/resumen";
import type { PorMoneda } from "@/lib/modelo";
import { CATEGORIA } from "./categorias";
import { useInicioVisible } from "./barra";
import { useDatos } from "./datos";
import { useBlue } from "./dolar/cotizaciones";
import { HojaGasto, type GastoGuardado, type GastoInicial } from "./hoja-gasto";
import { HojaIngreso } from "./ingresos/hojas";
import { HojaPago, type PagoGuardado } from "./hoja-pago";
import { BotonMenu } from "./menu";
import { useNumeros } from "./numeros";

type Pantalla = "espera" | "entrada" | "flash" | "inicio";

const CLAVE_DIA = "main.ultimaEntrada";
const CLAVE_SESION = "main.sesion";
const CLAVE_CONSEJOS = "main.consejosVistos";

export function Principal() {
  const { listo, hoy, datos } = useDatos();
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
  const [hojaPago, setHojaPago] = useState<PagoDelMes | null>(null);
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
    const t = setTimeout(() => setPantalla("inicio"), 1000);
    return () => clearTimeout(t);
  }, [pantalla]);

  const [estilo] = useEstilo();
  const escenas = escenasPara(estilo, franja);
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
    if (!g.etiqueta) return decir(g.mensaje, g.deshacer);
    const r = destino.current?.getBoundingClientRect();
    const origenX = window.innerWidth / 2;
    const origenY = window.innerHeight - 160;
    const vx = r ? r.left + r.width / 2 - origenX : 0;
    const vy = r ? r.top + r.height / 2 - origenY : -400;
    setVolando({ texto: g.etiqueta, vx, vy, n: Date.now() });
    if (g.enCuotas) setResaltado(g.id);
    setTimeout(() => {
      setVolando(null);
      decir(g.mensaje, g.deshacer);
    }, 850);
  }

  function alPagar(p: PagoDelMes, g: PagoGuardado) {
    if (g.nuevo && p.terminan.length > 0) setLiberado(p.terminan);
    decir(g.mensaje, g.deshacer);
  }

  const borroso = pantalla !== "entrada" || saliendo;
  useFondo(liberado ? "brillo" : borroso ? "borroso" : "nitido", pantalla === "espera" ? null : escena);

  return (
    <>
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
          onPagar={setHojaPago}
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
      {hojaIngreso && <HojaIngreso onCerrar={() => setHojaIngreso(false)} onGuardado={(texto, _m, deshacer) => decir(texto, deshacer)} />}
      {hojaPago && (
        <HojaPago
          cuenta={hojaPago.cuenta}
          periodo={hojaPago.resumen.periodo}
          vencimiento={hojaPago.resumen.vencimiento}
          sugerido={hojaPago.total}
          pago={hojaPago.pago}
          onCerrar={() => setHojaPago(null)}
          onGuardado={(g) => alPagar(hojaPago, g)}
        />
      )}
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

function Inicio({ frase, numeros, destino, resaltado, tieneCuentas, onVolver, onGasto, onIngreso, onPagar }: {
  frase: string;
  numeros: Numeros;
  destino: React.RefObject<HTMLAnchorElement | null>;
  resaltado: string | null;
  tieneCuentas: boolean;
  onVolver: () => void;
  onGasto: () => void;
  onIngreso: () => void;
  onPagar: (p: PagoDelMes) => void;
}) {
  const { datos } = useDatos();
  const { delMes, mes, dia, diasDelMes, linea, ultimoMesConCuotas, cuotas, pagosDelMes, ahorrado, aPagar } = numeros;
  const libre = useContador(delMes.libre.ARS, 0.3);
  const hayDolares = delMes.cobrado.USD !== 0 || delMes.libre.USD !== 0;
  // Solo de referencia: cuánto serían esos dólares en pesos. Nunca se suma al disponible.
  const blue = useBlue(hayDolares);
  const [descartados, setDescartados] = useState<string[]>([]);
  const [mesElegido, setMesElegido] = useState<Mes | null>(null);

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
        // Para los consejos, lo libre ya descontando las tarjetas que faltan pagar.
        libre: delMes.libre.ARS - aPagar.ARS,
        tarjetas: linea[0].total.ARS,
        suscripciones: delMes.suscripciones.ARS,
        tarjetasProximoMes: linea[1].total.ARS,
        libreDeCuotasEn: ultimoMesConCuotas,
        tieneFondoDeEmergencia: datos.objetivos.some((o) => !o.archivado && /emergencia/i.test(o.nombre)),
        cantidadObjetivos: datos.objetivos.filter((o) => !o.archivado).length,
      },
      semilla,
      descartados,
    );
  }, [numeros, descartados, dia, diasDelMes, delMes, aPagar, linea, ultimoMesConCuotas, datos.objetivos]);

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
        {hayDolares && (
          <span className="font-mono text-xs text-texto-suave">
            En dólares: {formatear(delMes.libre.USD, "USD")}
            {blue?.compra && delMes.libre.USD > 0 ? (
              <Link href="/dolar" className="text-texto-tenue">
                {" "}· ≈ {formatear(Math.round((delMes.libre.USD * blue.compra) / 100) * 100)} al blue
              </Link>
            ) : null}
          </span>
        )}
        {(aPagar.ARS > 0 || aPagar.USD > 0) && (
          <span className="text-[13px] leading-snug text-texto-suave">
            Falta pagar{" "}
            <span className="font-mono text-texto">
              {[aPagar.ARS > 0 ? formatear(aPagar.ARS) : null, aPagar.USD > 0 ? formatear(aPagar.USD, "USD") : null].filter(Boolean).join(" + ")}
            </span>{" "}
            de tarjetas
            {aPagar.ARS > 0 && (
              <>
                {" "}· te quedarían <span className="font-mono text-texto">{formatear(delMes.libre.ARS - aPagar.ARS)}</span>
              </>
            )}
          </span>
        )}
        {delMes.cobrado.ARS === 0 && tieneCuentas && (
          <button onClick={onIngreso} className="self-start text-left text-sm text-acento">
            Cargá lo que cobraste este mes para ver tu disponible real →
          </button>
        )}
      </div>

      <div className="aparecer -mt-1 flex gap-2.5" style={{ animationDelay: ".25s" }}>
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

      <EsteMes delMes={delMes} ahorrado={ahorrado} destino={destino} />

      {!tieneCuentas && (
        <Link href="/tarjetas" className="aparecer rounded-2xl border border-acento/40 px-4 py-3.5 text-[15px] leading-snug">
          Empezá cargando tus tarjetas y cuentas: con el cierre y el vencimiento armo todo lo demás. <span className="text-acento">→</span>
        </Link>
      )}
      {pagosDelMes.length > 0 && (
        <div className="aparecer flex flex-col" style={{ animationDelay: ".35s" }}>
          <span className="mb-1 font-mono text-[11px] tracking-[0.16em] text-texto-suave">TARJETAS · {nombreMes(mes).toUpperCase()}</span>
          {pagosDelMes.map((p) => (
            <FilaPago key={`${p.cuenta.id}-${p.resumen.periodo}`} p={p} cuotas={cuotas} onPagar={onPagar} />
          ))}
        </div>
      )}

      <div className="aparecer flex flex-col gap-3" style={{ animationDelay: ".3s" }}>
        <div className="flex justify-between font-mono text-[11px] tracking-[0.16em] text-texto-suave">
          <span>LÍNEA DE LIBERTAD</span>
          <span>TARJETAS / MES</span>
        </div>
        <div className="grid h-[126px] grid-cols-7 items-end gap-2 border-b border-texto/18">
          {linea.map((l, k) => {
            const alto = Math.round((l.total.ARS / maximo) * 100 * 0.84);
            const mostrarValor = l.total.ARS > 0 && (k === 0 || l === ultimoConValor || l.mes === mesElegido);
            const elegido = l.mes === mesElegido;
            const apagado = mesElegido !== null && !elegido;
            return (
              <button
                key={l.mes}
                onClick={() => setMesElegido(elegido ? null : l.mes)}
                aria-pressed={elegido}
                aria-label={`${nombreMes(l.mes)}: ${formatear(l.total.ARS)}${l.total.USD > 0 ? ` y ${formatear(l.total.USD, "USD")}` : ""} de tarjetas. Ver el detalle.`}
                className="flex h-full flex-col items-center justify-end gap-1.5 transition-opacity duration-300"
                style={{ opacity: apagado ? 0.45 : 1 }}
              >
                <span className={`font-mono text-[10px] ${elegido ? "text-texto" : "text-texto-suave"}`}>{mostrarValor ? corto(l.total.ARS) : ""}</span>
                <span
                  className="barra block w-full rounded-t-[3px]"
                  style={{
                    height: Math.max(l.total.ARS > 0 ? 3 : 0, alto),
                    background: k === 0 ? "var(--acento)" : elegido ? "rgba(237,233,225,.7)" : conResaltado.has(l.mes) ? "rgba(226,162,75,.45)" : "rgba(237,233,225,.16)",
                    animationDelay: `${(0.4 + k * 0.08).toFixed(2)}s`,
                  }}
                />
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-7 gap-2 text-center font-mono text-[10px] text-texto-suave">
          {linea.map((l) => (
            <span key={l.mes} className={l.mes === mesElegido ? "text-texto" : ""}>
              {mesCorto(l.mes)}
            </span>
          ))}
        </div>
        {mesElegido ? (
          <DetalleMes key={mesElegido} mes={mesElegido} cuotas={cuotas} esteMes={mes} onCerrar={() => setMesElegido(null)} />
        ) : (
          <span className="flex flex-col gap-1">
            <span className="text-sm text-acento">{textoLinea}</span>
            {linea.some((l) => l.total.ARS > 0 || l.total.USD > 0) && <span className="text-xs text-texto-tenue">Tocá un mes para ver qué pagás.</span>}
          </span>
        )}
      </div>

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

/**
 * Una tarjeta en el inicio: qué cuotas pagás este mes, cuánto y el botón Pagar,
 * que abre la hoja de pago (nunca paga de un toque). Pagada, muestra lo que
 * pagaste y se toca para corregirlo o borrarlo.
 */
function FilaPago({ p, cuotas, onPagar }: { p: PagoDelMes; cuotas: CuotaDeGasto[]; onPagar: (p: PagoDelMes) => void }) {
  const monto = p.pago ? montoDelPago(p.pago, cuotas) : p.total;
  const texto = (["ARS", "USD"] as const)
    .filter((m) => monto[m] > 0)
    .map((m) => formatear(monto[m], m))
    .join(" + ");
  const detalle = [
    ...p.cuotas.map((c) => `${c.gasto.descripcion ?? "compra"} ${c.numero}/${c.de}`),
    ...(p.sueltas > 0 ? [p.sueltas === 1 ? "1 compra en un pago" : `${p.sueltas} compras en un pago`] : []),
  ].join(" · ");
  return (
    <div className="flex items-center justify-between gap-3 border-b border-white/[.08] py-3">
      <Link href={`/tarjetas/${p.cuenta.id}`} className="flex min-w-0 flex-col gap-[3px]">
        <span className="text-[15px]">{p.cuenta.nombre}</span>
        {detalle && <span className="truncate text-xs text-texto-suave">{detalle}</span>}
        <span className={`text-[11px] ${p.vencido && !p.pagado ? "text-[#E8957A]" : "text-texto-tenue"}`}>
          {p.pago ? `pagado el ${diaMes(p.pago.fecha)}` : `${p.vencido ? "venció" : "vence"} ${diaMes(p.resumen.vencimiento)}`}
        </span>
      </Link>
      <div className="flex flex-none flex-col items-end gap-1.5">
        <span className={`font-mono text-sm ${p.pagado ? "text-texto-suave" : ""}`}>{texto}</span>
        {p.pagado ? (
          <button onClick={() => onPagar(p)} className="-my-1 py-1 text-xs" style={{ color: CATEGORIA.ahorro.color }}>
            ✓ Pagado ›
          </button>
        ) : (
          <button onClick={() => onPagar(p)} className="h-8 rounded-full bg-acento px-4 text-xs font-medium text-fondo">
            Pagar
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Guía 50/30/20 (popularizada por Elizabeth Warren): necesidades hasta la
 * mitad de lo cobrado, gustos hasta un 30% y al menos un 20% al ahorro.
 */
const GUIA = {
  necesidad: { ideal: 50, tope: true },
  gusto: { ideal: 30, tope: true },
  ahorro: { ideal: 20, tope: false },
} as const;

/** En qué se fue la plata del mes: una barra con Necesidad, Gusto y Ahorro sobre lo cobrado; lo que queda es lo libre. */
function EsteMes({ delMes, ahorrado, destino }: { delMes: NumerosDelMes; ahorrado: PorMoneda; destino: React.RefObject<HTMLAnchorElement | null> }) {
  const c = delMes.porCategoria;
  const partes = (["necesidad", "gusto", "ahorro", "sin"] as const).map((k) => ({ k, monto: Math.max(0, c[k].ARS) }));
  const salio = partes.reduce((s, x) => s + x.monto, 0);
  const cobrado = delMes.cobrado.ARS;
  // La barra es lo cobrado; si salió más de lo que entró, la barra es lo que salió.
  const base = Math.max(cobrado, salio, 1);
  const pct = (v: number) => Math.round((v / base) * 100);
  // La guía 50/30/20 solo tiene sentido sobre lo cobrado.
  const guia = cobrado > 0 && cobrado >= salio;
  if (salio === 0 && cobrado === 0) return null;
  return (
    <div className="aparecer flex flex-col gap-3.5 rounded-[18px] border border-white/10 bg-[rgba(22,22,21,.55)] px-4 pb-3.5 pt-4 backdrop-blur-[16px]" style={{ animationDelay: ".3s" }}>
      <Link ref={destino} href="/movimientos" className="flex flex-col gap-3.5">
        <span className="flex items-baseline justify-between font-mono text-[11px] tracking-[0.16em] text-texto-suave">
          <span>EN QUÉ SE VA</span>
          <span className="tracking-normal">{cobrado > 0 ? `de ${formatear(cobrado)} cobrados ›` : "›"}</span>
        </span>
        <span className="relative flex">
          <span className="flex h-3 w-full overflow-hidden rounded-full bg-texto/10" role="img" aria-label={partes.map((x) => `${CATEGORIA[x.k].nombre} ${pct(x.monto)}%`).join(", ")}>
            {partes.map((x) =>
              x.monto > 0 ? (
                <span key={x.k} className="barraX h-full border-r-2 border-[#161615] last:border-r-0" style={{ width: `${(x.monto / base) * 100}%`, background: CATEGORIA[x.k].color }} />
              ) : null,
            )}
          </span>
          {/* Marcas de la guía 50/30/20: hasta acá necesidades, hasta acá gustos. */}
          {guia &&
            [50, 80].map((m) => (
              <span key={m} className="absolute -bottom-1 -top-1 w-px bg-texto/45" style={{ left: `${m}%` }} aria-hidden="true" />
            ))}
        </span>
        <span className="grid grid-cols-3 gap-2">
          {partes.slice(0, 3).map((x) => {
            const g = GUIA[x.k as keyof typeof GUIA];
            const p = pct(x.monto);
            const fuera = guia && (g.tope ? p > g.ideal : p < g.ideal);
            return (
              <span key={x.k} className="flex flex-col gap-0.5">
                <span className="flex items-center gap-1.5 text-xs text-texto-suave">
                  <span className="h-2 w-2 rounded-full" style={{ background: CATEGORIA[x.k].color }} />
                  {CATEGORIA[x.k].nombre}
                </span>
                <span className="font-mono text-[15px]">{formatear(x.monto)}</span>
                <span className="font-mono text-[11px] text-texto-tenue">
                  <span style={fuera && g.tope ? { color: "#E8957A" } : !fuera && guia && !g.tope ? { color: CATEGORIA.ahorro.color } : undefined}>{p}%</span>
                  {guia && <span> · {g.tope ? "hasta" : "meta"} {g.ideal}%</span>}
                </span>
              </span>
            );
          })}
        </span>
        {c.sin.ARS > 0 && (
          <span className="text-xs text-texto-suave">
            {formatear(c.sin.ARS)} sin categoría · <span className="text-acento">tocá para ordenarlos</span>
          </span>
        )}
      </Link>
      <Link href="/objetivos" className="flex items-center justify-between gap-3 border-t border-white/[.08] pt-3 text-xs text-texto-suave">
        <span className="flex-none">Ahorrado</span>
        <span className="flex flex-wrap items-baseline justify-end gap-x-2 font-mono text-[13px] text-texto">
          <span className="whitespace-nowrap">{formatear(ahorrado.ARS)}</span>
          {ahorrado.USD !== 0 && <span className="whitespace-nowrap">{formatear(ahorrado.USD, "USD")}</span>}
          <span className="text-texto-suave">›</span>
        </span>
      </Link>
    </div>
  );
}
/**
 * Lo que se paga de tarjetas en un mes de la línea de libertad: el total, por
 * tarjeta y con cada cuota, y cuánto queda comprometido de ahí en adelante.
 */
function DetalleMes({ mes, cuotas, esteMes, onCerrar }: { mes: Mes; cuotas: CuotaDeGasto[]; esteMes: Mes; onCerrar: () => void }) {
  const { total, tarjetas, desdeAca, ultimas } = detalleDelMes(cuotas, mes);
  const ultimo = ultimoMesConCuotas(cuotas.filter((c) => mesDe(c.resumen.vencimiento) >= mes));
  const montos = (x: PorMoneda) =>
    [x.ARS > 0 || x.USD === 0 ? formatear(x.ARS) : null, x.USD > 0 ? formatear(x.USD, "USD") : null].filter(Boolean).join(" + ");
  const cantidad = tarjetas.reduce((s, t) => s + t.cuotas.length, 0);
  const MAX = 4;
  const caja = useRef<HTMLDivElement>(null);
  // Si el detalle queda abajo de la pantalla (o detrás de la barra), se acerca solo.
  useEffect(() => {
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    caja.current?.scrollIntoView({ block: "nearest", behavior: quieto ? "auto" : "smooth" });
  }, []);
  return (
    <div ref={caja} className="aparecer flex scroll-mb-[130px] flex-col gap-3 rounded-[18px] border border-white/10 bg-[rgba(22,22,21,.6)] px-4 pb-3 pt-3.5 backdrop-blur-[16px]" style={{ animationDuration: ".35s" }}>
      <div className="flex items-start justify-between gap-3">
        <span className="flex flex-col gap-1">
          <span className="font-mono text-[11px] tracking-[0.16em] text-texto-suave">
            {mes === esteMes ? "ESTE MES" : nombreMes(mes).toUpperCase()} · TARJETAS
          </span>
          <span className="font-mono text-[26px] font-medium leading-none tracking-[-0.02em]">{montos(total)}</span>
        </span>
        <button onClick={onCerrar} aria-label="Cerrar el detalle" className="-mr-2 -mt-1 flex h-9 w-9 flex-none items-center justify-center text-texto-suave">
          ✕
        </button>
      </div>
      {cantidad === 0 ? (
        <span className="text-sm text-texto-suave">En {nombreMes(mes)} no vence nada de tarjetas. Todo lo que entra es tuyo.</span>
      ) : (
        <>
          <span className="-mt-1 text-xs text-texto-suave">
            {cantidad} {cantidad === 1 ? "pago" : "pagos"} en {tarjetas.length} {tarjetas.length === 1 ? "tarjeta" : "tarjetas"}
            {ultimas > 0 ? ` · ${ultimas === 1 ? "1 compra termina" : `${ultimas} compras terminan`} este mes` : ""}
          </span>
          {tarjetas.map((t) => (
            <div key={t.cuenta.id} className="flex flex-col border-t border-white/[.08] pt-2.5">
              <Link href={`/tarjetas/${t.cuenta.id}`} className="flex items-baseline justify-between gap-3">
                <span className="text-[15px]">{t.cuenta.nombre} ›</span>
                <span className="font-mono text-sm">{montos(t.total)}</span>
              </Link>
              {t.cuotas.slice(0, MAX).map((c) => (
                <span key={`${c.gasto.id}-${c.numero}`} className="flex items-baseline justify-between gap-3 py-[3px] text-xs text-texto-suave">
                  <span className="min-w-0 truncate">
                    {c.gasto.descripcion || "Compra"}
                    <span className="text-texto-tenue">
                      {c.de > 1 ? ` · ${c.numero}/${c.de}${c.numero === c.de ? " · la última" : ""}` : " · en un pago"}
                    </span>
                  </span>
                  <span className="flex-none font-mono">{formatear(c.monto, c.moneda)}</span>
                </span>
              ))}
              {t.cuotas.length > MAX && (
                <span className="py-[3px] text-xs text-texto-tenue">
                  y {t.cuotas.length - MAX} más · <Link href={`/tarjetas/${t.cuenta.id}`} className="text-acento">ver todo</Link>
                </span>
              )}
            </div>
          ))}
        </>
      )}
      {ultimo && (desdeAca.ARS > 0 || desdeAca.USD > 0) && (
        <span className="border-t border-white/[.08] pt-2.5 text-xs leading-snug text-texto-suave">
          {ultimo === mes ? (
            <>Después de {nombreMes(mes)} no quedan cuotas.</>
          ) : (
            <>
              De {nombreMes(mes)} a {nombreMes(ultimo)} suman <span className="font-mono text-texto">{montos(desdeAca)}</span> en tarjetas.
            </>
          )}
        </span>
      )}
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
