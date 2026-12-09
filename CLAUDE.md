@AGENTS.md

# main

App de finanzas personales (PWA instalable en iPhone y compu). Primero para uso propio; después, a la venta.
Nombre provisorio: "main", siempre en minúscula.

## Cómo trabajamos

- Hablar en español rioplatense. Nombres simples.
- Plan antes de código: no construir nada grande sin un plan acordado.
- No dar la razón por defecto: ante cada idea, decir costos, riesgos y alternativas.
- Nunca guardar números de tarjeta: solo apodo y últimos 4.

## Trazabilidad (obligatoria en cada cambio)

- Código: una rama por tarea, commits claros, `CHANGELOG.md` actualizado y etiqueta `vX.Y.Z` en cada entrega. La versión de `package.json` se ve en el menú de la app.
- Datos: la tabla `historial` (triggers en Supabase) guarda cada alta, cambio y baja con el antes y el después; se consulta en la app (Menú → Historial de cambios). Toda tabla nueva lleva su trigger `registrar_historial`.
- Base de datos: cambios solo con migraciones numeradas en `supabase/migrations/` (nunca editar una ya corrida); el usuario las corre en el SQL Editor.
- Borrar siempre deja rastro en el historial; para cuentas y objetivos, preferir archivar.

## Stack

Next.js (App Router, `src/`), TypeScript, Tailwind. Datos en Supabase, deploy en Vercel (rama main).
Notion es una integración opcional con sincronización, nunca la fuente de verdad.

- Cálculo puro y con pruebas en `src/lib/` (`npm test`). Pantallas en `src/app/(app)/`, que cargan todo con `datos.tsx`.
- Modo demo solo para programar: con `npm run dev` y la cookie `main_demo=1`, la app usa datos de ejemplo (`src/lib/demo.ts`) y no guarda nada. En producción no existe.

## Diseño (fase 0, cerrada)

Maquetas: https://claude.ai/artifact/GrPitrWiP5e9wGEyi9WkrE (fila D = entrada e inicio, fila F = pantallas de la Fase 1).
- Fondo #0C0C0D, texto #EDE9E1, acento ámbar #E2A24B. Geist para texto, Geist Mono para números.
- Frases de bienvenida: motivacionales o de poder personal, nunca sobre deudas ni tarjetas.
- Animación completa solo en la primera apertura del día; tocar salta la animación; respetar "Reducir movimiento".
- Fondos ilustrados que rotan según la hora; en el inicio se difuminan detrás de los datos.
- Fondo (v0.8.0): una sola capa en el layout (`FondoApp`); cada pantalla pide su modo con `useFondo` (nítido en la entrada, apenas desenfocado detrás de los datos, más oscuro en las listas). El usuario prefiere San Francisco (lo asocia a éxito personal; le gustan los datos y las ciudades): es el fondo por defecto; Menú → Fondo permite Montañas o Todos. Las escenas nuevas salen de `scripts/fondos.mjs`.

## Reglas del negocio (Fase 1)

- Libre para gastar = ingresos cobrados del mes − suscripciones − tarjetas pagadas en el mes − gastos con cuentas del mes − aportes a objetivos del mes.
- Tarjetas (v0.7.0, decidido por el usuario): comprar con tarjeta es solo un registro (en Movimientos se ve apagado, "con tarjeta"). Lo que baja el disponible es pagar el resumen: el día del pago y por el monto pagado (editable, puede traer intereses o impuestos; `pagos_resumen.fecha/monto_ars/monto_usd`, migración 0004). Lo que falta pagar del mes se muestra abajo del disponible ("Falta pagar $X de tarjetas · te quedarían $Y"). Pagar siempre abre una hoja: nunca paga de un toque.
- Tres categorías para todo gasto y suscripción: Necesidad, Gusto y Ahorro (`categorias.tsx`, colores fijos). Un gasto de Ahorro sale del disponible y suma a Ahorrado; si se elige un objetivo, se guarda como aporte. Los gastos viejos pueden quedar "sin categoría".
- Todo se puede deshacer: guardar, cambiar, borrar y marcar pagado muestran un aviso con "Deshacer" (6 s). Borrar no pide confirmación porque se deshace.
- Borrar se hace desde el botón Borrar del encabezado de cada hoja (gasto, ingreso, pago).
- Cuotas: si la compra es hasta el día de cierre, entra en el resumen que cierra ese mes; si es después, en el siguiente. Cada cuota se paga en el mes en que vence su resumen. El cierre se puede corregir mes a mes.
- Pesos y dólares por cuenta (ARQ en dólares); se muestran por separado, sin convertir.
- Calendario: suscripción .ics de solo lectura (iPhone y Google). Para cambiar algo se entra a main.

