// Cliente de Supabase para el navegador (Client Components).
// Usa solo la clave publicable; los permisos reales los aplica RLS en la base de datos.
import { createBrowserClient } from "@supabase/ssr";

export function crearClienteNavegador() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
