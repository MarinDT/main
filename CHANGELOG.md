# Novedades de main

Cada versión tiene su etiqueta en git (`v0.3.0`, …) para poder volver a ver
el código tal como estaba. Los datos tienen su propia trazabilidad: la tabla
`historial` guarda cada alta, cambio y baja (se ve en la app, en
Menú → Historial de cambios).

Cómo se numera: el primer número sube al salir a la venta; el del medio, con
cada entrega de pantallas o funciones nuevas; el último, con arreglos.

## 0.3.1 · 08/12/2026 · Arreglos en el iPhone

- El menú y todas las hojas (nuevo gasto, tarjeta, ingreso…) se abren desde
  abajo sobre toda la pantalla y se pueden recorrer. Antes el menú quedaba
  pegado arriba, cortado, porque se dibujaba dentro del encabezado animado.
- Mientras una hoja está abierta, la pantalla de atrás no se mueve.
- El fondo llega hasta el borde de abajo: con la app instalada sobraba una
  franja negra. Ahora se usa el alto real de la pantalla (variable `--alto`).

## 0.3.0 · 08/12/2026 · Fase 1 completa

Para usar esta versión hay que correr una vez
`supabase/migrations/0002_resto_fase_1.sql` en Supabase. Sin eso, la app
funciona con tarjetas y gastos, y avisa arriba que falta la migración.

**Pantallas**
- Entrada con los fondos ilustrados de la maqueta D (bosque y naturaleza de
  mañana, desierto y naturaleza de tarde, ciudad y mar de noche). Animación
  completa solo la primera vez del día; después, la frase sola. Tocar salta.
- Inicio con los números reales: libre para gastar, % de cuotas pagas, línea
  de libertad, próximos vencimientos con "Marcar pagado" y "Uno menos." cuando
  se termina de pagar una compra, y un consejo del día con tus números.
- Nuevo gasto con cuotas, pesos o dólares, y fecha (para cargar compras viejas
  que todavía estás pagando). El monto vuela al anillo al guardar.
- Tarjetas y cuentas: cierre, vencimiento, cierre corrido de un mes, archivar.
- Movimientos: todo lo cargado mes por mes, para corregir o borrar.
- Ingresos (con cascada hasta el libre) y suscripciones. Los ingresos que se
  repiten se recuerdan el mes siguiente.
- Objetivos con ritmo y fecha estimada, sumar o sacar ahorro, "Lo lograste."
- ¿Y si lo compro?: simulador de cuotas sobre tu línea real.
- Calendario: link privado .ics para el iPhone o Google, con avisos.
- Historial de cambios: cada alta, cambio y baja, con el antes y el después.
- Atajo del iPhone: `/?nuevo=1&monto=12500&desc=Café` abre el gasto cargado.

**Base de datos (0002)**
- Tablas nuevas: ingresos, suscripciones, objetivos, aportes, pagos_resumen,
  preferencias. Todas con candado por usuario (RLS).
- Tabla `historial` llenada por triggers en todas las tablas, también en
  cuentas y gastos. Solo lectura desde la app.
- Función `calendario(token)` para el feed .ics, sin sesión ni claves secretas.

**Cálculo (con pruebas)**
- `plata`, `fechas`, `resumen`, `consejos`, `simulador`, `ics`: 55 pruebas.
- Decisión: lo comprado con tarjeta cuenta el mes en que vence el resumen; lo
  pagado con una cuenta, el día del gasto. Pesos y dólares nunca se mezclan.
- Decisión: un resumen vencido sin marcar aparece hasta 7 días; más atrás se
  da por pagado, para no llenar la lista con compras viejas.

## 0.2.0 · 08/12/2026 · Entrar con mail y contraseña

- Supabase Auth con mail y contraseña; el registro desde la app está apagado.
- Tablas `cuentas` y `gastos` con candado por usuario (migración 0001).
- Se descartó el código por mail (pide SMTP propio para editar plantillas).

## 0.1.0 · 07/12/2026 · Base

- Next.js, estilo del diseño D, app instalable en el iPhone.
- Cálculo de resúmenes y cuotas con pruebas automáticas.
