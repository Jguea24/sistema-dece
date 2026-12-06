// Capa de acceso a datos (DAL) de autenticación.
// Toda página o Server Action privada debe pasar por aquí: el proxy solo hace una comprobación optimista.
import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "./supabase/server";
import type { Perfil, Rol } from "./tipos";

export interface UsuarioActual extends Perfil {
  correo: string;
}

type ResultadoSesion =
  | { estado: "sin-sesion" }
  | { estado: "sin-perfil" }
  | { estado: "desactivada" }
  | { estado: "ok"; usuario: UsuarioActual };

/**
 * Lee la sesión y el perfil del usuario actual. Se memoriza por petición con React.cache.
 * Usa getUser(), que valida el token contra el servidor de Supabase Auth.
 */
export const leerSesion = cache(async (): Promise<ResultadoSesion> => {
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return { estado: "sin-sesion" };

  const { data: perfil } = await supabase
    .from("perfiles")
    .select("id, nombres, apellidos, cedula, rol, activo, created_at, updated_at")
    .eq("id", data.user.id)
    .maybeSingle<Perfil>();

  if (!perfil) return { estado: "sin-perfil" };
  if (!perfil.activo) return { estado: "desactivada" };

  return { estado: "ok", usuario: { ...perfil, correo: data.user.email ?? "" } };
});

/** Para páginas: devuelve el usuario o redirige (login / cierre de sesión forzado). */
export async function obtenerUsuarioActual(): Promise<UsuarioActual> {
  const sesion = await leerSesion();
  switch (sesion.estado) {
    case "sin-sesion":
      redirect("/login");
    case "sin-perfil":
      redirect("/auth/salir?motivo=sin-perfil");
    case "desactivada":
      redirect("/auth/salir?motivo=desactivada");
    case "ok":
      return sesion.usuario;
  }
}

/** Para páginas: exige uno de los roles indicados; si no, redirige a /panel. */
export async function exigirRol(...roles: Rol[]): Promise<UsuarioActual> {
  const usuario = await obtenerUsuarioActual();
  if (!roles.includes(usuario.rol)) redirect("/panel");
  return usuario;
}

/** Para Server Actions: devuelve la coordinadora activa o null (sin redirigir). */
export async function verificarCoordinadora(): Promise<UsuarioActual | null> {
  const sesion = await leerSesion();
  if (sesion.estado !== "ok" || sesion.usuario.rol !== "coordinadora") return null;
  return sesion.usuario;
}
