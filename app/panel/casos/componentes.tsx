// Etiquetas y tarjeta resumen de casos (sin estado; sirven en Server y Client Components).
import Link from "next/link";
import { fechaCorta } from "@/lib/atenciones";
import { CATEGORIAS, ESTADOS_CASO, PRIORIDADES, type Caso, type EstadoCaso, type Prioridad } from "@/lib/casos";
import { CURSOS, type Curso } from "@/lib/estudiantes";

const COLOR_ESTADO: Record<EstadoCaso, string> = {
  abierto: "bg-sky-50 text-sky-800 ring-sky-200",
  en_seguimiento: "bg-amber-50 text-amber-800 ring-amber-200",
  cerrado: "bg-slate-100 text-slate-600 ring-slate-200",
};

const COLOR_PRIORIDAD: Record<Prioridad, string> = {
  alta: "bg-red-50 text-red-700 ring-red-200",
  media: "bg-orange-50 text-orange-800 ring-orange-200",
  baja: "bg-slate-50 text-slate-600 ring-slate-200",
};

const base = "inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1";

export function EtiquetaEstado({ estado }: { estado: EstadoCaso }) {
  return <span className={`${base} ${COLOR_ESTADO[estado]}`}>{ESTADOS_CASO[estado]}</span>;
}

export function EtiquetaPrioridad({ prioridad }: { prioridad: Prioridad }) {
  return <span className={`${base} ${COLOR_PRIORIDAD[prioridad]}`}>Prioridad {PRIORIDADES[prioridad].toLowerCase()}</span>;
}

/** Fila de un caso en listas. `mostrarEstudiante` se omite en la ficha del estudiante. */
export function TarjetaCaso({ caso, mostrarEstudiante = true }: { caso: Caso; mostrarEstudiante?: boolean }) {
  const e = caso.estudiante;
  return (
    <Link href={`/panel/casos/${caso.id}`} className="block px-4 py-3.5 transition-colors hover:bg-slate-50 sm:px-5">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-mono text-xs font-semibold text-slate-500">{caso.codigo}</span>
        <span className="text-sm font-semibold text-slate-900">{CATEGORIAS[caso.categoria]}</span>
        <EtiquetaEstado estado={caso.estado} />
        {caso.estado !== "cerrado" && <EtiquetaPrioridad prioridad={caso.prioridad} />}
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
      <p className="mt-1 line-clamp-2 text-sm text-slate-600">{caso.descripcion}</p>
      <p className="mt-1 text-xs text-slate-500">
        Abierto el {fechaCorta(caso.fecha_apertura)}
        {caso.fecha_cierre && ` · Cerrado el ${fechaCorta(caso.fecha_cierre)}`}
        {caso.profesional && ` · Responsable: ${caso.profesional.nombres} ${caso.profesional.apellidos}`}
      </p>
    </Link>
  );
}
