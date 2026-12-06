"use server";

import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import type { EstadoFormulario } from "@/lib/tipos";

// Traduce los códigos de error de Supabase Auth a mensajes claros en español
function mensajeDeError(codigo?: string): string {
  switch (codigo) {
    case "invalid_credentials":
      return "Correo o contraseña incorrectos.";
    case "user_banned":
      return "Su cuenta está desactivada. Comuníquese con la coordinación del DECE.";
    case "email_not_confirmed":
      return "Su correo aún no ha sido confirmado. Comuníquese con la coordinación del DECE.";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "Demasiados intentos. Espere unos minutos e inténtelo de nuevo.";
    default:
      return "No se pudo iniciar sesión. Inténtelo de nuevo en unos momentos.";
  }
}

export async function iniciarSesion(
  _estadoPrevio: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const correo = String(formData.get("correo") ?? "").trim().toLowerCase();
  const contrasena = String(formData.get("contrasena") ?? "");

  // Validación en servidor
  const errores: Record<string, string> = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) errores.correo = "Ingrese un correo electrónico válido.";
  if (!contrasena) errores.contrasena = "Ingrese su contraseña.";
  const valores = { correo };
  if (Object.keys(errores).length > 0) return { ok: false, errores, valores };

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.auth.signInWithPassword({ email: correo, password: contrasena });

  if (error || !data.user) {
    return { ok: false, mensaje: mensajeDeError(error?.code), valores };
  }

  // Comprobar que tenga perfil y esté activo; si no, cerrar la sesión de inmediato
  const { data: perfil } = await supabase
    .from("perfiles")
    .select("activo")
    .eq("id", data.user.id)
    .maybeSingle<{ activo: boolean }>();

  if (!perfil || !perfil.activo) {
    await supabase.auth.signOut();
    return {
      ok: false,
      valores,
      mensaje: !perfil
        ? "Su cuenta no tiene un perfil asignado. Comuníquese con la coordinación del DECE."
        : "Su cuenta está desactivada. Comuníquese con la coordinación del DECE.",
    };
  }

  redirect("/panel");
}

export async function cerrarSesion() {
  const supabase = await crearClienteServidor();
  await supabase.auth.signOut();
  redirect("/login");
}
