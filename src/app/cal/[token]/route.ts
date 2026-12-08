import { createClient } from "@supabase/supabase-js";
import { armarIcs, type DatosCalendario } from "@/lib/ics";
import { deFila } from "@/lib/filas";
import { supabaseConfigurado, supabaseKey, supabaseUrl } from "@/lib/supabase/config";

// Feed .ics de solo lectura. El token largo y al azar es la única llave:
// la función calendario() de Supabase devuelve null si no coincide.
// No usa sesión ni claves secretas.

function hoyEnArgentina(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export async function GET(request: Request, ctx: RouteContext<"/cal/[token]">) {
  const { token: crudo } = await ctx.params;
  const token = crudo.replace(/\.ics$/, "");
  if (!/^[a-f0-9]{32,128}$/.test(token) || !supabaseConfigurado()) {
    return new Response("No encontrado", { status: 404 });
  }

  const sb = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await sb.rpc("calendario", { p_token: token });
  if (error) return new Response("No disponible", { status: 503 });
  if (!data) return new Response("No encontrado", { status: 404 });

  const d: DatosCalendario = {
    prefs: deFila.preferencias(data.prefs),
    cuentas: (data.cuentas ?? []).map(deFila.cuenta),
    gastos: (data.gastos ?? []).map(deFila.gasto),
    suscripciones: (data.suscripciones ?? []).map(deFila.suscripcion),
    objetivos: (data.objetivos ?? []).map(deFila.objetivo),
  };
  const origen = new URL(request.url).origin;
  const ics = armarIcs(d, hoyEnArgentina(), origen, data.descripciones ?? {});

  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="main.ics"',
      "Cache-Control": "private, max-age=900",
      "X-Robots-Tag": "noindex",
    },
  });
}
