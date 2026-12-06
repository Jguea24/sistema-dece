import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { exigirRol } from "@/lib/auth";
import { obtenerDerivacion } from "@/lib/datos-derivaciones";
import { FormularioDerivacion } from "../../formulario-derivacion";

export const metadata: Metadata = { title: "Editar derivación" };

async function Contenido({ params }: { params: PageProps<"/panel/derivaciones/[id]/editar">["params"] }) {
  const usuario = await exigirRol("coordinadora", "profesional");
  const { id } = await params;
  const d = await obtenerDerivacion(id);
  if (!d) notFound();
  const puedeEditar = usuario.rol === "coordinadora" || d.registrado_por === usuario.id || d.caso?.profesional_id === usuario.id;
  if (!puedeEditar) redirect(`/panel/derivaciones/${id}`);

  return (
    <>
      <Link href={`/panel/derivaciones/${id}`} className="text-sm font-medium text-marca-700 hover:underline">
        ← Volver a la derivación
      </Link>
      <h1 className="mt-2 mb-5 text-2xl font-semibold text-slate-900">Editar derivación</h1>
      <FormularioDerivacion
        id={id}
        volverA={`/panel/derivaciones/${id}`}
        estudianteInicial={d.estudiante ?? undefined}
        casoInicial={d.caso?.id ?? ""}
        casosIniciales={d.caso ? [{ id: d.caso.id, codigo: d.caso.codigo, categoria: "" }] : []}
        inicial={{
          institucion: d.institucion,
          institucion_detalle: d.institucion_detalle ?? "",
          protocolo: d.protocolo ?? "",
          fecha_derivacion: d.fecha_derivacion,
          medio: d.medio,
          numero_oficio: d.numero_oficio ?? "",
          motivo: d.motivo,
        }}
      />
    </>
  );
}

export default function PaginaEditarDerivacion({ params }: PageProps<"/panel/derivaciones/[id]/editar">) {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-slate-200/60" />}>
        <Contenido params={params} />
      </Suspense>
    </div>
  );
}
