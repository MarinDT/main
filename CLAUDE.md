@AGENTS.md

# main

App de finanzas personales (PWA instalable en iPhone y compu). Primero para uso propio; después, a la venta.
Nombre provisorio: "main", siempre en minúscula.

## Cómo trabajamos

- Hablar en español rioplatense. Nombres simples.
- Plan antes de código: no construir nada grande sin un plan acordado.
- No dar la razón por defecto: ante cada idea, decir costos, riesgos y alternativas.
- Nunca guardar números de tarjeta: solo apodo y últimos 4.

## Stack

Next.js (App Router, `src/`), TypeScript, Tailwind. Datos en Supabase (por conectar). Deploy en Vercel (por conectar).
Notion es una integración opcional con sincronización, nunca la fuente de verdad.

## Diseño (fase 0, cerrada)

Maquetas: https://claude.ai/artifact/GrPitrWiP5e9wGEyi9WkrE (fila D = entrada e inicio, fila F = pantallas de la Fase 1).
- Fondo #0C0C0D, texto #EDE9E1, acento ámbar #E2A24B. Geist para texto, Geist Mono para números.
- Frases de bienvenida: motivacionales o de poder personal, nunca sobre deudas ni tarjetas.
- Animación completa solo en la primera apertura del día; tocar salta la animación; respetar "Reducir movimiento".
- Fondos ilustrados que rotan según la hora; en el inicio se difuminan detrás de los datos.

## Reglas del negocio (Fase 1)

- Libre para gastar = ingresos cobrados del mes − suscripciones − cuotas que vencen ese mes − gastos del mes.
- Cuotas: si la compra es hasta el día de cierre, entra en el resumen que cierra ese mes; si es después, en el siguiente. Cada cuota se paga en el mes en que vence su resumen. El cierre se puede corregir mes a mes.
- Pesos y dólares por cuenta (ARQ en dólares); se muestran por separado, sin convertir.
- Calendario: suscripción .ics de solo lectura (iPhone y Google). Para cambiar algo se entra a main.

## Acceso

- Mail + contraseña con Supabase Auth. El registro desde la app está apagado: los usuarios se crean desde el panel de Supabase.
- Se descartó el código por mail porque Supabase exige un servidor de correo propio (SMTP) para editar las plantillas, y el link mágico en el iPhone abre Safari y no la app instalada.
- Pendiente: passkeys (Face ID) cuando dejen de estar en beta en Supabase; SMTP con dominio propio antes de vender (Fase 4).

## Orden de construcción (Fase 1)

1. Tarjetas y cuentas → 2. Nuevo gasto (con cuotas) → 3. Inicio. Con esto ya se empieza a usar en el iPhone.
4. Calendario → 5. Ingresos → 6. Simulador de cuotas → 7. Objetivos → atajo del iPhone para cargar rápido → tips cortos con los números del usuario.
El cálculo de cuotas y resúmenes lleva pruebas automáticas antes de cualquier pantalla.
