import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Aviso } from "@/components/ui";
import { exigirRol } from "@/lib/auth";
import { obtenerCita } from "@/lib/datos-citas";
import { fechaLarga, hoyEcuador } from "@/lib/atenciones";
import { ESTADOS_CITA, hora, TIPOS_CITA } from "@/lib/citas";
import { CURSOS, type Curso } from "@/lib/estudiantes";
import { EtiquetaEstadoCita } from "../componentes";
import { EstadoCitaBotones } from "./estado-cita";

export const metadata: Metadata = { title: "Cita" };

const formatoMarca = new Intl.DateTimeFormat("es-EC", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Guayaquil" });

function Dato({ etiqueta, children, ancho = false }: { etiqueta: string; children?: ReactNode; ancho?: boolean }) {
  const vacio = children === null || children === undefined || children === "" || children === false;
  return (
    <div className={ancho ? "sm:col-span-2" : ""}>
      <dt className="text-xs font-medium text-slate-500">{etiqueta}</dt>
      <dd className={`mt-0.5 text-sm break-words whitespace-pre-line ${vacio ? "text-slate-400" : "text-slate-900"}`}>{vacio ? "—" : children}</dd>
    </div>
  );
}

async function Detalle({ params, searchParams }: PageProps<"/panel/agenda/[id]">) {
  const usuario = await exigirRol("coordinadora", "profesional");
  const { id } = await params;
  const { guardado } = await searchParams;
  const c = await obtenerCita(id);
  if (!c) notFound();

  // Igual que la política de la base: coordinadora o dueño de la agenda
  const puedeGestionar = usuario.rol === "coordinadora" || c.profesional_id === usuario.id;
  const e = c.estudiante;
  const hoy = hoyEcuador();

  return (
    <div className="space-y-5">
      <Link href={`/panel/agenda?dia=${c.fecha}`} className="text-sm font-medium text-marca-700 hover:underline">
        ← Agenda
      </Link>
      {guardado === "1" && <Aviso tipo="exito">Cita guardada correctamente.</Aviso>}

      <div className="grid gap-5 lg:grid-cols-[1fr_18rem]">
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <EtiquetaEstadoCita cita={c} />
            <span className="text-sm text-slate-600">{TIPOS_CITA[c.tipo]}</span>
            {c.caso && (
              <Link href={`/panel/casos/${c.caso.id}`} className="rounded-full bg-marca-50 px-2 py-0.5 text-xs font-medium text-marca-800 ring-1 ring-marca-100 hover:bg-marca-100">
                Caso {c.caso.codigo}
              </Link>
            )}
          </div>
          <h1 className="mt-2 text-xl font-semibold text-slate-900 sm:text-2xl">{c.asunto}</h1>
          <p className="mt-1 text-slate-700 first-letter:uppercase">
            {fechaLarga(c.fecha)} · <span className="font-semibold tabular-nums">{hora(c.hora_inicio)} – {hora(c.hora_fin)}</span>
          </p>

          <dl className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <Dato etiqueta="Estudiante">
              {e && (
                <Link href={`/panel/estudiantes/${e.id}`} className="font-medium text-marca-800 hover:underline">
                  {e.apellidos} {e.nombres} · {CURSOS[e.curso as Curso] ?? e.curso} &quot;{e.paralelo}&quot;
                </Link>
              )}
            </Dato>
            <Dato etiqueta="Agenda de">{c.profesional && `${c.profesional.nombres} ${c.profesional.apellidos}`}</Dato>
            {c.tipo !== "estudiante" && <Dato etiqueta={c.tipo === "representante" ? "Se convoca a" : "Participantes"}>{c.participantes}</Dato>}
            <Dato etiqueta="Lugar">{c.lugar}</Dato>
            <Dato etiqueta="Notas" ancho>
              {c.notas}
            </Dato>
            {c.estado !== "pendiente" && (
              <Dato etiqueta={c.estado === "cancelada" ? "Motivo de la cancelación" : `Observación (${ESTADOS_CITA[c.estado].toLowerCase()})`} ancho>
                {c.observacion_estado}
              </Dato>
            )}
          </dl>
        </div>

        <aside className="space-y-4">
          {puedeGestionar && (
            <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="mb-3 font-semibold text-slate-900">Estado de la cita</h2>
              <EstadoCitaBotones key={c.updated_at} id={c.id} estado={c.estado} esFutura={c.fecha > hoy} />
            </section>
          )}
          <section className="space-y-2 rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            {puedeGestionar && c.estado === "pendiente" && (
              <Link
                href={`/panel/agenda/${c.id}/editar`}
                className="flex w-full items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Reprogramar o editar
              </Link>
            )}
            {e && c.estado === "atendida" && (
              <Link
                href={`/panel/atenciones/nueva?estudiante=${e.id}${c.caso ? `&caso=${c.caso.id}` : ""}`}
                className="flex w-full items-center justify-center rounded-md bg-marca-700 px-4 py-2 text-sm font-medium text-white hover:bg-marca-800"
              >
                Registrar la atención
              </Link>
            )}
            {e && (
              <Link
                href={`/panel/agenda/nueva?estudiante=${e.id}${c.caso ? `&caso=${c.caso.id}` : ""}`}
                className="flex w-full items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Agendar otra cita
              </Link>
            )}
          </section>
        </aside>
      </div>

      <p className="text-xs text-slate-500">
        Agendada el {formatoMarca.format(new Date(c.created_at))}
        {c.updated_at !== c.created_at && ` · Última modificación: ${formatoMarca.format(new Date(c.updated_at))}`}
      </p>
    </div>
  );
}

export default function PaginaCita(props: PageProps<"/panel/agenda/[id]">) {
  return (
    <div className="mx-auto max-w-5xl">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-slate-200/60" />}>
        <Detalle {...props} />
      </Suspense>
    </div>
  );
}
