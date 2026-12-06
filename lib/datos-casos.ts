// Consultas de casos (solo servidor). RLS decide qué ve cada uno:
// la coordinadora todos; el profesional solo los casos asignados a él.
import "server-only";
import { crearClienteServidor } from "./supabase/server";
import { CATEGORIAS, ESTADOS_CASO, PRIORIDADES, type AccionCaso, type Caso, type PersonaBreve } from "./casos";
import { esUuid } from "./validacion";

export const POR_PAGINA_CASOS = 20;

const COLUMNAS = `
  id, codigo, categoria, prioridad, descripcion, estado, fecha_apertura, fecha_cierre,
  motivo_cierre, profesional_id, created_at, updated_at,
  estudiante:estudiantes ( id, nombres, apellidos, curso, paralelo ),
  profesional:perfiles!profesional_id ( id, nombres, apellidos )
`;

export interface FiltrosCasos {
  estado: string; // "activos" (por defecto), "todos" o un estado
  categoria: string;
  prioridad: string;
  responsable: string;
  pagina: number;
}

export function leerFiltrosCasos(params: Record<string, string | string[] | undefined>): FiltrosCasos {
  const uno = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
  const estado = uno(params.estado);
  const pagina = Number.parseInt(uno(params.pagina), 10);
  return {
    estado: estado === "todos" || estado in ESTADOS_CASO ? estado : "activos",
    categoria: uno(params.categoria) in CATEGORIAS ? uno(params.categoria) : "",
    prioridad: uno(params.prioridad) in PRIORIDADES ? uno(params.prioridad) : "",
    responsable: esUuid(uno(params.responsable)) ? uno(params.responsable) : "",
    pagina: Number.isFinite(pagina) && pagina > 0 ? pagina : 1,
  };
}

export async function listarCasos(f: FiltrosCasos) {
  const supabase = await crearClienteServidor();
  const desde = (f.pagina - 1) * POR_PAGINA_CASOS;

  // Orden: estado (abierto → cerrado), prioridad (alta → baja), más recientes primero
  let consulta = supabase
    .from("casos")
    .select(COLUMNAS, { count: "exact" })
    .order("estado")
    .order("prioridad")
    .order("fecha_apertura", { ascending: false })
    .range(desde, desde + POR_PAGINA_CASOS - 1);

  if (f.estado === "activos") consulta = consulta.neq("estado", "cerrado");
  else if (f.estado !== "todos") consulta = consulta.eq("estado", f.estado);
  if (f.categoria) consulta = consulta.eq("categoria", f.categoria);
  if (f.prioridad) consulta = consulta.eq("prioridad", f.prioridad);
  if (f.responsable) consulta = consulta.eq("profesional_id", f.responsable);

  const { data, count, error } = await consulta.returns<Caso[]>();
  if (error) throw new Error("No se pudo cargar la lista de casos.");
  return { casos: data ?? [], total: count ?? 0 };
}

export async function obtenerCaso(id: string): Promise<Caso | null> {
  if (!esUuid(id)) return null;
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("casos").select(COLUMNAS).eq("id", id).maybeSingle<Caso>();
  return data;
}

/** Acciones de la línea de tiempo, de la más reciente a la más antigua. */
export async function accionesCaso(casoId: string): Promise<AccionCaso[]> {
  if (!esUuid(casoId)) return [];
  const supabase = await crearClienteServidor();
  const { data } = await supabase
    .from("casos_acciones")
    .select("id, fecha, tipo, descripcion, derivado_a, created_at, autor:perfiles!registrado_por ( nombres, apellidos )")
    .eq("caso_id", casoId)
    .order("fecha", { ascending: false })
    .order("created_at", { ascending: false })
    .returns<AccionCaso[]>();
  return data ?? [];
}

/** Casos visibles de un estudiante (para su ficha). */
export async function casosEstudiante(estudianteId: string): Promise<Caso[]> {
  if (!esUuid(estudianteId)) return [];
  const supabase = await crearClienteServidor();
  const { data } = await supabase
    .from("casos")
    .select(COLUMNAS)
    .eq("estudiante_id", estudianteId)
    .order("estado")
    .order("fecha_apertura", { ascending: false })
    .returns<Caso[]>();
  return data ?? [];
}

/** Coordinadora y profesionales activos: posibles responsables de un caso. */
export async function listarResponsables(): Promise<PersonaBreve[]> {
  const supabase = await crearClienteServidor();
  const { data } = await supabase
    .from("perfiles")
    .select("id, nombres, apellidos")
    .in("rol", ["coordinadora", "profesional"])
    .eq("activo", true)
    .order("apellidos");
  return (data ?? []) as PersonaBreve[];
}