## Acceso

- Mail + contraseña con Supabase Auth. El registro desde la app está apagado: los usuarios se crean desde el panel de Supabase.
- Se descartó el código por mail porque Supabase exige un servidor de correo propio (SMTP) para editar las plantillas, y el link mágico en el iPhone abre Safari y no la app instalada.
- Sumar personas (v0.9.0): se crean en Supabase (Authentication → Users → Add user, con "Auto Confirm"); cada uno cambia su contraseña en Menú → Tu cuenta. Los datos quedan separados por RLS, pero el dueño del proyecto de Supabase los puede ver desde el panel: avisarle a quien se sume.
- Hojas (v0.9.0): "Atrás" las cierra (`useAtrasCierra` en `piezas.tsx`); un link adentro de una hoja va con `replace` y `salirDeLaHoja()`.
- Pendiente: passkeys (Face ID) cuando dejen de estar en beta en Supabase; SMTP con dominio propio antes de vender (Fase 4).

## Fase 1 (v0.3.0, construida)

Todas las pantallas de las maquetas: entrada, inicio, nuevo gasto, tarjetas y cuentas, movimientos, ingresos y suscripciones, objetivos, simulador, calendario (.ics en `/cal/[token]`), historial, atajo del iPhone (`/?nuevo=1&monto=…&desc=…`) y consejos con los números del usuario.
Decisiones tomadas al construir:
- Lo pagado con una cuenta cuenta el día del gasto. Lo comprado con tarjeta, recién cuando se paga el resumen (hasta la v0.6.0 contaba el mes del vencimiento, pagado o no). Los resúmenes se nombran por el mes en que vencen.
- Inicio (v0.6.0): "Tarjetas · {mes}" muestra, por tarjeta, el resumen que vence este mes (`pagosDelMes`) con sus cuotas ("la tele 2/3") y un botón Pagar. Después de pagar, la fila sigue siendo ese mismo resumen ("✓ Pagado"): nunca salta al siguiente bajo el dedo (eso causó un pago doble). Un resumen del mes anterior sin pagar sigue apareciendo hasta 31 días después de vencer. Los anteriores se pagan o corrigen en la página de la tarjeta (PAGOS).
- Las suscripciones se restan aparte: no se cargan también como gasto.
- Los ingresos "que se repiten" no se cargan solos: el mes siguiente aparecen con "Ya lo cobré".
- Menos información a la vista (v0.4.0): las listas muestran lo esencial y el detalle va en su propia página; la configuración, detrás de un botón Editar. Cada tarjeta tiene su página (`/tarjetas/[id]`) con el próximo vencimiento y sus compras en cuotas, que se tocan para corregir.
- Navegación (v0.5.0): barra fija abajo (`barra.tsx`) con la casa al medio y Movimientos, Tarjetas | Calendario, Ahorro; el resto en el menú del inicio. El inicio muestra Disponible, Gastos del mes, Ahorrado, botones Gasto/Ingreso, la línea de libertad y una fila por tarjeta. Nunca la lista de gastos del día a día: para eso está Movimientos.
- Velocidad (v0.6.0): copia de los datos en el dispositivo (`localStorage`, por persona, se borra al salir) para abrir al instante; después se actualiza desde Supabase.
- Más adelante: subcategorías automáticas por descripción.
- Dólar (v0.8.0): cotizaciones de DolarApi (pública, sin clave) y la historia de ArgentinaDatos, con copia en el dispositivo. Valores propios, ocultos y país se guardan en `localStorage`. Es solo información: nunca se mezcla con los totales. Acciones y ETF quedaron afuera: las fuentes gratis exigen clave o no permiten leerlas desde el navegador.
- Movimientos (v0.8.0): buscador en todos los meses, filtros, exportar CSV (`src/lib/exportar.ts`) y comparación con el mes pasado a esta altura sin contar lo ahorrado (`salioHasta`).
Pendiente: confirmar con un resumen real que una compra el día del cierre entra en ese resumen.
