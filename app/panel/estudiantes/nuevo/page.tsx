import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { exigirRol } from "@/lib/auth";
import { FormularioEstudiante } from "../formulario-estudiante";

export const metadata: Metadata = { title: "Nuevo estudiante" };

async function Contenido() {
  // Solo la coordinadora registra estudiantes
  await exigirRol("coordinadora");
  return <FormularioEstudiante />;
}

export default function PaginaNuevoEstudiante() {
  return (
    <div className="mx-auto max-w-4xl">
      <Link href="/panel/estudiantes" className="text-sm font-medium text-marca-700 hover:underline">
        ← Estudiantes
      </Link>
      <h1 className="mt-2 mb-5 text-2xl font-semibold text-slate-900">Nuevo estudiante</h1>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-slate-200/60" />}>
        <Contenido />
      </Suspense>
    </div>
  );
}
