import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { exigirRol } from "@/lib/auth";
import { hoyEcuador } from "@/lib/atenciones";
import { estudiantesPorId } from "@/lib/datos-atenciones";
import { listarResponsables } from "@/lib/datos-casos";
import { casosActivosEstudiante } from "@/lib/datos-derivaciones";
import { FormularioCita } from "../formulario-cita";

export const metadata: Metadata = { title: "Agendar cita" };

async function Contenido({ searchParams }: { searchParams: PageProps<"/panel/agenda/nueva">["searchParams"] }) {
  const usuario = await exigirRol("coordinadora", "profesional");
  // ?fecha=AAAA-MM-DD, ?estudiante=<id>, ?caso=<id>, ?tipo=representante
  const { fecha, estudiante, caso, tipo } = await searchParams;
  const [precargados, responsables] = await Promise.all([
    typeof estudiante === "string" ? estudiantesPorId([estudiante]) : Promise.resolve([]),
    usuario.rol === "coordinadora" ? listarResponsables() : Promise.resolve(undefined),
  ]);
  const casos = precargados[0] ? await casosActivosEstudiante(precargados[0].id) : [];
  const casoInicial = typeof caso === "string" && casos.some((c) => c.id === caso) ? caso : "";
  const hoy = hoyEcuador();
  const fechaInicial = typeof fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(fecha) && fecha >= hoy ? fecha : hoy;
  const volverA = casoInicial
    ? `/panel/casos/${casoInicial}`
    : precargados[0]
      ? `/panel/estudiantes/${precargados[0].id}`
      : `/panel/agenda?dia=${fechaInicial}`;

  return (
    <>
      <Link href={volverA} className="text-sm font-medium text-marca-700 hover:underline">
        ← {casoInicial ? "Volver al caso" : precargados[0] ? "Volver a la ficha" : "Agenda"}
      </Link>
      <h1 className="mt-2 mb-5 text-2xl font-semibold text-slate-900">Agendar cita</h1>
      <FormularioCita
        volverA={volverA}
        estudianteInicial={precargados[0]}
        casosIniciales={casos}
        casoInicial={casoInicial}
        responsables={responsables}
        inicial={{
          fecha: fechaInicial,
          hora_inicio: "08:00",
          hora_fin: "08:45",
          tipo: tipo === "representante" || tipo === "otra" ? tipo : "estudiante",
          profesional_id: usuario.id,
          asunto: "",
          participantes: "",
          lugar: "Oficina DECE",
          notas: "",
        }}
      />
    </>
  );
}

export default function PaginaNuevaCita({ searchParams }: PageProps<"/panel/agenda/nueva">) {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-slate-200/60" />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
