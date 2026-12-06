// Consultas de atenciones (solo servidor). RLS decide qué ve cada uno:
// la coordinadora todas; el profesional las que registró y las de
// estudiantes con un caso activo asignado a él.
import "server-only";
import { crearClienteServidor } from "./supabase/server";
import { MOTIVOS, TIPOS_ATENCION, type Atencion, type EstudianteBreve } from "./atenciones";
import { esUuid } from "./validacion";

export const POR_PAGINA_ATENCIONES = 20;

const COLUMNAS = `
  id, fecha, tipo, motivo, motivo_detalle, asistentes, observaciones, acuerdos,
  registrado_por, created_at, updated_at, caso_id,
  caso:casos ( id, codigo ),
  responsable:perfiles!registrado_por ( nombres, apellidos ),
  participantes:atenciones_estudiantes ( estudiante:estudiantes ( id, nombres, apellidos, curso, paralelo ) )
`;

type FilaAtencion = Omit<Atencion, "estudiantes"> & {
  participantes: { estudiante: EstudianteBreve | null }[];
};

function aAtencion(fila: FilaAtencion): Atencion {
  const { participantes, ...resto } = fila;
  const estudiantes = participantes
    .map((p) => p.estudiante)
    .filter((e): e is EstudianteBreve => e !== null)
    .sort((a, b) => a.apellidos.localeCompare(b.apellidos, "es"));
  return { ...resto, estudiantes };
}

export interface FiltrosAtenciones {
  tipo: string;
  motivo: string;
  desde: string;
  hasta: string;
  pagina: number;
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export function leerFiltrosAtenciones(params: Record<string, string | string[] | undefined>): FiltrosAtenciones {
  const uno = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
  const pagina = Number.parseInt(uno(params.pagina), 10);
  return {
    tipo: uno(params.tipo) in TIPOS_ATENCION ? uno(params.tipo) : "",
    motivo: uno(params.motivo) in MOTIVOS ? uno(params.motivo) : "",
    desde: FECHA.test(uno(params.desde)) ? uno(params.desde) : "",
    hasta: FECHA.test(uno(params.hasta)) ? uno(params.hasta) : "",
    pagina: Number.isFinite(pagina) && pagina > 0 ? pagina : 1,
  };
}

export async function listarAtenciones(f: FiltrosAtenciones) {
  const supabase = await crearClienteServidor();
  const desde = (f.pagina - 1) * POR_PAGINA_ATENCIONES;

  let consulta = supabase
    .from("atenciones")
    .select(COLUMNAS, { count: "exact" })
    .order("fecha", { ascending: false })
    .order("created_at", { ascending: false })
    .range(desde, desde + POR_PAGINA_ATENCIONES - 1);

  if (f.tipo) consulta = consulta.eq("tipo", f.tipo);
  if (f.motivo) consulta = consulta.eq("motivo", f.motivo);
  if (f.desde) consulta = consulta.gte("fecha", f.desde);
  if (f.hasta) consulta = consulta.lte("fecha", f.hasta);

  const { data, count, error } = await consulta.returns<FilaAtencion[]>();
  if (error) throw new Error("No se pudo cargar la lista de atenciones.");
  return { atenciones: (data ?? []).map(aAtencion), total: count ?? 0 };
}

export async function obtenerAtencion(id: string): Promise<Atencion | null> {
  if (!esUuid(id)) return null;
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("atenciones").select(COLUMNAS).eq("id", id).maybeSingle<FilaAtencion>();
  return data ? aAtencion(data) : null;
}

/** Historial de un estudiante: todas las atenciones visibles en las que participó. */
export async function historialEstudiante(estudianteId: string): Promise<Atencion[]> {
  if (!esUuid(estudianteId)) return [];
  const supabase = await crearClienteServidor();

  // 1) ids de las atenciones del estudiante (RLS filtra las que puede ver)
  const { data: vinculos } = await supabase.from("atenciones_estudiantes").select("atencion_id").eq("estudiante_id", estudianteId);
  const ids = (vinculos ?? []).map((v) => v.atencion_id as string);
  if (ids.length === 0) return [];

  // 2) las atenciones completas, de la más reciente a la más antigua
  const { data } = await supabase
    .from("atenciones")
    .select(COLUMNAS)
    .in("id", ids)
    .order("fecha", { ascending: false })
    .order("created_at", { ascending: false })
    .returns<FilaAtencion[]>();
  return (data ?? []).map(aAtencion);
}

/** Atenciones vinculadas a un caso (para su línea de tiempo). */
export async function atencionesDeCaso(casoId: string): Promise<Atencion[]> {
  if (!esUuid(casoId)) return [];
  const supabase = await crearClienteServidor();
  const { data } = await supabase
    .from("atenciones")
    .select(COLUMNAS)
    .eq("caso_id", casoId)
    .order("fecha", { ascending: false })
    .returns<FilaAtencion[]>();
  return (data ?? []).map(aAtencion);
}

/** Datos breves de estudiantes por id (para precargar el formulario). */
export async function estudiantesPorId(ids: string[]): Promise<EstudianteBreve[]> {
  const validos = ids.filter(esUuid);
  if (validos.length === 0) return [];
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("estudiantes").select("id, nombres, apellidos, curso, paralelo").in("id", validos);
  return (data ?? []) as EstudianteBreve[];
}
