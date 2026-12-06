import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Aviso } from "@/components/ui";
import { exigirRol } from "@/lib/auth";
import { obtenerAtencion } from "@/lib/datos-atenciones";
import { fechaLarga, MOTIVOS } from "@/lib/atenciones";
import { CURSOS, type Curso } from "@/lib/estudiantes";
import { EtiquetaTipo } from "../tarjeta-atencion";

export const metadata: Metadata = { title: "Atención" };

const formatoMarca = new Intl.DateTimeFormat("es-EC", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Guayaquil" });

function Bloque({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
      <h2 className="border-b border-slate-100 px-4 py-3 font-semibold text-slate-900 sm:px-5">{titulo}</h2>
      <div className="px-4 py-4 text-sm leading-relaxed whitespace-pre-line text-slate-800 sm:px-5">{children}</div>
    </section>
  );
}

async function Detalle({ params, searchParams }: PageProps<"/panel/atenciones/[id]">) {
  const usuario = await exigirRol("coordinadora", "profesional");
  const { id } = await params;
  const { guardado } = await searchParams;
  // Si RLS no permite verla (no es suya ni es coordinadora), no existe para este usuario
  const atencion = await obtenerAtencion(id);
  if (!atencion) notFound();

  const esAutor = atencion.registrado_por === usuario.id;

  return (
    <div className="space-y-5">
      <Link href="/panel/atenciones" className="text-sm font-medium text-marca-700 hover:underline">
        ← Atenciones
      </Link>
      {guardado === "1" && <Aviso tipo="exito">Atención guardada correctamente.</Aviso>}

      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <EtiquetaTipo tipo={atencion.tipo} />
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200">Confidencial</span>
              {atencion.caso && (
                <Link href={`/panel/casos/${atencion.caso.id}`} className="rounded-full bg-marca-50 px-2 py-0.5 text-xs font-medium text-marca-800 ring-1 ring-marca-100 hover:bg-marca-100">
                  Caso {atencion.caso.codigo}
                </Link>
              )}
            </div>
            <h1 className="mt-2 text-xl font-semibold text-slate-900 sm:text-2xl">{MOTIVOS[atencion.motivo]}</h1>
            {atencion.motivo_detalle && <p className="mt-0.5 text-slate-600">{atencion.motivo_detalle}</p>}
            <p className="mt-2 text-sm text-slate-600 first-letter:uppercase">{fechaLarga(atencion.fecha)}</p>
          </div>
          {esAutor && (
            <Link href={`/panel/atenciones/${id}/editar`} className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              Editar
            </Link>
          )}
        </div>

        <div className="mt-4 border-t border-slate-100 pt-4">
          <p className="text-xs font-medium text-slate-500">{atencion.estudiantes.length === 1 ? "Estudiante" : `Estudiantes (${atencion.estudiantes.length})`}</p>
          <ul className="mt-1.5 flex flex-wrap gap-2">
            {atencion.estudiantes.map((e) => (
              <li key={e.id}>
                <Link href={`/panel/estudiantes/${e.id}`} className="inline-flex items-center gap-1 rounded-full bg-marca-50 px-3 py-1 text-sm text-marca-800 ring-1 ring-marca-100 hover:bg-marca-100">
                  {e.apellidos} {e.nombres}
                  <span className="text-marca-600/80">
                    · {CURSOS[e.curso as Curso]} &quot;{e.paralelo}&quot;
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {atencion.asistentes && (
            <p className="mt-3 text-sm text-slate-700">
              <span className="font-medium">{atencion.tipo === "familiar" ? "Familiares presentes:" : "Otros asistentes:"}</span> {atencion.asistentes}
            </p>
          )}
        </div>
      </div>

      <Bloque titulo="Observaciones">{atencion.observaciones}</Bloque>
      <Bloque titulo="Acuerdos y compromisos">{atencion.acuerdos ?? <span className="text-slate-400">Sin acuerdos registrados.</span>}</Bloque>

      <p className="text-xs text-slate-500">
        Registrada por {atencion.responsable ? `${atencion.responsable.nombres} ${atencion.responsable.apellidos}` : "—"} el {formatoMarca.format(new Date(atencion.created_at))}
        {atencion.updated_at !== atencion.created_at && ` · Última modificación: ${formatoMarca.format(new Date(atencion.updated_at))}`}
      </p>
    </div>
  );
}

export default function PaginaAtencion(props: PageProps<"/panel/atenciones/[id]">) {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-slate-200/60" />}>
        <Detalle {...props} />
      </Suspense>
    </div>
  );
}
