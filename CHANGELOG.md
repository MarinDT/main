# Novedades de main

Cada versión tiene su etiqueta en git (`v0.3.0`, …) para poder volver a ver
el código tal como estaba. Los datos tienen su propia trazabilidad: la tabla
`historial` guarda cada alta, cambio y baja (se ve en la app, en
Menú → Historial de cambios).

Cómo se numera: el primer número sube al salir a la venta; el del medio, con
cada entrega de pantallas o funciones nuevas; el último, con arreglos.

## 0.9.0 · 09/12/2026 · Detalle de los meses y listo para compartir

No hace falta correr ninguna migración.

- Inicio: tocá un mes de la línea de libertad y ves qué pagás de tarjetas ese
  mes: el total, por tarjeta, cada cuota (cuál es la última) y cuánto suman
  las tarjetas desde ese mes hasta la última cuota. Tocá de nuevo para cerrar.
- Franja negra: lo que pasa por detrás de la barra de abajo se funde a negro,
  y las hojas (editar, cargar) se oscurecen abajo. Así la franja que dibuja el
  iPhone no corta las tarjetas de Ahorro ni la hoja de editar una tarjeta.
- "Atrás" cierra la hoja abierta en vez de irse de la pantalla (botón o gesto
  de volver en Android, flecha del navegador en la compu). Desde el menú, Atrás
  vuelve al inicio con el menú cerrado.
- Menú → Tu cuenta: muestra con qué mail entraste y permite cambiar la
  contraseña. Sirve para sumar personas: se crea el usuario en Supabase con una
  contraseña provisoria y cada uno pone la suya.
- En pantallas táctiles, botones y links responden al toque.
- Los chips del menú (Fondo) ya no se cortan en dos líneas.

## 0.8.0 · 09/12/2026 · San Francisco, dólar y búsqueda

No hace falta correr ninguna migración: todo lo nuevo se guarda en el
dispositivo (fondo elegido, país y valores propios del dólar) o se calcula.

- Volvió el fondo detrás de los datos. Se había perdido por un error: la pausa
  de las animaciones del fondo difuminado también frenaba su fundido de
  entrada, y la escena quedaba invisible.
- Escenas nuevas, dibujadas para main: San Francisco al atardecer con el Golden
  Gate, San Francisco de noche (skyline y Bay Bridge) y montañas nevadas al
  amanecer. Se generan con `node scripts/fondos.mjs`.
- El fondo ahora se ve en todas las pantallas, apenas desenfocado y más
  oscuro, con los paneles traslúcidos encima. Es una sola capa para toda la
  app: al navegar no se vuelve a cargar, solo cambia con una transición.
- Menú → Fondo: San Francisco (el de siempre), Montañas o Todos.
- Inicio: "En qué se va" muestra la guía 50/30/20 (necesidades hasta 50%,
  gustos hasta 30%, ahorro 20% o más), con marcas en la barra.
- Movimientos: buscador (en todos los meses, sin importar tildes), filtros
  por categoría, ingresos y tarjetas, cuánto suman las filas filtradas,
  y "gastaste X% más/menos que el mes pasado a esta altura" (sin contar lo
  ahorrado).
- Movimientos → CSV: exporta todos los movimientos (coma como separador y
  punto decimal, para planillas, pandas o R). En el iPhone abre la hoja de
  compartir.
- Nueva sección Dólar (Menú → Dólar): cotizaciones de DolarApi para Argentina
  (oficial, blue, MEP, CCL, tarjeta, cripto y mayorista, con la brecha contra el
  oficial), Uruguay, Chile, México, Colombia y Venezuela. Con Editar se pueden
  cambiar los valores, ocultar los que no interesan y sumar uno propio.
  Conversor, cuánto valen tus dólares ahorrados y un gráfico de blue y oficial
  de los últimos 90 días (ArgentinaDatos). Es solo información: nunca se
  mezcla con los totales.
- Inicio: al lado de "En dólares", cuánto serían al blue (referencia).
- Ahorro muestra el mismo total que "Ahorrado" en el inicio: ahora cuenta
  también los gastos de Ahorro sin objetivo (antes daba un número distinto).

## 0.7.2 · 09/12/2026 · Franja negra en las pestañas

No hace falta correr ninguna migración.

- La franja negra de abajo en Movimientos, Tarjetas, Calendario y Ahorro la
  dibuja el propio iPhone (error de iOS 26 con las apps instaladas, todavía
  abierto en WebKit): deja la app 62 px más corta que la pantalla. No se puede
  pintar desde main, así que el fondo de esas pantallas ahora se funde a negro
  abajo, como ya pasaba en el inicio, y el corte no se nota.

## 0.7.1 · 09/12/2026 · Franja negra abajo en el iPhone

No hace falta correr ninguna migración.

- Arreglo para la franja negra abajo con la app instalada en el iPhone. Es un
  error de iOS: después de abrir el teclado, la pantalla queda más chica y
  la barra flota. Ahora, al cerrarse el teclado o al volver a la app, main
  obliga al iPhone a medir la pantalla de nuevo.
- El fondo se estira por debajo, para que si queda alguna zona no se vea negra.
- Un pago de tarjeta sin cuotas cargadas muestra "$ 0" en Movimientos en vez
  de quedar sin monto.

## 0.7.0 · 09/12/2026 · Pagar la tarjeta es el gasto

