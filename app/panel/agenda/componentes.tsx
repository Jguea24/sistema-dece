// Etiquetas y fila de cita (sin estado; Server y Client Components).
import Link from "next/link";
import { citaVencida, ESTADOS_CITA, hora, TIPOS_CITA, type Cita, type EstadoCita } from "@/lib/citas";
import { CURSOS, type Curso } from "@/lib/estudiantes";

const COLOR_ESTADO: Record<EstadoCita, string> = {
  pendiente: "bg-sky-50 text-sky-800 ring-sky-200",
  atendida: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  no_asistio: "bg-red-50 text-red-700 ring-red-200",
  cancelada: "bg-slate-100 text-slate-500 ring-slate-200",
};

// Color del borde izquierdo según el tipo
export const BORDE_TIPO = {
  estudiante: "border-l-marca-600",
  representante: "border-l-violet-500",
  otra: "border-l-slate-400",
} as const;

export function EtiquetaEstadoCita({ cita }: { cita: Pick<Cita, "estado" | "fecha"> }) {
  if (citaVencida(cita)) {
    return <span className="inline-flex shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200">Por actualizar</span>;
  }
  return (
    <span className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${COLOR_ESTADO[cita.estado]}`}>{ESTADOS_CITA[cita.estado]}</span>
  );
}

/** Título breve de la cita: estudiante o asunto. */
export function tituloCita(c: Cita) {
  return c.estudiante ? `${c.estudiante.apellidos} ${c.estudiante.nombres}` : c.asunto;
}

/** Fila de una cita en listas. */
export function FilaCita({ cita: c, mostrarFecha = false, mostrarProfesional = false }: { cita: Cita; mostrarFecha?: boolean; mostrarProfesional?: boolean }) {
  const e = c.estudiante;
  const cancelada = c.estado === "cancelada";
  return (
    <Link
      href={`/panel/agenda/${c.id}`}
      className={`flex gap-3 border-l-4 px-4 py-3 transition-colors hover:bg-slate-50 sm:px-5 ${BORDE_TIPO[c.tipo]} ${cancelada ? "opacity-60" : ""}`}
    >
      <div className="w-14 shrink-0 text-sm tabular-nums">
        {mostrarFecha && <p className="text-xs font-semibold text-slate-500">{new Intl.DateTimeFormat("es-EC", { day: "2-digit", month: "short", timeZone: "UTC" }).format(new Date(c.fecha))}</p>}
        <p className={`font-semibold text-slate-900 ${cancelada ? "line-through" : ""}`}>{hora(c.hora_inicio)}</p>
        <p className="text-xs text-slate-500">{hora(c.hora_fin)}</p>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="truncate text-sm font-semibold text-slate-900">{tituloCita(c)}</span>
          <EtiquetaEstadoCita cita={c} />
        </div>
        <p className="mt-0.5 truncate text-sm text-slate-600">
          {TIPOS_CITA[c.tipo]}
          {e && ` · ${CURSOS[e.curso as Curso] ?? e.curso} "${e.paralelo}"`}
          {e && ` · ${c.asunto}`}
        </p>
        <p className="mt-0.5 truncate text-xs text-slate-500">
          {[c.lugar, mostrarProfesional && c.profesional ? `${c.profesional.nombres} ${c.profesional.apellidos}` : null, c.caso ? `Caso ${c.caso.codigo}` : null]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
    </Link>
  );
}
