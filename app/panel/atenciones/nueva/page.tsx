import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { exigirRol } from "@/lib/auth";
import { estudiantesPorId } from "@/lib/datos-atenciones";
import { obtenerCaso } from "@/lib/datos-casos";
import { hoyEcuador } from "@/lib/atenciones";
import { FormularioAtencion } from "../formulario-atencion";

export const metadata: Metadata = { title: "Registrar atención" };

async function Contenido({ searchParams }: { searchParams: PageProps<"/panel/atenciones/nueva">["searchParams"] }) {
  await exigirRol("coordinadora", "profesional");
  // ?estudiante=<id> precarga al estudiante (desde su ficha); ?caso=<id> vincula a un caso activo
  const { estudiante, caso: casoId } = await searchParams;
  const [precargados, caso] = await Promise.all([
    typeof estudiante === "string" ? estudiantesPorId([estudiante]) : Promise.resolve([]),
    typeof casoId === "string" ? obtenerCaso(casoId) : Promise.resolve(null),
  ]);
  const casoActivo = caso && caso.estado !== "cerrado" ? caso : null;
  const volverA = casoActivo
    ? `/panel/casos/${casoActivo.id}`
    : precargados[0]
      ? `/panel/estudiantes/${precargados[0].id}`
      : "/panel/atenciones";
  const textoVolver = casoActivo ? "Volver al caso" : precargados[0] ? "Volver a la ficha" : "Atenciones";

  return (
    <>
      <Link href={volverA} className="text-sm font-medium text-marca-700 hover:underline">
        ← {textoVolver}
      </Link>
      <h1 className="mt-2 mb-5 text-2xl font-semibold text-slate-900">Registrar atención</h1>
      <FormularioAtencion
        volverA={volverA}
        caso={casoActivo ? { id: casoActivo.id, codigo: casoActivo.codigo } : null}
        inicial={{
          datos: { fecha: hoyEcuador(), tipo: "individual", motivo: "", motivo_detalle: "", asistentes: "", observaciones: "", acuerdos: "" },
          estudiantes: precargados,
        }}
      />
    </>
  );
}

export default function PaginaNuevaAtencion({ searchParams }: PageProps<"/panel/atenciones/nueva">) {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-slate-200/60" />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
