// Catálogos, tipos y validación de casos y seguimiento (cliente y servidor).
import { hoyEcuador, type EstudianteBreve } from "./atenciones";

// Deben coincidir con el CHECK de la tabla "casos"
export const CATEGORIAS = {
  violencia: "Violencia",
  consumo: "Consumo de sustancias",
  embarazo: "Embarazo",
  rendimiento: "Bajo rendimiento",
  conducta: "Conducta",
  emocional: "Salud emocional",
  otro: "Otro",
} as const;
export type Categoria = keyof typeof CATEGORIAS;

export const ESTADOS_CASO = {
  abierto: "Abierto",
  en_seguimiento: "En seguimiento",
  cerrado: "Cerrado",
} as const;
export type EstadoCaso = keyof typeof ESTADOS_CASO;

export const PRIORIDADES = {
  alta: "Alta",
  media: "Media",
  baja: "Baja",
} as const;
export type Prioridad = keyof typeof PRIORIDADES;

// Acciones que registra el equipo. Las derivaciones tienen su propio módulo.
export const TIPOS_ACCION = {
  seguimiento: "Seguimiento",
  llamada: "Llamada telefónica",
  visita: "Visita domiciliaria",
  reunion: "Reunión",
  nota: "Nota",
} as const;
export type TipoAccionManual = keyof typeof TIPOS_ACCION;

// Las crea la base de datos ("derivacion" solo para registros antiguos)
export const TIPOS_ACCION_AUTOMATICA = {
  apertura: "Apertura del caso",
  cambio_estado: "Cambio de estado",
  reasignacion: "Reasignación",
  derivacion: "Derivación externa",
} as const;
export type TipoAccion = TipoAccionManual | keyof typeof TIPOS_ACCION_AUTOMATICA;

export const etiquetaAccion = (t: TipoAccion) =>
  (TIPOS_ACCION as Record<string, string>)[t] ?? (TIPOS_ACCION_AUTOMATICA as Record<string, string>)[t] ?? t;

export interface PersonaBreve {
  id: string;
  nombres: string;
  apellidos: string;
}

export interface Caso {
  id: string;
  codigo: string;
  categoria: Categoria;
  prioridad: Prioridad;
  descripcion: string;
  estado: EstadoCaso;
  fecha_apertura: string;
  fecha_cierre: string | null;
  motivo_cierre: string | null;
  profesional_id: string;
  created_at: string;
  updated_at: string;
  estudiante: EstudianteBreve | null;
  profesional: PersonaBreve | null;
}

export interface AccionCaso {
  id: string;
  fecha: string;
  tipo: TipoAccion;
  descripcion: string;
  derivado_a: string | null;
  created_at: string;
  autor: { nombres: string; apellidos: string } | null;
}

export type Errores = Record<string, string>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function validarFecha(fecha: string): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || Number.isNaN(new Date(`${fecha}T00:00:00`).getTime())) return "Ingrese una fecha válida.";
  if (fecha < "2020-01-01" || fecha > hoyEcuador()) return "La fecha no puede ser futura ni anterior a 2020.";
}

/* ---------- Apertura / edición del caso ---------- */
export interface DatosCaso {
  estudiante_id: string;
  categoria: string;
  prioridad: string;
  descripcion: string;
  profesional_id: string;
  fecha_apertura: string;
}

export function validarCaso(entrada: Partial<DatosCaso> | null | undefined) {
  const errores: Errores = {};
  const datos: DatosCaso = {
    estudiante_id: texto(entrada?.estudiante_id, 36),
    categoria: texto(entrada?.categoria, 20),
    prioridad: texto(entrada?.prioridad, 10),
    descripcion: texto(entrada?.descripcion, 5000),
    profesional_id: texto(entrada?.profesional_id, 36),
    fecha_apertura: texto(entrada?.fecha_apertura, 10),
  };
  if (!UUID.test(datos.estudiante_id)) errores.estudiante_id = "Seleccione al estudiante.";
  if (!(datos.categoria in CATEGORIAS)) errores.categoria = "Seleccione la categoría.";
  if (!(datos.prioridad in PRIORIDADES)) errores.prioridad = "Seleccione la prioridad.";
  if (!datos.descripcion) errores.descripcion = "Describa la situación.";
  if (!UUID.test(datos.profesional_id)) errores.profesional_id = "Seleccione al profesional responsable.";
  const errorFecha = validarFecha(datos.fecha_apertura);
  if (errorFecha) errores.fecha_apertura = errorFecha;
  return { datos, errores };
}

/* ---------- Acción de la línea de tiempo ---------- */
export interface DatosAccion {
  fecha: string;
  tipo: string;
  descripcion: string;
  derivado_a: string;
}

export function validarAccion(entrada: Partial<DatosAccion> | null | undefined) {
  const errores: Errores = {};
  const datos: DatosAccion = {
    fecha: texto(entrada?.fecha, 10),
    tipo: texto(entrada?.tipo, 20),
    descripcion: texto(entrada?.descripcion, 5000),
    derivado_a: texto(entrada?.derivado_a, 200),
  };
  const errorFecha = validarFecha(datos.fecha);
  if (errorFecha) errores.fecha = errorFecha;
  if (!(datos.tipo in TIPOS_ACCION)) errores.tipo = "Seleccione el tipo de acción.";
  if (!datos.descripcion) errores.descripcion = "Describa la acción realizada.";
  if (datos.tipo === "derivacion" && !datos.derivado_a) errores.derivado_a = "Indique a qué institución se derivó.";
  if (datos.tipo !== "derivacion") datos.derivado_a = "";
  return { datos, errores };
}

/* ---------- Cambio de estado ---------- */
export function validarCambioEstado(estado: unknown, motivo: unknown) {
  const e = texto(estado, 20);
  const m = texto(motivo, 2000);
  if (!(e in ESTADOS_CASO)) return { error: "Estado no válido." } as const;
  if (e === "cerrado" && !m) return { error: "Indique el motivo de cierre." } as const;
  return { estado: e as EstadoCaso, motivo: e === "cerrado" ? m : null } as const;
}
