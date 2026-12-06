import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { exigirRol } from "@/lib/auth";
import { obtenerCita } from "@/lib/datos-citas";
import { listarResponsables } from "@/lib/datos-casos";
import { hora } from "@/lib/citas";
import { FormularioCita } from "../../formulario-cita";

export const metadata: Metadata = { title: "Reprogramar cita" };

async function Contenido({ params }: { params: PageProps<"/panel/agenda/[id]/editar">["params"] }) {
  const usuario = await exigirRol("coordinadora", "profesional");
  const { id } = await params;
  const c = await obtenerCita(id);
  if (!c) notFound();
  // Solo la coordinadora o el dueño de la agenda, y solo citas pendientes
  if ((usuario.rol !== "coordinadora" && c.profesional_id !== usuario.id) || c.estado !== "pendiente") redirect(`/panel/agenda/${id}`);
  const responsables = usuario.rol === "coordinadora" ? await listarResponsables() : undefined;

  return (
    <>
      <Link href={`/panel/agenda/${id}`} className="text-sm font-medium text-marca-700 hover:underline">
        ← Volver a la cita
      </Link>
      <h1 className="mt-2 mb-5 text-2xl font-semibold text-slate-900">Reprogramar cita</h1>
      <FormularioCita
        id={id}
        volverA={`/panel/agenda/${id}`}
        estudianteInicial={c.estudiante ?? undefined}
        casoInicial={c.caso?.id ?? ""}
        casosIniciales={c.caso ? [{ id: c.caso.id, codigo: c.caso.codigo, categoria: "" }] : []}
        responsables={responsables}
        inicial={{
          fecha: c.fecha,
          hora_inicio: hora(c.hora_inicio),
          hora_fin: hora(c.hora_fin),
          tipo: c.tipo,
          profesional_id: c.profesional_id,
          asunto: c.asunto,
          participantes: c.participantes ?? "",
          lugar: c.lugar ?? "",
          notas: c.notas ?? "",
        }}
      />
    </>
  );
}

export default function PaginaEditarCita({ params }: PageProps<"/panel/agenda/[id]/editar">) {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-slate-200/60" />}>
        <Contenido params={params} />
      </Suspense>
    </div>
  );
}
