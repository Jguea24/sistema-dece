"use server";

// Acciones del marco del panel (barra superior).
import { leerSesion } from "@/lib/auth";
import { calcularNotificaciones, type Notificacion } from "@/lib/notificaciones";

/** Notificaciones actuales del usuario (se consultan al abrir la campana y periódicamente). */
export async function cargarNotificaciones(): Promise<Notificacion[]> {
  const sesion = await leerSesion();
  if (sesion.estado !== "ok") return [];
  try {
    return await calcularNotificaciones(sesion.usuario);
  } catch (e) {
    console.error("Error al cargar notificaciones:", e);
    return [];
  }
}
