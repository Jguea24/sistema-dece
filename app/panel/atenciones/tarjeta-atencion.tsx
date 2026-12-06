import Link from "next/link";
import { fechaCorta, MOTIVOS, TIPOS_ATENCION, type Atencion } from "@/lib/atenciones";

const COLOR_TIPO = {
  individual: "bg-sky-50 text-sky-800 ring-sky-200",
  familiar: "bg-violet-50 text-violet-800 ring-violet-200",
  grupal: "bg-emerald-50 text-emerald-800 ring-emerald-200",
} as const;

export function EtiquetaTipo({ tipo }: { tipo: Atencion["tipo"] }) {
  return <span className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${COLOR_TIPO[tipo]}`}>{TIPOS_ATENCION[tipo]}</span>;
}

/** Resumen de una atención. `mostrarEstudiantes` se omite en el historial de un estudiante. */
export function TarjetaAtencion({ atencion, mostrarEstudiantes = true }: { atencion: Atencion; mostrarEstudiantes?: boolean }) {
  const nombres = atencion.estudiantes.map((e) => `${e.apellidos} ${e.nombres}`);
  return (
    <Link href={`/panel/atenciones/${atencion.id}`} className="block px-4 py-3.5 transition-colors hover:bg-slate-50 sm:px-5">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <time dateTime={atencion.fecha} className="text-sm font-semibold text-slate-900 tabular-nums">
          {fechaCorta(atencion.fecha)}
        </time>
        <EtiquetaTipo tipo={atencion.tipo} />
        <span className="text-sm text-slate-700">{MOTIVOS[atencion.motivo]}</span>
      </div>
      {mostrarEstudiantes && (
        <p className="mt-1 truncate text-sm font-medium text-marca-800">
          {nombres.length <= 2 ? nombres.join(" y ") : `${nombres[0]} y ${nombres.length - 1} más`}
        </p>
      )}
      {atencion.acuerdos ? (
        <p className="mt-1 line-clamp-2 text-sm text-slate-600">
          <span className="font-medium text-slate-700">Acuerdos:</span> {atencion.acuerdos}
        </p>
      ) : (
        <p className="mt-1 line-clamp-2 text-sm text-slate-600">{atencion.observaciones}</p>
      )}
      {atencion.responsable && (
        <p className="mt-1 text-xs text-slate-500">
          Atendió: {atencion.responsable.nombres} {atencion.responsable.apellidos}
        </p>
      )}
    </Link>
  );
}
