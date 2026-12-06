// Cliente administrativo con la CLAVE SECRETA. Omite RLS: úselo solo en el servidor
// y siempre después de comprobar que quien ejecuta la acción es coordinadora.
// "server-only" hace fallar la compilación si este archivo se importa desde el navegador.
import "server-only";
import { createClient } from "@supabase/supabase-js";

export function crearClienteAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const claveSecreta = process.env.SUPABASE_SECRET_KEY;

  if (!url || !claveSecreta) {
    throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY.");
  }

  return createClient(url, claveSecreta, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
