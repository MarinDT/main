import { createBrowserClient } from "@supabase/ssr";
import { supabaseKey, supabaseUrl } from "./config";

// Cliente para componentes que corren en el navegador. La sesión vive en cookies,
// así el proxy y el servidor la pueden leer.
export function supabaseNavegador() {
  return createBrowserClient(supabaseUrl, supabaseKey);
}
