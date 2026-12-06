import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { exigirRol } from "@/lib/auth";
import { obtenerFichaParaEditar } from "@/lib/datos-estudiantes";
import { FormularioEstudiante } from "../../formulario-estudiante";

export const metadata: Metadata = { title: "Editar estudiante" };

async function Contenido({ params }: { params: PageProps<"/panel/estudiantes/[id]/editar">["params"] }) {
  await exigirRol("coordinadora");
  const { id } = await params;
  const ficha = await obtenerFichaParaEditar(id);
  if (!ficha) notFound();

  return (
    <>
      <Link href={`/panel/estudiantes/${id}`} className="text-sm font-medium text-marca-700 hover:underline">
        ← Volver a la ficha
      </Link>
      <h1 className="mt-2 mb-5 text-2xl font-semibold text-slate-900">
        Editar: {ficha.estudiante.apellidos} {ficha.estudiante.nombres}
      </h1>
      <FormularioEstudiante id={id} inicial={ficha} />
    </>
  );
}

export default function PaginaEditarEstudiante({ params }: PageProps<"/panel/estudiantes/[id]/editar">) {
  return (
    <div className="mx-auto max-w-4xl">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-slate-200/60" />}>
        <Contenido params={params} />
      </Suspense>
    </div>
  );
}
