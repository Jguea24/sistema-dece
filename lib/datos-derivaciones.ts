// Consultas de derivaciones (solo servidor). RLS decide qué ve cada uno.
import "server-only";
import { crearClienteServidor } from "./supabase/server";
import { ESTADOS_DERIVACION, INSTITUCIONES, type Derivacion } from "./derivaciones";
import { esUuid } from "./validacion";

export const POR_PAGINA_DERIVACIONES = 20;

const COLUMNAS = `
  id, estudiante_id, caso_id, institucion, institucion_detalle, protocolo, fecha_derivacion,
  medio, numero_oficio, motivo, estado, fecha_respuesta, respuesta, registrado_por, created_at, updated_at,
  estudiante:estudiantes ( id, nombres, apellidos, curso, paralelo ),
  caso:casos ( id, codigo, profesional_id ),
  autor:perfiles!registrado_por ( nombres, apellidos )
`;

export interface FiltrosDerivaciones {
  estado: string;
  institucion: string;
  desde: string;
  hasta: string;
  pagina: number;
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export function leerFiltrosDerivaciones(params: Record<string, string | string[] | undefined>): FiltrosDerivaciones {
  const uno = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
  const pagina = Number.parseInt(uno(params.pagina), 10);
  return {
    estado: uno(params.estado) in ESTADOS_DERIVACION ? uno(params.estado) : "",
    institucion: uno(params.institucion) in INSTITUCIONES ? uno(params.institucion) : "",
    desde: FECHA.test(uno(params.desde)) ? uno(params.desde) : "",
    hasta: FECHA.test(uno(params.hasta)) ? uno(params.hasta) : "",
    pagina: Number.isFinite(pagina) && pagina > 0 ? pagina : 1,
  };
}

export async function listarDerivaciones(f: FiltrosDerivaciones) {
  const supabase = await crearClienteServidor();
  const desde = (f.pagina - 1) * POR_PAGINA_DERIVACIONES;

  let consulta = supabase
    .from("derivaciones")
    .select(COLUMNAS, { count: "exact" })
    .order("estado") // pendientes primero
    .order("fecha_derivacion", { ascending: false })
    .order("created_at", { ascending: false })
    .range(desde, desde + POR_PAGINA_DERIVACIONES - 1);

  if (f.estado) consulta = consulta.eq("estado", f.estado);
  if (f.institucion) consulta = consulta.eq("institucion", f.institucion);
  if (f.desde) consulta = consulta.gte("fecha_derivacion", f.desde);
  if (f.hasta) consulta = consulta.lte("fecha_derivacion", f.hasta);

  const { data, count, error } = await consulta.returns<Derivacion[]>();
  if (error) throw new Error("No se pudo cargar la lista de derivaciones.");
  return { derivaciones: data ?? [], total: count ?? 0 };
}

export async function obtenerDerivacion(id: string): Promise<Derivacion | null> {
  if (!esUuid(id)) return null;
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("derivaciones").select(COLUMNAS).eq("id", id).maybeSingle<Derivacion>();
  return data;
}

/** Derivaciones visibles de un estudiante o de un caso, de la más reciente a la más antigua. */
export async function derivacionesDe(filtro: { estudianteId?: string; casoId?: string }): Promise<Derivacion[]> {
  const columna = filtro.casoId ? "caso_id" : "estudiante_id";
  const valor = filtro.casoId ?? filtro.estudianteId ?? "";
  if (!esUuid(valor)) return [];
  const supabase = await crearClienteServidor();
  const { data } = await supabase
    .from("derivaciones")
    .select(COLUMNAS)
    .eq(columna, valor)
    .order("fecha_derivacion", { ascending: false })
    .order("created_at", { ascending: false })
    .returns<Derivacion[]>();
  return data ?? [];
}

/** Casos activos visibles de un estudiante (para vincular la derivación). */
export async function casosActivosEstudiante(estudianteId: string) {
  if (!esUuid(estudianteId)) return [];
  const supabase = await crearClienteServidor();
  const { data } = await supabase
    .from("casos")
    .select("id, codigo, categoria")
    .eq("estudiante_id", estudianteId)
    .neq("estado", "cerrado")
    .order("fecha_apertura", { ascending: false });
  return (data ?? []) as { id: string; codigo: string; categoria: string }[];
}
