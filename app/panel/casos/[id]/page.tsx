import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Aviso } from "@/components/ui";
import { exigirRol } from "@/lib/auth";
import { atencionesDeCaso } from "@/lib/datos-atenciones";
import { accionesCaso, listarResponsables, obtenerCaso } from "@/lib/datos-casos";
import { derivacionesDe } from "@/lib/datos-derivaciones";
import { citasDe } from "@/lib/datos-citas";
import { ESTADOS_CITA, hora, TIPOS_CITA } from "@/lib/citas";
import { ESTADOS_DERIVACION, nombreInstitucion } from "@/lib/derivaciones";
import { fechaCorta, fechaLarga, MOTIVOS, TIPOS_ATENCION } from "@/lib/atenciones";
import { CATEGORIAS, etiquetaAccion, type TipoAccion } from "@/lib/casos";
import { CURSOS, type Curso } from "@/lib/estudiantes";
import { EtiquetaEstado, EtiquetaPrioridad } from "../componentes";
import { GestionCaso } from "./gestion-caso";
import { RegistrarAccion } from "./registrar-accion";

export const metadata: Metadata = { title: "Caso" };

// Un evento de la línea de tiempo: acción del caso o atención vinculada
interface Evento {
  clave: string;
  fecha: string;
  orden: string;
  titulo: string;
  texto: string;
  extra?: string;
  autor?: string;
  enlace?: string;
  tipo: TipoAccion | "atencion" | "derivacion_externa" | "cita";
}

const PUNTO: Record<Evento["tipo"], string> = {
  apertura: "bg-sky-500",
  cambio_estado: "bg-amber-500",
  reasignacion: "bg-violet-500",
  atencion: "bg-emerald-500",
  derivacion_externa: "bg-red-500",
  cita: "bg-sky-400",
  derivacion: "bg-red-500",
  seguimiento: "bg-marca-600",
  llamada: "bg-marca-600",
  visita: "bg-marca-600",
  reunion: "bg-marca-600",
  nota: "bg-slate-400",
};

