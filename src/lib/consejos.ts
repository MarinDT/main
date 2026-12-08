// Consejos cortos. Primero los que usan tus números; si no aplica ninguno,
// uno general que rota por día. Siempre en positivo, nunca para retar.

import { formatear } from "./plata.ts";
import { nombreMes } from "./fechas.ts";
import type { Mes } from "./modelo.ts";

export interface Consejo {
  id: string;
  titulo: string;
  texto: string;
}

export interface Contexto {
  /** Día del mes (1–31) y días que tiene el mes. */
  dia: number;
  diasDelMes: number;
  cobrado: number;
  libre: number;
  tarjetas: number;
  suscripciones: number;
  /** Lo que vence de tarjetas el mes que viene. */
  tarjetasProximoMes: number;
  /** Último mes con cuotas en pesos, o null. */
  libreDeCuotasEn: Mes | null;
  tieneFondoDeEmergencia: boolean;
  cantidadObjetivos: number;
}

export const GENERALES: Consejo[] = [
  {
    id: "fondo",
    titulo: "¿Para qué un fondo de emergencia?",
    texto: "Es plata guardada solo para imprevistos: una rotura, un mes sin ingresos. Lo ideal es juntar de 3 a 6 meses de tus gastos fijos. Con eso, un problema no se vuelve una deuda.",
  },
  {
    id: "50-30-20",
    titulo: "La regla 50/30/20",
    texto: "Una forma simple de ordenar el mes: 50% para lo necesario (alquiler, comida, servicios), 30% para lo que te gusta y 20% para ahorrar o pagar deudas. No es ley: es un punto de partida.",
  },
  {
    id: "pagarse-primero",
    titulo: "Pagate primero",
    texto: "Apenas cobrás, separá lo que querés ahorrar, antes de gastar. Si esperás a ver qué sobra a fin de mes, casi nunca sobra.",
  },
  {
    id: "minimo",
    titulo: "El pago mínimo sale caro",
    texto: "Pagar solo el mínimo de la tarjeta deja el resto financiado con intereses altos. Si podés, pagá el total del resumen; si no, lo más que puedas.",
  },
  {
    id: "cuotas-sin-interes",
    titulo: "Cuotas sin interés",
    texto: "Con inflación, pagar en cuotas fijas sin interés suele convenir: la cuota pesa menos cada mes. El riesgo es sumar tantas que el mes que viene ya esté gastado.",
  },
  {
    id: "gastos-hormiga",
    titulo: "Los gastos hormiga",
    texto: "El café, el delivery, la app que no usás. Cada uno es poco, juntos son mucho. Mirarlos una vez por mes ya ayuda a decidir cuáles valen la pena.",
  },
  {
    id: "objetivo-con-fecha",
    titulo: "Un objetivo con fecha",
    texto: "Ahorrar \"para algún día\" cuesta. Ponerle nombre, monto y fecha a lo que querés lo vuelve concreto, y te dice cuánto separar por mes.",
  },
  {
    id: "interes-compuesto",
    titulo: "El interés compuesto",
    texto: "Cuando lo que ganás también empieza a ganar, el ahorro crece cada vez más rápido. Por eso empezar temprano, aunque sea con poco, pesa más que el monto.",
  },
];

/** Consejos que salen de tus números, en orden de importancia. */
export function consejosConTusNumeros(c: Contexto): Consejo[] {
  const salida: Consejo[] = [];
  const quedan = c.diasDelMes - c.dia + 1;

  if (c.cobrado > 0 && c.libre < 0) {
    salida.push({
      id: "libre-negativo",
      titulo: "Este mes viene ajustado",
      texto: `Lo comprometido supera lo cobrado por ${formatear(-c.libre)}. Frenar las compras en cuotas nuevas hasta el mes que viene te da aire.`,
    });
  }
  if (c.cobrado > 0 && c.tarjetas / c.cobrado > 0.3) {
    const pct = Math.round((c.tarjetas / c.cobrado) * 100);
    salida.push({
      id: "tarjetas-altas",
      titulo: "Las tarjetas pesan",
      texto: `Este mes las tarjetas se llevan el ${pct}% de lo que cobraste. Por debajo del 30% el mes respira mejor.`,
    });
  }
  if (c.cobrado > 0 && c.libre > 0 && quedan > 0) {
    salida.push({
      id: "por-dia",
      titulo: "Tu libre, por día",
      texto: `Te quedan ${formatear(c.libre)} para ${quedan} ${quedan === 1 ? "día" : "días"}: unos ${formatear(Math.floor(c.libre / quedan / 100) * 100)} por día.`,
    });
  }
  if (c.tarjetasProximoMes > 0 && c.tarjetasProximoMes < c.tarjetas) {
    salida.push({
      id: "baja-proximo",
      titulo: "El mes que viene baja",
      texto: `En tarjetas pagás ${formatear(c.tarjetas - c.tarjetasProximoMes)} menos que este mes. Si mantenés el ritmo, ese margen puede ir directo a ahorro.`,
    });
  }
  if (c.libreDeCuotasEn) {
    salida.push({
      id: "libre-de-cuotas",
      titulo: "Tu fecha de libertad",
      texto: `Si no sumás cuotas nuevas, en ${nombreMes(c.libreDeCuotasEn, true)} pagás la última. Después, todo lo que entra es tuyo.`,
    });
  }
  if (!c.tieneFondoDeEmergencia) {
    salida.push({ ...GENERALES[0], id: "sin-fondo" });
  }
  if (c.cantidadObjetivos === 0) {
    salida.push(GENERALES[6]);
  }
  return salida;
}

/**
 * El consejo del día: alterna entre los de tus números y los generales para
 * que no siempre sea el mismo. `semilla` suele ser el número de día del año.
 */
export function consejoDelDia(c: Contexto, semilla: number, descartados: string[] = []): Consejo | null {
  const propios = consejosConTusNumeros(c).filter((k) => !descartados.includes(k.id));
  const generales = GENERALES.filter((k) => !descartados.includes(k.id));
  const usarPropio = propios.length > 0 && (semilla % 3 !== 2 || generales.length === 0);
  if (usarPropio) return propios[semilla % propios.length];
  if (generales.length > 0) return generales[semilla % generales.length];
  return null;
}
