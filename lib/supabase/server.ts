// Cliente de Supabase para el servidor (Server Components, Server Actions, Route Handlers).
// Actúa con la sesión del usuario actual (cookies), por lo que RLS se aplica normalmente.
import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { io } from "next/cache";

export async function crearClienteServidor() {
  const almacenCookies = await cookies();
  // Supabase lee la hora actual (vencimiento del token): con Cache Components
  // hay que avisar a Next.js que sigue una operación de E/S en tiempo de petición.
  await io();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return almacenCookies.getAll();
        },
        setAll(cookiesParaGuardar) {
          try {
            cookiesParaGuardar.forEach(({ name, value, options }) =>
              almacenCookies.set(name, value, options),
            );
          } catch {
            // En Server Components no se pueden escribir cookies;
            // el proxy se encarga de refrescar la sesión.
          }
        },
      },
    },
  );
}
