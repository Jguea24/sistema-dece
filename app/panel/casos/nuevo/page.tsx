import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { exigirRol } from "@/lib/auth";
import { estudiantesPorId } from "@/lib/datos-atenciones";
import { listarResponsables } from "@/lib/datos-casos";
import { FormularioCaso } from "../formulario-caso";

export const metadata: Metadata = { title: "Abrir caso" };

async function Contenido({ searchParams }: { searchParams: PageProps<"/panel/casos/nuevo">["searchParams"] }) {
  const usuario = await exigirRol("coordinadora", "profesional");
  // ?estudiante=<id> precarga al estudiante (desde su ficha)
  const { estudiante } = await searchParams;
  const [precargados, responsables] = await Promise.all([
    typeof estudiante === "string" ? estudiantesPorId([estudiante]) : Promise.resolve([]),
    usuario.rol === "coordinadora" ? listarResponsables() : Promise.resolve(undefined),
  ]);
  const volverA = precargados[0] ? `/panel/estudiantes/${precargados[0].id}` : "/panel/casos";

  return (
    <>
      <Link href={volverA} className="text-sm font-medium text-marca-700 hover:underline">
        ← {precargados[0] ? "Volver a la ficha" : "Casos"}
      </Link>
      <h1 className="mt-2 mb-5 text-2xl font-semibold text-slate-900">Abrir caso</h1>
      <FormularioCaso estudianteInicial={precargados[0]} responsables={responsables} usuarioId={usuario.id} volverA={volverA} />
    </>
  );
}

export default function PaginaNuevoCaso({ searchParams }: PageProps<"/panel/casos/nuevo">) {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-slate-200/60" />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
