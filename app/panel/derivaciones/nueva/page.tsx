import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { exigirRol } from "@/lib/auth";
import { estudiantesPorId } from "@/lib/datos-atenciones";
import { casosActivosEstudiante } from "@/lib/datos-derivaciones";
import { FormularioDerivacion } from "../formulario-derivacion";

export const metadata: Metadata = { title: "Registrar derivación" };

async function Contenido({ searchParams }: { searchParams: PageProps<"/panel/derivaciones/nueva">["searchParams"] }) {
  await exigirRol("coordinadora", "profesional");
  // ?estudiante=<id> precarga al estudiante; ?caso=<id> preselecciona el caso
  const { estudiante, caso } = await searchParams;
  const precargados = typeof estudiante === "string" ? await estudiantesPorId([estudiante]) : [];
  const casos = precargados[0] ? await casosActivosEstudiante(precargados[0].id) : [];
  const casoInicial = typeof caso === "string" && casos.some((c) => c.id === caso) ? caso : "";
  const volverA = casoInicial ? `/panel/casos/${casoInicial}` : precargados[0] ? `/panel/estudiantes/${precargados[0].id}` : "/panel/derivaciones";

  return (
    <>
      <Link href={volverA} className="text-sm font-medium text-marca-700 hover:underline">
        ← {casoInicial ? "Volver al caso" : precargados[0] ? "Volver a la ficha" : "Derivaciones"}
      </Link>
      <h1 className="mt-2 mb-5 text-2xl font-semibold text-slate-900">Registrar derivación</h1>
      <FormularioDerivacion estudianteInicial={precargados[0]} casosIniciales={casos} casoInicial={casoInicial} volverA={volverA} />
    </>
  );
}

export default function PaginaNuevaDerivacion({ searchParams }: PageProps<"/panel/derivaciones/nueva">) {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-slate-200/60" />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
