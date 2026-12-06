// Catálogos, tipos, validación y utilidades de calendario para la agenda (cliente y servidor).
import { hoyEcuador, type EstudianteBreve } from "./atenciones";

export const TIPOS_CITA = {
  estudiante: "Cita con estudiante",
  representante: "Reunión con representante",
  otra: "Otra reunión",
} as const;
export type TipoCita = keyof typeof TIPOS_CITA;

export const ESTADOS_CITA = {
  pendiente: "Pendiente",
  atendida: "Atendida",
  no_asistio: "No asistió",
  cancelada: "Cancelada",
} as const;
export type EstadoCita = keyof typeof ESTADOS_CITA;

export interface Cita {
  id: string;
  fecha: string;
  hora_inicio: string; // "HH:MM:SS"
  hora_fin: string;
  tipo: TipoCita;
  estudiante_id: string | null;
  caso_id: string | null;
  profesional_id: string;
  asunto: string;
  participantes: string | null;
  lugar: string | null;
  notas: string | null;
  estado: EstadoCita;
  observacion_estado: string | null;
  creado_por: string;
  created_at: string;
  updated_at: string;
  estudiante: EstudianteBreve | null;
  caso: { id: string; codigo: string } | null;
  profesional: { id: string; nombres: string; apellidos: string } | null;
}

export type Errores = Record<string, string>;

/** "08:30:00" → "08:30" */
export const hora = (h: string) => h.slice(0, 5);

/** Pendiente y con fecha pasada: se muestra como "por actualizar". */
export const citaVencida = (c: Pick<Cita, "estado" | "fecha">) => c.estado === "pendiente" && c.fecha < hoyEcuador();

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Suma días a una fecha AAAA-MM-DD. */
export function sumarDias(fecha: string, dias: number) {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/* ---------- Registro / reprogramación ---------- */
export interface DatosCita {
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  tipo: string;
  estudiante_id: string;
  caso_id: string;
  profesional_id: string;
  asunto: string;
  participantes: string;
  lugar: string;
  notas: string;
}

export function validarCita(entrada: Partial<DatosCita> | null | undefined) {
  const errores: Errores = {};
  const datos: DatosCita = {
    fecha: texto(entrada?.fecha, 10),
    hora_inicio: texto(entrada?.hora_inicio, 5),
    hora_fin: texto(entrada?.hora_fin, 5),
    tipo: texto(entrada?.tipo, 20),
    estudiante_id: texto(entrada?.estudiante_id, 36),
    caso_id: texto(entrada?.caso_id, 36),
    profesional_id: texto(entrada?.profesional_id, 36),
    asunto: texto(entrada?.asunto, 300),
    participantes: texto(entrada?.participantes, 300),
    lugar: texto(entrada?.lugar, 150),
    notas: texto(entrada?.notas, 3000),
  };

  if (!/^\d{4}-\d{2}-\d{2}$/.test(datos.fecha) || Number.isNaN(new Date(`${datos.fecha}T00:00:00`).getTime())) {
    errores.fecha = "Ingrese una fecha válida.";
  } else if (datos.fecha < "2020-01-01" || datos.fecha > sumarDias(hoyEcuador(), 366)) {
    errores.fecha = "La fecha debe estar dentro del próximo año.";
  }
  if (!HORA.test(datos.hora_inicio) || datos.hora_inicio < "06:00" || datos.hora_inicio > "20:00") {
    errores.hora_inicio = "Ingrese una hora entre 06:00 y 20:00.";
  }
  if (!HORA.test(datos.hora_fin) || datos.hora_fin > "21:00") errores.hora_fin = "Ingrese una hora válida (hasta 21:00).";
  else if (!errores.hora_inicio && datos.hora_fin <= datos.hora_inicio) errores.hora_fin = "Debe ser posterior a la hora de inicio.";

  if (!(datos.tipo in TIPOS_CITA)) errores.tipo = "Seleccione el tipo.";
  if (datos.tipo !== "otra" && !UUID.test(datos.estudiante_id)) errores.estudiante_id = "Seleccione al estudiante.";
  if (datos.estudiante_id && !UUID.test(datos.estudiante_id)) errores.estudiante_id = "Estudiante no válido.";
  if (datos.caso_id && !UUID.test(datos.caso_id)) errores.caso_id = "Caso no válido.";
  if (!datos.estudiante_id) datos.caso_id = "";
  if (!UUID.test(datos.profesional_id)) errores.profesional_id = "Seleccione el profesional.";
  if (!datos.asunto) errores.asunto = "Indique el asunto de la cita.";
  if (datos.tipo === "representante" && !datos.participantes) errores.participantes = "Indique a quién se convoca (ej.: madre, padre).";
  if (datos.tipo === "otra" && !datos.participantes) errores.participantes = "Indique quiénes participan.";
  return { datos, errores };
}

/* ---------- Cambio de estado ---------- */
export function validarEstadoCita(estado: unknown, observacion: unknown, fecha: string) {
  const e = texto(estado, 20);
  const o = texto(observacion, 1000);
  if (!(e in ESTADOS_CITA)) return { error: "Estado no válido." } as const;
  if ((e === "atendida" || e === "no_asistio") && fecha > hoyEcuador())
    return { error: "Una cita futura no puede marcarse como atendida o no asistida." } as const;
  if (e === "cancelada" && !o) return { error: "Indique el motivo de la cancelación." } as const;
  return { estado: e as EstadoCita, observacion: o || null } as const;
}

/* ---------- Calendario ---------- */
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const DIAS_SEMANA = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

export const nombreMes = (mes: string) => {
  const [a, m] = mes.split("-").map(Number);
  return `${MESES[m - 1]} ${a}`;
};

export function mesDe(fecha: string) {
  return fecha.slice(0, 7);
}

export function mesVecino(mes: string, delta: number) {
  const [a, m] = mes.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

/** Días visibles del calendario mensual (semanas completas de lunes a domingo). */
export function diasCalendario(mes: string) {
  const [a, m] = mes.split("-").map(Number);
  const primero = new Date(Date.UTC(a, m - 1, 1));
  const desplazamiento = (primero.getUTCDay() + 6) % 7; // lunes = 0
  const inicio = sumarDias(primero.toISOString().slice(0, 10), -desplazamiento);
  const ultimo = new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
  const dias: string[] = [];
  for (let d = inicio; d <= ultimo || dias.length % 7 !== 0; d = sumarDias(d, 1)) dias.push(d);
  return dias;
}