function Tarjeta({ titulo, children, accion }: { titulo: string; children: ReactNode; accion?: ReactNode }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
      <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:px-5">
        <h2 className="font-semibold text-slate-900">{titulo}</h2>
        {accion}
      </header>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

async function Detalle({ params, searchParams }: PageProps<"/panel/casos/[id]">) {
  const usuario = await exigirRol("coordinadora", "profesional");
  const { id } = await params;
  const { guardado } = await searchParams;
  // Si RLS no permite verlo (no está asignado y no es coordinadora), no existe para este usuario
  const caso = await obtenerCaso(id);
  if (!caso) notFound();

  const esCoordinadora = usuario.rol === "coordinadora";
  const [acciones, atenciones, derivaciones, citas, responsables] = await Promise.all([
    accionesCaso(id),
    atencionesDeCaso(id),
    derivacionesDe({ casoId: id }),
    citasDe({ casoId: id }),
    esCoordinadora ? listarResponsables() : Promise.resolve(undefined),
  ]);

  const nombre = (p: { nombres: string; apellidos: string } | null) => (p ? `${p.nombres} ${p.apellidos}` : undefined);
  const eventos: Evento[] = [
    ...acciones.map<Evento>((a) => ({
      clave: `a-${a.id}`,
      fecha: a.fecha,
      orden: a.created_at,
      titulo: etiquetaAccion(a.tipo),
      texto: a.descripcion,
      extra: a.derivado_a ? `Derivado a: ${a.derivado_a}` : undefined,
      autor: nombre(a.autor),
      tipo: a.tipo,
    })),
    ...atenciones.map<Evento>((a) => ({
      clave: `t-${a.id}`,
      fecha: a.fecha,
      orden: a.created_at,
      titulo: `Atención ${TIPOS_ATENCION[a.tipo].toLowerCase()} · ${MOTIVOS[a.motivo]}`,
      texto: a.acuerdos ? `Acuerdos: ${a.acuerdos}` : a.observaciones,
      autor: nombre(a.responsable),
      enlace: `/panel/atenciones/${a.id}`,
      tipo: "atencion",
    })),
    ...derivaciones.map<Evento>((d) => ({
      clave: `d-${d.id}`,
      fecha: d.fecha_derivacion,
      orden: d.created_at,
      titulo: `Derivación a ${nombreInstitucion(d, true)}`,
      texto: d.motivo,
      extra: `${ESTADOS_DERIVACION[d.estado]}${d.respuesta ? `: ${d.respuesta}` : ""}`,
      autor: nombre(d.autor),
      enlace: `/panel/derivaciones/${d.id}`,
      tipo: "derivacion_externa",
    })),
    ...citas.map<Evento>((c) => ({
      clave: `c-${c.id}`,
      fecha: c.fecha,
      orden: `${c.fecha}T${c.hora_inicio}`,
      titulo: `${TIPOS_CITA[c.tipo]} · ${hora(c.hora_inicio)}`,
      texto: c.asunto,
      extra: `${ESTADOS_CITA[c.estado]}${c.observacion_estado ? `: ${c.observacion_estado}` : ""}`,
      autor: nombre(c.profesional),
      enlace: `/panel/agenda/${c.id}`,
      tipo: "cita",
    })),
  ].sort((x, y) => (x.fecha === y.fecha ? y.orden.localeCompare(x.orden) : y.fecha.localeCompare(x.fecha)));

  const e = caso.estudiante;
  const activo = caso.estado !== "cerrado";

  return (
    <div className="space-y-5">
      <Link href="/panel/casos" className="text-sm font-medium text-marca-700 hover:underline">
        ← Casos
      </Link>
      {guardado === "1" && <Aviso tipo="exito">Caso abierto correctamente.</Aviso>}

      {/* Encabezado */}
      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-semibold text-slate-500">{caso.codigo}</span>
          <EtiquetaEstado estado={caso.estado} />
          {activo && <EtiquetaPrioridad prioridad={caso.prioridad} />}
          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200">Confidencial</span>
        </div>
        <h1 className="mt-2 text-xl font-semibold text-slate-900 sm:text-2xl">{CATEGORIAS[caso.categoria]}</h1>
        {e && (
          <Link href={`/panel/estudiantes/${e.id}`} className="mt-1 inline-block text-sm font-medium text-marca-800 hover:underline">
            {e.apellidos} {e.nombres}
            <span className="font-normal text-slate-500">
              {" "}
              · {CURSOS[e.curso as Curso] ?? e.curso} &quot;{e.paralelo}&quot;
            </span>
          </Link>
        )}
        <dl className="mt-4 grid gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs font-medium text-slate-500">Responsable</dt>
            <dd className="mt-0.5 text-slate-900">{nombre(caso.profesional) ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Apertura</dt>
            <dd className="mt-0.5 text-slate-900 first-letter:uppercase">{fechaLarga(caso.fecha_apertura)}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Cierre</dt>
            <dd className={`mt-0.5 first-letter:uppercase ${caso.fecha_cierre ? "text-slate-900" : "text-slate-400"}`}>
              {caso.fecha_cierre ? fechaLarga(caso.fecha_cierre) : "—"}
            </dd>
          </div>
          <div className="sm:col-span-3">
            <dt className="text-xs font-medium text-slate-500">Situación inicial</dt>
            <dd className="mt-0.5 whitespace-pre-line text-slate-800">{caso.descripcion}</dd>
          </div>
          {caso.motivo_cierre && (
            <div className="sm:col-span-3">
              <dt className="text-xs font-medium text-slate-500">Motivo de cierre</dt>
              <dd className="mt-0.5 whitespace-pre-line text-slate-800">{caso.motivo_cierre}</dd>
            </div>
          )}
        </dl>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_18rem]">
        <div className="space-y-5">
          {activo ? (
            <Tarjeta
              titulo="Registrar acción"
              accion={
                e && (
                  <div className="flex flex-wrap justify-end gap-x-3 gap-y-1">
                    <Link href={`/panel/atenciones/nueva?estudiante=${e.id}&caso=${caso.id}`} className="text-sm font-medium text-marca-700 hover:underline">
                      + Atención
                    </Link>
                    <Link href={`/panel/derivaciones/nueva?estudiante=${e.id}&caso=${caso.id}`} className="text-sm font-medium text-marca-700 hover:underline">
                      + Derivación
                    </Link>
                    <Link href={`/panel/agenda/nueva?estudiante=${e.id}&caso=${caso.id}`} className="text-sm font-medium text-marca-700 hover:underline">
                      + Cita
                    </Link>
                  </div>
                )
              }
            >
              <RegistrarAccion casoId={caso.id} />
            </Tarjeta>
          ) : (
            <Aviso tipo="info">El caso está cerrado. Para registrar nuevas acciones, reábralo.</Aviso>
          )}

          {/* Línea de tiempo */}
          <Tarjeta titulo={`Línea de tiempo (${eventos.length})`}>
            <ol className="relative space-y-5 border-l border-slate-200 pl-5">
              {eventos.map((ev) => (
                <li key={ev.clave} className="relative">
                  <span className={`absolute top-1.5 -left-[1.6rem] h-2.5 w-2.5 rounded-full ring-4 ring-white ${PUNTO[ev.tipo]}`} aria-hidden />
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <time dateTime={ev.fecha} className="text-xs font-semibold text-slate-500 tabular-nums">
                      {fechaCorta(ev.fecha)}
                    </time>
                    {ev.enlace ? (
                      <Link href={ev.enlace} className="text-sm font-semibold text-marca-800 hover:underline">
                        {ev.titulo}
                      </Link>
                    ) : (
                      <span className="text-sm font-semibold text-slate-900">{ev.titulo}</span>
                    )}
                  </div>
                  <p className="mt-1 text-sm whitespace-pre-line text-slate-700">{ev.texto}</p>
                  {ev.extra && <p className={`mt-1 text-sm font-medium ${ev.tipo === "derivacion_externa" || ev.tipo === "cita" ? "text-slate-800" : "text-red-700"}`}>{ev.extra}</p>}
                  {ev.autor && <p className="mt-1 text-xs text-slate-500">{ev.autor}</p>}
                </li>
              ))}
            </ol>
          </Tarjeta>
        </div>

        <aside>
          <Tarjeta titulo="Gestión del caso">
            <GestionCaso
              casoId={caso.id}
              estado={caso.estado}
              prioridad={caso.prioridad}
              profesionalId={caso.profesional_id}
              responsables={responsables}
            />
          </Tarjeta>
        </aside>
      </div>
    </div>
  );
}

export default function PaginaCaso(props: PageProps<"/panel/casos/[id]">) {
  return (
    <div className="mx-auto max-w-5xl">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-slate-200/60" />}>
        <Detalle {...props} />
      </Suspense>
    </div>
  );
}
