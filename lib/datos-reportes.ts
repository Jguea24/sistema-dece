// Consulta del reporte estadístico (solo servidor). La función de la base
// aplica RLS: la coordinadora obtiene todo el DECE; el profesional, lo suyo.
import "server-only";
import { crearClienteServidor } from "./supabase/server";
import type { Reporte } from "./reportes";

export async function obtenerReporte(desde: string, hasta: string): Promise<Reporte> {
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.rpc("reporte_estadistico", { p_desde: desde, p_hasta: hasta });
  if (error || !data) {
    console.error("Error al generar reporte:", error?.code, error?.message);
    throw new Error("No se pudo generar el reporte.");
  }
  return data as Reporte;
}
