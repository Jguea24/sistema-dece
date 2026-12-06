// Catálogos, tipos y validación de derivaciones (cliente y servidor).
import { hoyEcuador, type EstudianteBreve } from "./atenciones";

// Deben coincidir con los CHECK de la tabla "derivaciones"
export const INSTITUCIONES = {
  msp: "MSP (Ministerio de Salud Pública)",
  junta_cantonal: "Junta Cantonal de Protección de Derechos",
  fiscalia: "Fiscalía",
  udai: "UDAI",
  dinapen: "DINAPEN",
  policia: "Policía Nacional / ECU 911",
  mies: "MIES",
  consejo_proteccion: "Consejo Cantonal de Protección de Derechos",
  otro: "Otra institución",
} as const;
export type Institucion = keyof typeof INSTITUCIONES;

// Nombre corto para listas y etiquetas
export const INSTITUCION_CORTA: Record<Institucion, string> = {
  msp: "MSP",
  junta_cantonal: "Junta Cantonal",
  fiscalia: "Fiscalía",
  udai: "UDAI",
  dinapen: "DINAPEN",
  policia: "Policía / ECU 911",
  mies: "MIES",
  consejo_proteccion: "Consejo Cantonal",
  otro: "Otra",
};

export const PROTOCOLOS = {
  violencia: "Violencia (física, psicológica)",
  violencia_sexual: "Violencia sexual",
  consumo: "Consumo de sustancias",
  embarazo: "Embarazo, maternidad o paternidad",
  riesgo_suicida: "Riesgo suicida / autolesión",
  otro: "Otro",
} as const;
export type Protocolo = keyof typeof PROTOCOLOS;

export const MEDIOS = {
  oficio: "Oficio",
  correo: "Correo electrónico",
  presencial: "Acompañamiento presencial",
  telefono: "Llamada telefónica",
  sistema: "Sistema o plataforma",
} as const;
export type Medio = keyof typeof MEDIOS;

export const ESTADOS_DERIVACION = {
  pendiente: "Pendiente de respuesta",
  respondida: "Respondida",
  sin_respuesta: "Sin respuesta",
} as const;
export type EstadoDerivacion = keyof typeof ESTADOS_DERIVACION;

export interface Derivacion {
  id: string;
  estudiante_id: string;
  caso_id: string | null;
  institucion: Institucion;
  institucion_detalle: string | null;
  protocolo: Protocolo | null;
  fecha_derivacion: string;
  medio: Medio;
  numero_oficio: string | null;
  motivo: string;
  estado: EstadoDerivacion;
  fecha_respuesta: string | null;
  respuesta: string | null;
  registrado_por: string;
  created_at: string;
  updated_at: string;
  estudiante: EstudianteBreve | null;
  caso: { id: string; codigo: string; profesional_id: string } | null;
  autor: { nombres: string; apellidos: string } | null;
}

/** Nombre de la institución, con el detalle si es "otra". */
export const nombreInstitucion = (d: Pick<Derivacion, "institucion" | "institucion_detalle">, corto = false) =>
  d.institucion === "otro" && d.institucion_detalle ? d.institucion_detalle : (corto ? INSTITUCION_CORTA : INSTITUCIONES)[d.institucion];

/** Días transcurridos desde la derivación (para resaltar las pendientes). */
export function diasDesde(fecha: string) {
  const ms = new Date(`${hoyEcuador()}T00:00:00Z`).getTime() - new Date(`${fecha}T00:00:00Z`).getTime();
  return Math.max(0, Math.round(ms / 86_400_000));
}

export type Errores = Record<string, string>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function errorFecha(fecha: string): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || Number.isNaN(new Date(`${fecha}T00:00:00`).getTime())) return "Ingrese una fecha válida.";
  if (fecha < "2020-01-01" || fecha > hoyEcuador()) return "La fecha no puede ser futura ni anterior a 2020.";
}

/* ---------- Registro / edición ---------- */
export interface DatosDerivacion {
  estudiante_id: string;
  caso_id: string;
  institucion: string;
  institucion_detalle: string;
  protocolo: string;
  fecha_derivacion: string;
  medio: string;
  numero_oficio: string;
  motivo: string;
}

export function validarDerivacion(entrada: Partial<DatosDerivacion> | null | undefined) {
  const errores: Errores = {};
  const datos: DatosDerivacion = {
    estudiante_id: texto(entrada?.estudiante_id, 36),
    caso_id: texto(entrada?.caso_id, 36),
    institucion: texto(entrada?.institucion, 30),
    institucion_detalle: texto(entrada?.institucion_detalle, 200),
    protocolo: texto(entrada?.protocolo, 30),
    fecha_derivacion: texto(entrada?.fecha_derivacion, 10),
    medio: texto(entrada?.medio, 20),
    numero_oficio: texto(entrada?.numero_oficio, 100),
    motivo: texto(entrada?.motivo, 5000),
  };
  if (!UUID.test(datos.estudiante_id)) errores.estudiante_id = "Seleccione al estudiante.";
  if (datos.caso_id && !UUID.test(datos.caso_id)) errores.caso_id = "Caso no válido.";
  if (!(datos.institucion in INSTITUCIONES)) errores.institucion = "Seleccione la institución.";
  if (datos.institucion === "otro" && !datos.institucion_detalle) errores.institucion_detalle = "Indique el nombre de la institución.";
  if (datos.protocolo && !(datos.protocolo in PROTOCOLOS)) errores.protocolo = "Protocolo no válido.";
  const ef = errorFecha(datos.fecha_derivacion);
  if (ef) errores.fecha_derivacion = ef;
  if (!(datos.medio in MEDIOS)) errores.medio = "Seleccione el medio.";
  if (!datos.motivo) errores.motivo = "Describa el motivo de la derivación.";
  if (datos.institucion !== "otro") datos.institucion_detalle = "";
  return { datos, errores };
}

/* ---------- Respuesta de la institución ---------- */
export interface DatosRespuesta {
  estado: string;
  fecha_respuesta: string;
  respuesta: string;
}

export function validarRespuesta(entrada: Partial<DatosRespuesta> | null | undefined, fechaDerivacion: string) {
  const errores: Errores = {};
  const datos: DatosRespuesta = {
    estado: texto(entrada?.estado, 20),
    fecha_respuesta: texto(entrada?.fecha_respuesta, 10),
    respuesta: texto(entrada?.respuesta, 5000),
  };
  if (!(datos.estado in ESTADOS_DERIVACION)) errores.estado = "Seleccione el estado.";
  if (datos.estado !== "pendiente") {
    const ef = errorFecha(datos.fecha_respuesta);
    if (ef) errores.fecha_respuesta = ef;
    else if (datos.fecha_respuesta < fechaDerivacion) errores.fecha_respuesta = "No puede ser anterior a la fecha de derivación.";
    if (!datos.respuesta)
      errores.respuesta = datos.estado === "respondida" ? "Registre la respuesta recibida." : "Indique las gestiones realizadas sin obtener respuesta.";
  } else {
    datos.fecha_respuesta = "";
    datos.respuesta = "";
  }
  return { datos, errores };
}
