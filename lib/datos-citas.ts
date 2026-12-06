// Consultas de la agenda (solo servidor). RLS decide qué ve cada uno:
// la coordinadora todas; el profesional su agenda y las citas que agendó.
import "server-only";
import { crearClienteServidor } from "./supabase/server";
import type { Cita } from "./citas";
import { esUuid } from "./validacion";

const COLUMNAS = `
  id, fecha, hora_inicio, hora_fin, tipo, estudiante_id, caso_id, profesional_id, asunto,
  participantes, lugar, notas, estado, observacion_estado, creado_por, created_at, updated_at,
  estudiante:estudiantes ( id, nombres, apellidos, curso, paralelo ),
  caso:casos ( id, codigo ),
  profesional:perfiles!profesional_id ( id, nombres, apellidos )
`;

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Citas entre dos fechas (inclusive), opcionalmente de un solo profesional. */
export async function citasEnRango(desde: string, hasta: string, profesionalId?: string): Promise<Cita[]> {
  if (!FECHA.test(desde) || !FECHA.test(hasta)) return [];
  const supabase = await crearClienteServidor();
  let consulta = supabase
    .from("citas")
    .select(COLUMNAS)
    .gte("fecha", desde)
    .lte("fecha", hasta)
    .order("fecha")
    .order("hora_inicio")
    .limit(1000);
  if (profesionalId && esUuid(profesionalId)) consulta = consulta.eq("profesional_id", profesionalId);
  const { data, error } = await consulta.returns<Cita[]>();
  if (error) throw new Error("No se pudo cargar la agenda.");
  return data ?? [];
}

export async function obtenerCita(id: string): Promise<Cita | null> {
  if (!esUuid(id)) return null;
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("citas").select(COLUMNAS).eq("id", id).maybeSingle<Cita>();
  return data;
}

/** Citas visibles de un estudiante o de un caso (las más recientes primero). */
export async function citasDe(filtro: { estudianteId?: string; casoId?: string }, limite = 50): Promise<Cita[]> {
  const columna = filtro.casoId ? "caso_id" : "estudiante_id";
  const valor = filtro.casoId ?? filtro.estudianteId ?? "";
  if (!esUuid(valor)) return [];
  const supabase = await crearClienteServidor();
  const { data } = await supabase
    .from("citas")
    .select(COLUMNAS)
    .eq(columna, valor)
    .order("fecha", { ascending: false })
    .order("hora_inicio", { ascending: false })
    .limit(limite)
    .returns<Cita[]>();
  return data ?? [];
}