Hay que correr la migración `0004_pagos_con_monto.sql` en el SQL Editor de
Supabase. Sin ella no se puede pagar una tarjeta (avisa que falta la migración).

- Comprar con tarjeta ahora es solo un registro: no baja el disponible. En
  Movimientos se ve apagado, con "con tarjeta" y cuándo se paga.
- Lo que baja el disponible es pagar el resumen: el día que lo pagás y por lo
  que pagaste. En Movimientos aparece "Pago Visa Galicia" con su monto.
- Pagar abre una hoja con el total de las cuotas ya puesto. Si el banco cobró
  otra cosa (intereses, impuestos), lo cambiás. También se elige el día; si
  ya lo habías pagado, está el botón "El día que venció".
- Abajo del disponible: "Falta pagar $X de tarjetas · te quedarían $Y", para
  no gastar de más antes de pagar.
- Un pago se toca para corregir el monto o el día, o para borrarlo (con
  Deshacer).
- Un resumen del mes pasado sin pagar sigue en el inicio hasta 31 días
  después de vencer, marcado como vencido.
- Botón Borrar a la vista, arriba en la hoja de cada gasto, ingreso y pago.
- Los resúmenes se nombran siempre por el mes en que vencen.

## 0.6.0 · 09/12/2026 · Categorías, pagar sin errores y deshacer

Hay que correr la migración `0003_categorias.sql` en el SQL Editor de
Supabase. Sin ella los gastos se guardan igual, pero las suscripciones no.

- Tres categorías: Necesidad, Gusto y Ahorro. Se eligen con tres botones
  grandes al cargar un gasto o una suscripción.
- Ahorro sale del disponible y suma a Ahorrado. Si elegís un objetivo, se
  guarda como aporte a ese objetivo.
- En el inicio, "En qué se va": una barra de colores con cuánto fue a cada
  categoría este mes y su porcentaje de lo cobrado. Avisa si hay gastos sin
  categoría.
- Tarjetas en el inicio, resumidas: por tarjeta, qué cuotas pagás este mes
  ("la tele 2/3"), cuándo vence y un botón Pagar.
- Arreglo: después de tocar Pagar, la fila saltaba al resumen siguiente y un
  segundo toque lo pagaba también. Ahora la fila queda en "✓ Pagado" con
  "deshacer".
- Deshacer en todos lados: al guardar, cambiar o borrar un gasto o ingreso, y
  al marcar pagado, aparece "Deshacer" unos segundos. Borrar ya no pregunta.
- En la página de cada tarjeta, sección Pagos: los resúmenes recientes con
  Pagado / Sin pagar, para corregir uno anterior.
- Movimientos muestra un punto de color con la categoría de cada gasto.
- Abre más rápido: muestra lo último que viste mientras trae lo nuevo, y la
  frase de entrada dura la mitad.

## 0.5.0 · 08/12/2026 · Barra de abajo e inicio más simple

No hace falta correr ninguna migración.

- Barra fija abajo en todas las pantallas: la casa redonda en el medio lleva
  al inicio; a los costados, Movimientos y Tarjetas, Calendario y Ahorro.
  No aparece durante la bienvenida animada.
- El menú de arriba queda solo para lo que se usa menos: Ingresos y
  suscripciones, ¿Y si lo compro? e Historial.
- Inicio con menos información: Disponible para gastar en grande, y dos
  cuadros con Gastos del mes (tarjetas que vencen + suscripciones + lo pagado
  con cuentas) y Ahorrado (lo juntado en objetivos). Cada cuadro se toca para
  ver el detalle.
- Botones grandes de Gasto e Ingreso en el inicio. Sale el + flotante.
- En lugar de "Próximos", una fila por tarjeta con cuándo cierra, cuándo vence
  y cuánto, con Marcar pagado y "Deshacer el pago" si te equivocaste. Ya no
  aparecen suscripciones ni la misma tarjeta repetida.
- Sale el anillo de "% de cuotas pagas". El consejo del día queda al final,
  más chico.
- Objetivos ahora se llama Ahorro.

## 0.4.0 · 08/12/2026 · Cada tarjeta con su página

No hace falta correr ninguna migración.

- La lista de tarjetas queda limpia: apodo, últimos 4, cuándo vence y cuánto.
  Ya no aparece la configuración de cierre y vencimiento en la misma pantalla.
- Al tocar una tarjeta se abre su página: el próximo vencimiento (y si ya
  cerró o todavía se le puede sumar algo), la línea del mes, qué pasa si
  comprás hoy y las compras en cuotas que tiene ("cuota 3 de 9 · termina en
  junio") con cuánto falta pagar en total.
- Cada compra en cuotas se toca para corregirla: monto, cantidad de cuotas,
  fecha, tarjeta o borrarla.
- La configuración (apodo, últimos 4, moneda, cierre, vencimiento y "el
  cierre de este mes es otro día") está detrás del botón Editar. Ahora
  también se pueden corregir los días de cierre y vencimiento ahí, además de
  archivar o borrar.
- Nuevo gasto: cualquier cantidad de cuotas (de 2 a 72, con − y +, más los
  atajos 3, 6, 9, 12 y 18) y se puede poner el monto de cada cuota en vez del
  total; main hace la cuenta (por ejemplo, 10 × $ 80.000 = $ 800.000).
- Arreglo: en las hojas largas, el botón Guardar se achicaba.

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
