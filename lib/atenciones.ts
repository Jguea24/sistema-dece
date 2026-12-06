// Catálogos, tipos y validación de atenciones (cliente y servidor).

export const TIPOS_ATENCION = {
  individual: "Individual",
  familiar: "Familiar",
  grupal: "Grupal",
} as const;
export type TipoAtencion = keyof typeof TIPOS_ATENCION;

export const DESCRIPCION_TIPO: Record<TipoAtencion, string> = {
  individual: "Un estudiante",
  familiar: "Estudiante y su familia",
  grupal: "Dos o más estudiantes",
};

// Debe coincidir con el CHECK de la tabla "atenciones"
export const MOTIVOS = {
  academico: "Rendimiento académico",
  conducta: "Comportamiento / disciplina",
  emocional: "Situación emocional / salud mental",
  familiar: "Situación familiar",
  violencia: "Violencia o situación de riesgo",
  consumo: "Consumo de sustancias",
  salud: "Salud / embarazo",
  orientacion: "Orientación vocacional",
  seguimiento: "Seguimiento",
  otro: "Otro",
} as const;
export type Motivo = keyof typeof MOTIVOS;

// Límites de participantes por tipo (igual que en la base de datos)
export const LIMITES: Record<TipoAtencion, { min: number; max: number }> = {
  individual: { min: 1, max: 1 },
  familiar: { min: 1, max: 5 },
  grupal: { min: 2, max: 60 },
};

/** Estudiante resumido para el selector y las listas. */
export interface EstudianteBreve {
  id: string;
  nombres: string;
  apellidos: string;
  curso: string;
  paralelo: string;
}

export interface Atencion {
  id: string;
  fecha: string;
  tipo: TipoAtencion;
  motivo: Motivo;
  motivo_detalle: string | null;
  asistentes: string | null;
  observaciones: string;
  acuerdos: string | null;
  registrado_por: string;
  created_at: string;
  updated_at: string;
  caso_id: string | null;
  caso: { id: string; codigo: string } | null;
  responsable: { nombres: string; apellidos: string } | null;
  estudiantes: EstudianteBreve[];
}

/** Lo que envía el formulario. */
export interface DatosAtencion {
  fecha: string;
  tipo: string;
  motivo: string;
  motivo_detalle: string;
  asistentes: string;
  observaciones: string;
  acuerdos: string;
  estudiantes: string[];
}

export type ErroresAtencion = Record<string, string>;

/** Fecha de hoy en Ecuador (AAAA-MM-DD). */
export function hoyEcuador() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Guayaquil" }).format(new Date());
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function validarAtencion(entrada: Partial<DatosAtencion> | null | undefined): { datos: DatosAtencion; errores: ErroresAtencion } {
  const errores: ErroresAtencion = {};
  const datos: DatosAtencion = {
    fecha: texto(entrada?.fecha, 10),
    tipo: texto(entrada?.tipo, 20),
    motivo: texto(entrada?.motivo, 20),
    motivo_detalle: texto(entrada?.motivo_detalle, 300),
    asistentes: texto(entrada?.asistentes, 500),
    observaciones: texto(entrada?.observaciones, 5000),
    acuerdos: texto(entrada?.acuerdos, 3000),
    estudiantes: Array.isArray(entrada?.estudiantes)
      ? [...new Set(entrada.estudiantes.filter((id): id is string => typeof id === "string" && UUID.test(id)))]
      : [],
  };

  if (!/^\d{4}-\d{2}-\d{2}$/.test(datos.fecha) || Number.isNaN(new Date(`${datos.fecha}T00:00:00`).getTime())) {
    errores.fecha = "Ingrese una fecha válida.";
  } else if (datos.fecha < "2020-01-01" || datos.fecha > hoyEcuador()) {
    errores.fecha = "La fecha no puede ser futura ni anterior a 2020.";
  }

  if (!(datos.tipo in TIPOS_ATENCION)) {
    errores.tipo = "Seleccione el tipo de atención.";
  } else {
    const { min, max } = LIMITES[datos.tipo as TipoAtencion];
    const n = datos.estudiantes.length;
    if (n < min || n > max) {
      errores.estudiantes =
        datos.tipo === "individual"
          ? "Seleccione un estudiante."
          : datos.tipo === "grupal"
            ? "Seleccione al menos 2 estudiantes."
            : `Seleccione entre ${min} y ${max} estudiantes.`;
    }
  }

  if (!(datos.motivo in MOTIVOS)) errores.motivo = "Seleccione el motivo.";
  if (datos.motivo === "otro" && !datos.motivo_detalle) errores.motivo_detalle = "Describa el motivo.";
  if (datos.tipo === "familiar" && !datos.asistentes) errores.asistentes = "Indique qué familiares asistieron.";
  if (!datos.observaciones) errores.observaciones = "Registre las observaciones de la atención.";

  if (datos.tipo !== "familiar" && datos.tipo !== "grupal") datos.asistentes = "";
  return { datos, errores };
}

const formatoFechaLarga = new Intl.DateTimeFormat("es-EC", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const formatoFechaCorta = new Intl.DateTimeFormat("es-EC", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

export const fechaLarga = (f: string) => formatoFechaLarga.format(new Date(f));
export const fechaCorta = (f: string) => formatoFechaCorta.format(new Date(f));
