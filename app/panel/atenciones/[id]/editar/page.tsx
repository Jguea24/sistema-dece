import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { exigirRol } from "@/lib/auth";
import { obtenerAtencion } from "@/lib/datos-atenciones";
import { FormularioAtencion } from "../../formulario-atencion";

export const metadata: Metadata = { title: "Editar atención" };

async function Contenido({ params }: { params: PageProps<"/panel/atenciones/[id]/editar">["params"] }) {
  const usuario = await exigirRol("coordinadora", "profesional");
  const { id } = await params;
  const atencion = await obtenerAtencion(id);
  if (!atencion) notFound();
  // Solo quien la registró puede editarla
  if (atencion.registrado_por !== usuario.id) redirect(`/panel/atenciones/${id}`);

  return (
    <>
      <Link href={`/panel/atenciones/${id}`} className="text-sm font-medium text-marca-700 hover:underline">
        ← Volver a la atención
      </Link>
      <h1 className="mt-2 mb-5 text-2xl font-semibold text-slate-900">Editar atención</h1>
      <FormularioAtencion
        id={id}
        volverA={`/panel/atenciones/${id}`}
        caso={atencion.caso_id ? { id: atencion.caso_id, codigo: atencion.caso?.codigo ?? "" } : null}
        inicial={{
          datos: {
            fecha: atencion.fecha,
            tipo: atencion.tipo,
            motivo: atencion.motivo,
            motivo_detalle: atencion.motivo_detalle ?? "",
            asistentes: atencion.asistentes ?? "",
            observaciones: atencion.observaciones,
            acuerdos: atencion.acuerdos ?? "",
          },
          estudiantes: atencion.estudiantes,
        }}
      />
    </>
  );
}

export default function PaginaEditarAtencion({ params }: PageProps<"/panel/atenciones/[id]/editar">) {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-slate-200/60" />}>
        <Contenido params={params} />
      </Suspense>
    </div>
  );
}
