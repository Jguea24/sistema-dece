// Tipos, periodos y etiquetas del módulo de reportes (cliente y servidor).
import { hoyEcuador, MOTIVOS, TIPOS_ATENCION } from "./atenciones";
import { CATEGORIAS } from "./casos";
import { sumarDias } from "./citas";
import { INSTITUCIONES, PROTOCOLOS } from "./derivaciones";
import { CURSOS } from "./estudiantes";

export interface FilaConteo {
  clave: string;
  total: number;
}

export interface Reporte {
  resumen: {
    atenciones: number;
    estudiantes_atendidos: number;
    casos_nuevos: number;
    casos_cerrados: number;
    casos_activos_hoy: number;
    derivaciones: number;
    derivaciones_pendientes: number;
    citas_atendidas: number;
    citas_no_asistio: number;
    citas_canceladas: number;
    citas_sin_actualizar: number;
  };
  atenciones_por_tipo: FilaConteo[];
  atenciones_por_motivo: FilaConteo[];
  por_mes: { mes: string; atenciones: number; casos_nuevos: number; derivaciones: number; citas_atendidas: number }[];
  por_curso: { curso: string; atenciones: number; estudiantes: number; casos_nuevos: number }[];
  casos_por_categoria: { clave: string; nuevos: number; cerrados: number; activos_hoy: number }[];
  derivaciones_por_institucion: { clave: string; total: number; respondidas: number; pendientes: number; sin_respuesta: number }[];
  derivaciones_por_protocolo: FilaConteo[];
}

/* ---------- Etiquetas ---------- */
const buscar = (mapa: Record<string, string>, clave: string) => mapa[clave] ?? clave;
export const etiquetaTipoAtencion = (c: string) => buscar(TIPOS_ATENCION, c);
export const etiquetaMotivo = (c: string) => buscar(MOTIVOS, c);
export const etiquetaCurso = (c: string) => buscar(CURSOS, c);
export const etiquetaCategoria = (c: string) => buscar(CATEGORIAS, c);
export const etiquetaInstitucion = (c: string) => buscar(INSTITUCIONES, c);
export const etiquetaProtocolo = (c: string) => (c === "ninguno" ? "Sin protocolo" : buscar(PROTOCOLOS, c));

const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const etiquetaMes = (mes: string, largo = false) => {
  const [a, m] = mes.split("-").map(Number);
  return `${(largo ? MESES : MESES_CORTOS)[m - 1]} ${a}`;
};

/* ---------- Periodos ---------- */
export const PERIODOS = {
  mes: "Este mes",
  mes_anterior: "Mes anterior",
  anio: "Este año",
  ultimos_12: "Últimos 12 meses",
} as const;
export type Periodo = keyof typeof PERIODOS;

export function rangoPeriodo(periodo: Periodo, hoy = hoyEcuador()): { desde: string; hasta: string } {
  const [a, m] = hoy.split("-").map(Number);
  const inicioMes = (anio: number, mes: number) => new Date(Date.UTC(anio, mes - 1, 1)).toISOString().slice(0, 10);
  switch (periodo) {
    case "mes":
      return { desde: inicioMes(a, m), hasta: hoy };
    case "mes_anterior": {
      const desde = inicioMes(a, m - 1);
      return { desde, hasta: sumarDias(inicioMes(a, m), -1) };
    }
    case "anio":
      return { desde: `${a}-01-01`, hasta: hoy };
    case "ultimos_12":
      return { desde: inicioMes(a, m - 11), hasta: hoy };
  }
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const valida = (f: string) => FECHA.test(f) && !Number.isNaN(new Date(`${f}T00:00:00Z`).getTime()) && f >= "2020-01-01";

/** Lee el periodo de la URL: ?periodo=… o ?desde=…&hasta=… (máx. 3 años). Por defecto, este año. */
export function leerPeriodo(params: Record<string, string | string[] | undefined>) {
  const uno = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
  const desde = uno(params.desde);
  const hasta = uno(params.hasta);
  if (valida(desde) && valida(hasta) && desde <= hasta && hasta <= hoyEcuador() && sumarDias(desde, 1100) >= hasta) {
    return { desde, hasta, periodo: "" as Periodo | "" };
  }
  const periodo = (uno(params.periodo) in PERIODOS ? uno(params.periodo) : "anio") as Periodo;
  return { ...rangoPeriodo(periodo), periodo };
}

const formatoFecha = new Intl.DateTimeFormat("es-EC", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const textoPeriodo = (desde: string, hasta: string) =>
  `del ${formatoFecha.format(new Date(desde))} al ${formatoFecha.format(new Date(hasta))}`;

/** Porcentaje entero, o "—" si no hay base. */
export const porcentaje = (parte: number, total: number) => (total > 0 ? `${Math.round((parte / total) * 100)} %` : "—");
