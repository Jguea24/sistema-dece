// Cierre de sesión forzado (cuenta desactivada o sin perfil).
// Los Server Components no pueden borrar cookies, por eso lib/auth.ts redirige aquí.
import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { crearClienteServidor } from "@/lib/supabase/server";

const MOTIVOS = new Set(["desactivada", "sin-perfil"]);

export async function GET(request: NextRequest) {
  const supabase = await crearClienteServidor();
  await supabase.auth.signOut({ scope: "local" });

  // Por seguridad, borrar cualquier cookie de sesión de Supabase que haya quedado
  const almacen = await cookies();
  for (const cookie of almacen.getAll()) {
    if (cookie.name.startsWith("sb-")) almacen.delete(cookie.name);
  }

  const motivo = request.nextUrl.searchParams.get("motivo");
  const destino = new URL("/login", request.url);
  if (motivo && MOTIVOS.has(motivo)) destino.searchParams.set("aviso", motivo);

  return NextResponse.redirect(destino, { status: 303 });
}
