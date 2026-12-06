import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Aviso } from "@/components/ui";
import { exigirRol } from "@/lib/auth";
import { obtenerDerivacion } from "@/lib/datos-derivaciones";
import { fechaLarga } from "@/lib/atenciones";
import { diasDesde, MEDIOS, nombreInstitucion, PROTOCOLOS } from "@/lib/derivaciones";
import { CURSOS, type Curso } from "@/lib/estudiantes";
import { EtiquetaEstadoDerivacion } from "../componentes";
import { FormularioRespuesta } from "./formulario-respuesta";
import { BotonImprimir } from "@/components/boton-imprimir";

export const metadata: Metadata = { title: "Derivación" };

const formatoMarca = new Intl.DateTimeFormat("es-EC", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Guayaquil" });

function Dato({ etiqueta, children, ancho = false }: { etiqueta: string; children?: ReactNode; ancho?: boolean }) {
  const vacio = children === null || children === undefined || children === "";
  return (
    <div className={ancho ? "sm:col-span-2" : ""}>
      <dt className="text-xs font-medium text-slate-500">{etiqueta}</dt>
      <dd className={`mt-0.5 text-sm break-words whitespace-pre-line ${vacio ? "text-slate-400" : "text-slate-900"}`}>{vacio ? "—" : children}</dd>
    </div>
  );
}

async function Detalle({ params, searchParams }: PageProps<"/panel/derivaciones/[id]">) {
  const usuario = await exigirRol("coordinadora", "profesional");
  const { id } = await params;
  const { guardado } = await searchParams;
  const d = await obtenerDerivacion(id);
  if (!d) notFound();

  // Mismo criterio que la política de actualización de la base
  const puedeEditar = usuario.rol === "coordinadora" || d.registrado_por === usuario.id || d.caso?.profesional_id === usuario.id;
  const e = d.estudiante;
  const dias = d.estado === "pendiente" ? diasDesde(d.fecha_derivacion) : 0;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Link href="/panel/derivaciones" className="text-sm font-medium text-marca-700 hover:underline">
          ← Derivaciones
        </Link>
        <BotonImprimir />
      </div>
      {guardado === "1" && (
        <div className="print:hidden">
          <Aviso tipo="exito">Derivación guardada correctamente.</Aviso>
        </div>
      )}

      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5 print:border-0 print:p-0 print:shadow-none">
        <p className="hidden text-sm font-semibold text-slate-700 print:block">Unidad Educativa Julio Moreno Espinosa · DECE — Registro de derivación</p>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <EtiquetaEstadoDerivacion estado={d.estado} />
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200">Confidencial</span>
              {d.caso && (
                <Link href={`/panel/casos/${d.caso.id}`} className="rounded-full bg-marca-50 px-2 py-0.5 text-xs font-medium text-marca-800 ring-1 ring-marca-100 hover:bg-marca-100">
                  Caso {d.caso.codigo}
                </Link>
              )}
            </div>
            <h1 className="mt-2 text-xl font-semibold text-slate-900 sm:text-2xl">{nombreInstitucion(d)}</h1>
            <p className="mt-1 text-sm text-slate-600 first-letter:uppercase">
              {fechaLarga(d.fecha_derivacion)}
              {dias > 0 && <span className={dias > 15 ? "font-medium text-red-700" : ""}> · {dias} día{dias === 1 ? "" : "s"} sin respuesta</span>}
            </p>
          </div>
          {puedeEditar && (
            <Link
              href={`/panel/derivaciones/${id}/editar`}
              className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 print:hidden"
            >
              Editar
            </Link>
          )}
        </div>

        <dl className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
          <Dato etiqueta="Estudiante">
            {e && (
              <Link href={`/panel/estudiantes/${e.id}`} className="font-medium text-marca-800 hover:underline">
                {e.apellidos} {e.nombres} · {CURSOS[e.curso as Curso] ?? e.curso} &quot;{e.paralelo}&quot;
              </Link>
            )}
          </Dato>
          <Dato etiqueta="Protocolo aplicado">{d.protocolo ? PROTOCOLOS[d.protocolo] : null}</Dato>
          <Dato etiqueta="Medio">{MEDIOS[d.medio]}</Dato>
          <Dato etiqueta="N.º de oficio o referencia">{d.numero_oficio}</Dato>
          <Dato etiqueta="Motivo de la derivación" ancho>
            {d.motivo}
          </Dato>
          {d.estado !== "pendiente" && (
            <>
              <Dato etiqueta={d.estado === "respondida" ? "Fecha de la respuesta" : "Fecha de la última gestión"}>
                {d.fecha_respuesta && fechaLarga(d.fecha_respuesta)}
              </Dato>
              <div />
              <Dato etiqueta={d.estado === "respondida" ? "Respuesta de la institución" : "Gestiones realizadas sin respuesta"} ancho>
                {d.respuesta}
              </Dato>
            </>
          )}
        </dl>
      </div>

      {puedeEditar && (
        <section className="rounded-lg border border-slate-200 bg-white shadow-sm print:hidden">
          <h2 className="border-b border-slate-100 px-4 py-3 font-semibold text-slate-900 sm:px-5">
            {d.estado === "pendiente" ? "Registrar respuesta" : "Actualizar respuesta"}
          </h2>
          <div className="p-4 sm:p-5">
            <FormularioRespuesta
              key={d.updated_at}
              id={d.id}
              fechaDerivacion={d.fecha_derivacion}
              inicial={{ estado: d.estado, fecha_respuesta: d.fecha_respuesta ?? "", respuesta: d.respuesta ?? "" }}
            />
          </div>
        </section>
      )}

      <p className="text-xs text-slate-500">
        Registrada por {d.autor ? `${d.autor.nombres} ${d.autor.apellidos}` : "—"} el {formatoMarca.format(new Date(d.created_at))}
        {d.updated_at !== d.created_at && ` · Última modificación: ${formatoMarca.format(new Date(d.updated_at))}`}
      </p>
    </div>
  );
}

export default function PaginaDerivacion(props: PageProps<"/panel/derivaciones/[id]">) {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-slate-200/60" />}>
        <Detalle {...props} />
      </Suspense>
    </div>
  );
}
