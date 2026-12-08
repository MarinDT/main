import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseConfigurado, supabaseKey, supabaseUrl } from "@/lib/supabase/config";

// Corre antes de cada página: renueva la sesión y deja entrar solo a quien
// inició sesión. Sin sesión, todo lleva a /entrar.
export async function proxy(request: NextRequest) {
  const enEntrar = request.nextUrl.pathname.startsWith("/entrar");

  // Solo al programar (npm run dev): modo demo con datos de ejemplo para revisar
  // pantallas sin tocar datos reales. En producción esta línea no existe.
  if (process.env.NODE_ENV === "development" && request.cookies.get("main_demo")?.value === "1") {
    return NextResponse.next();
  }

  // Sin datos de conexión no hay forma de verificar a nadie: la app queda cerrada.
  if (!supabaseConfigurado()) {
    return enEntrar ? NextResponse.next() : NextResponse.redirect(new URL("/entrar", request.url));
  }

  let respuesta = NextResponse.next({ request });
  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(lista, encabezados) {
        lista.forEach(({ name, value }) => request.cookies.set(name, value));
        respuesta = NextResponse.next({ request });
        lista.forEach(({ name, value, options }) => respuesta.cookies.set(name, value, options));
        Object.entries(encabezados ?? {}).forEach(([k, v]) => respuesta.headers.set(k, v));
      },
    },
  });

  // getClaims verifica la firma del token; no alcanza con leer la cookie.
  const { data } = await supabase.auth.getClaims();
  const conSesion = Boolean(data?.claims);

  if (conSesion === enEntrar) {
    const destino = NextResponse.redirect(new URL(conSesion ? "/" : "/entrar", request.url));
    respuesta.cookies.getAll().forEach((c) => destino.cookies.set(c));
    return destino;
  }
  return respuesta;
}

export const config = {
  matcher: [
    // Todo menos archivos estáticos, íconos y el manifest (el iPhone los pide sin sesión),
    // y el calendario /cal/..., que se protege con su propio link privado.
    "/((?!_next/static|_next/image|icon|apple-icon|manifest.webmanifest|favicon.ico|cal/|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)",
  ],
};
