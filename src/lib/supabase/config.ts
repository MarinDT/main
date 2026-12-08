// Datos públicos de conexión (ver .env.local y las variables de Vercel).
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export function supabaseConfigurado() {
  return supabaseUrl !== "" && supabaseKey !== "";
}
