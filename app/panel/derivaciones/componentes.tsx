// Etiquetas y tarjeta resumen de derivaciones (sin estado; Server y Client Components).
import Link from "next/link";
import { fechaCorta } from "@/lib/atenciones";
import { diasDesde, ESTADOS_DERIVACION, nombreInstitucion, PROTOCOLOS, type Derivacion, type EstadoDerivacion } from "@/lib/derivaciones";
import { CURSOS, type Curso } from "@/lib/estudiantes";

const COLOR: Record<EstadoDerivacion, string> = {
  pendiente: "bg-amber-50 text-amber-800 ring-amber-200",
  respondida: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  sin_respuesta: "bg-red-50 text-red-700 ring-red-200",
};

export function EtiquetaEstadoDerivacion({ estado }: { estado: EstadoDerivacion }) {
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${COLOR[estado]}`}>
      {ESTADOS_DERIVACION[estado]}
    </span>
  );
}

/** Fila de una derivación. `mostrarEstudiante` se omite en la ficha del estudiante. */
export function TarjetaDerivacion({ derivacion: d, mostrarEstudiante = true }: { derivacion: Derivacion; mostrarEstudiante?: boolean }) {
  const e = d.estudiante;
  const dias = d.estado === "pendiente" ? diasDesde(d.fecha_derivacion) : 0;
  return (
    <Link href={`/panel/derivaciones/${d.id}`} className="block px-4 py-3.5 transition-colors hover:bg-slate-50 sm:px-5">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <time dateTime={d.fecha_derivacion} className="text-sm font-semibold text-slate-900 tabular-nums">
          {fechaCorta(d.fecha_derivacion)}
        </time>
        <span className="text-sm font-semibold text-marca-900">{nombreInstitucion(d, true)}</span>
        <EtiquetaEstadoDerivacion estado={d.estado} />
        {dias > 0 && <span className={`text-xs ${dias > 15 ? "font-medium text-red-700" : "text-slate-500"}`}>hace {dias} día{dias === 1 ? "" : "s"}</span>}
      </div>
      {mostrarEstudiante && e && (
        <p className="mt-1 truncate text-sm font-medium text-marca-800">
          {e.apellidos} {e.nombres}
          <span className="font-normal text-slate-500">
            {" "}
            · {CURSOS[e.curso as Curso] ?? e.curso} &quot;{e.paralelo}&quot;
          </span>
        </p>
      )}
      <p className="mt-1 line-clamp-2 text-sm text-slate-600">{d.estado === "pendiente" || !d.respuesta ? d.motivo : `Respuesta: ${d.respuesta}`}</p>
      <p className="mt-1 text-xs text-slate-500">
        {d.protocolo && `Protocolo: ${PROTOCOLOS[d.protocolo]}`}
        {d.protocolo && d.caso && " · "}
        {d.caso && `Caso ${d.caso.codigo}`}
      </p>
    </Link>
  );
}
