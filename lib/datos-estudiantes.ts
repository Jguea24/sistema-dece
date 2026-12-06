// Consultas de estudiantes (solo servidor). Usan la sesión del usuario: RLS decide qué puede ver.
import "server-only";
import { crearClienteServidor } from "./supabase/server";
import {
  CONTACTO_VACIO,
  CURSOS,
  FICHA_VACIA,
  JORNADAS,
  normalizarBusqueda,
  type Contacto,
  type DatosRelevantes,
  type Estudiante,
  type FichaEstudiante,
} from "./estudiantes";
import { esUuid } from "./validacion";

export const POR_PAGINA = 25;

const COLUMNAS = "id, tipo_documento, numero_documento, nombres, apellidos, fecha_nacimiento, curso, paralelo, jornada, activo, created_at, updated_at";

export interface FiltrosEstudiantes {
  q: string;
  curso: string;
  paralelo: string;
  jornada: string;
  estado: "activos" | "inactivos" | "todos";
  pagina: number;
}

/** Convierte los parámetros de la URL en filtros válidos (ignora valores desconocidos). */
export function leerFiltros(params: Record<string, string | string[] | undefined>): FiltrosEstudiantes {
  const uno = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
  const estado = uno(params.estado);
  const pagina = Number.parseInt(uno(params.pagina), 10);
  return {
    q: uno(params.q).slice(0, 80),
    curso: uno(params.curso) in CURSOS ? uno(params.curso) : "",
    paralelo: /^[A-Z]$/.test(uno(params.paralelo)) ? uno(params.paralelo) : "",
    jornada: uno(params.jornada) in JORNADAS ? uno(params.jornada) : "",
    estado: estado === "inactivos" || estado === "todos" ? estado : "activos",
    pagina: Number.isFinite(pagina) && pagina > 0 ? pagina : 1,
  };
}

export async function listarEstudiantes(f: FiltrosEstudiantes) {
  const supabase = await crearClienteServidor();
  const desde = (f.pagina - 1) * POR_PAGINA;

  let consulta = supabase
    .from("estudiantes")
    .select(COLUMNAS, { count: "exact" })
    .order("apellidos")
    .order("nombres")
    .range(desde, desde + POR_PAGINA - 1);

  const termino = normalizarBusqueda(f.q).replace(/[%_\\]/g, "");
  if (termino) consulta = consulta.ilike("busqueda", `%${termino}%`);
  if (f.curso) consulta = consulta.eq("curso", f.curso);
  if (f.paralelo) consulta = consulta.eq("paralelo", f.paralelo);
  if (f.jornada) consulta = consulta.eq("jornada", f.jornada);
  if (f.estado !== "todos") consulta = consulta.eq("activo", f.estado === "activos");

  const { data, count, error } = await consulta.returns<Estudiante[]>();
  if (error) throw new Error("No se pudo cargar la lista de estudiantes.");
  return { estudiantes: data ?? [], total: count ?? 0 };
}

export async function obtenerEstudiante(id: string): Promise<Estudiante | null> {
  if (!esUuid(id)) return null;
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("estudiantes").select(COLUMNAS).eq("id", id).maybeSingle<Estudiante>();
  return data;
}

export interface DetalleSensible {
  representante: Contacto | null;
  contactos: Contacto[];
  relevantes: DatosRelevantes | null;
}

/** Contactos y datos relevantes. Si RLS no lo permite (no es coordinadora), llegan vacíos. */
export async function obtenerDetalleSensible(id: string): Promise<DetalleSensible> {
  const supabase = await crearClienteServidor();
  const [contactos, relevantes] = await Promise.all([
    supabase
      .from("estudiantes_contactos")
      .select("nombres_completos, parentesco, numero_documento, telefono, telefono_alterno, correo, direccion, es_representante_legal")
      .eq("estudiante_id", id)
      .order("es_representante_legal", { ascending: false })
      .order("created_at"),
    supabase
      .from("estudiantes_datos_relevantes")
      .select("tiene_discapacidad, tipo_discapacidad, porcentaje_discapacidad, enfermedades, medicacion, vive_con, vive_con_detalle, observaciones")
      .eq("estudiante_id", id)
      .maybeSingle(),
  ]);

  // La base devuelve null en campos vacíos; el formulario trabaja con textos
  const aTexto = <T extends object>(fila: T) =>
    Object.fromEntries(Object.entries(fila).map(([k, v]) => [k, v === null ? "" : typeof v === "number" ? String(v) : v])) as T;

  const lista = (contactos.data ?? []).map((c) => aTexto({ ...CONTACTO_VACIO, ...c }) as Contacto);
  return {
    representante: lista.find((c) => c.es_representante_legal) ?? null,
    contactos: lista.filter((c) => !c.es_representante_legal),
    relevantes: relevantes.data ? (aTexto({ ...FICHA_VACIA.relevantes, ...relevantes.data }) as DatosRelevantes) : null,
  };
}

/** Ficha completa en el formato del formulario de edición. */
export async function obtenerFichaParaEditar(id: string): Promise<FichaEstudiante | null> {
  const estudiante = await obtenerEstudiante(id);
  if (!estudiante) return null;
  const detalle = await obtenerDetalleSensible(id);
  return {
    estudiante: {
      tipo_documento: estudiante.tipo_documento,
      numero_documento: estudiante.numero_documento,
      nombres: estudiante.nombres,
      apellidos: estudiante.apellidos,
      fecha_nacimiento: estudiante.fecha_nacimiento ?? "",
      curso: estudiante.curso,
      paralelo: estudiante.paralelo,
      jornada: estudiante.jornada,
    },
    representante: detalle.representante ?? { ...CONTACTO_VACIO, es_representante_legal: true },
    contactos: detalle.contactos,
    relevantes: detalle.relevantes ?? FICHA_VACIA.relevantes,
  };
}
