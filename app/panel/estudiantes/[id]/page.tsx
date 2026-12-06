import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Aviso } from "@/components/ui";
import { exigirRol } from "@/lib/auth";
import { obtenerDetalleSensible, obtenerEstudiante } from "@/lib/datos-estudiantes";
import {
  calcularEdad,
  CURSOS,
  JORNADAS,
  PARENTESCOS,
  TIPOS_DISCAPACIDAD,
  TIPOS_DOCUMENTO,
  VIVE_CON,
  type Contacto,
} from "@/lib/estudiantes";
import { BotonEstado } from "./boton-estado";
import { historialEstudiante } from "@/lib/datos-atenciones";
import { TarjetaAtencion } from "@/app/panel/atenciones/tarjeta-atencion";
import { casosEstudiante } from "@/lib/datos-casos";
import { TarjetaCaso } from "@/app/panel/casos/componentes";
import { derivacionesDe } from "@/lib/datos-derivaciones";
import { TarjetaDerivacion } from "@/app/panel/derivaciones/componentes";
import { citasDe } from "@/lib/datos-citas";
import { FilaCita } from "@/app/panel/agenda/componentes";

export const metadata: Metadata = { title: "Ficha del estudiante" };

const formatoFecha = new Intl.DateTimeFormat("es-EC", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function Tarjeta({ titulo, children, accion }: { titulo: string; children: ReactNode; accion?: ReactNode }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
      <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:px-5">
        <h2 className="font-semibold text-slate-900">{titulo}</h2>
        {accion}
      </header>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

// Par etiqueta/valor; muestra "—" si no hay dato
function Dato({ etiqueta, children, ancho = false }: { etiqueta: string; children?: ReactNode; ancho?: boolean }) {
  const vacio = children === null || children === undefined || children === "";
  return (
    <div className={ancho ? "sm:col-span-2" : ""}>
      <dt className="text-xs font-medium text-slate-500">{etiqueta}</dt>
      <dd className={`mt-0.5 text-sm break-words whitespace-pre-line ${vacio ? "text-slate-400" : "text-slate-900"}`}>{vacio ? "—" : children}</dd>
    </div>
  );
}

function TarjetaContacto({ contacto }: { contacto: Contacto }) {
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      <Dato etiqueta="Nombres completos">{contacto.nombres_completos}</Dato>
      <Dato etiqueta="Parentesco">{PARENTESCOS[contacto.parentesco as keyof typeof PARENTESCOS] ?? contacto.parentesco}</Dato>
      <Dato etiqueta="Teléfono">
        {contacto.telefono && (
          <a href={`tel:${contacto.telefono}`} className="font-medium text-marca-700 hover:underline">
            {contacto.telefono}
          </a>
        )}
      </Dato>
      <Dato etiqueta="Teléfono alterno">
        {contacto.telefono_alterno && (
          <a href={`tel:${contacto.telefono_alterno}`} className="font-medium text-marca-700 hover:underline">
            {contacto.telefono_alterno}
          </a>
        )}
      </Dato>
      <Dato etiqueta="Documento">{contacto.numero_documento}</Dato>
      <Dato etiqueta="Correo">{contacto.correo}</Dato>
      <Dato etiqueta="Dirección" ancho>
        {contacto.direccion}
      </Dato>
    </dl>
  );
}

async function Ficha({ params, searchParams }: PageProps<"/panel/estudiantes/[id]">) {
  const usuario = await exigirRol("coordinadora", "profesional");
  const { id } = await params;
  const { guardado } = await searchParams;
  const estudiante = await obtenerEstudiante(id);
  if (!estudiante) notFound();

  const esCoordinadora = usuario.rol === "coordinadora";
  const casos = await casosEstudiante(id);
  // Datos sensibles: coordinadora, o profesional con un caso activo asignado (RLS lo exige igualmente)
  const tieneCasoActivo = casos.some((c) => c.estado !== "cerrado" && c.profesional_id === usuario.id);
  const [detalle, historial, derivaciones, citas] = await Promise.all([
    esCoordinadora || tieneCasoActivo ? obtenerDetalleSensible(id) : Promise.resolve(null),
    historialEstudiante(id),
    derivacionesDe({ estudianteId: id }),
    citasDe({ estudianteId: id }, 10),
  ]);
  const edad = calcularEdad(estudiante.fecha_nacimiento);
  const nombre = `${estudiante.nombres} ${estudiante.apellidos}`;
  const rel = detalle?.relevantes;

  return (
    <div className="space-y-5">
      <Link href="/panel/estudiantes" className="text-sm font-medium text-marca-700 hover:underline">
        ← Estudiantes
      </Link>

      {guardado === "1" && <Aviso tipo="exito">Ficha guardada correctamente.</Aviso>}

      {/* Encabezado */}
      <div className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:p-5">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-marca-50 text-lg font-semibold text-marca-700" aria-hidden>
          {estudiante.apellidos[0]}
          {estudiante.nombres[0]}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold text-slate-900 sm:text-2xl">
            {estudiante.apellidos} {estudiante.nombres}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-600">
            <span className="font-medium text-slate-800">
              {CURSOS[estudiante.curso]} &quot;{estudiante.paralelo}&quot;
            </span>
            <span aria-hidden>·</span>
            <span>Jornada {JORNADAS[estudiante.jornada].toLowerCase()}</span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${
                estudiante.activo ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-slate-100 text-slate-600 ring-slate-200"
              }`}
            >
              {estudiante.activo ? "Activo" : "Inactivo"}
            </span>
          </p>
        </div>
        {esCoordinadora && (
          <Link
            href={`/panel/estudiantes/${id}/editar`}
            className="inline-flex items-center justify-center rounded-md bg-marca-700 px-4 py-2 text-sm font-medium text-white hover:bg-marca-800"
          >
            Editar ficha
          </Link>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Tarjeta titulo="Datos del estudiante">
          <dl className="grid gap-3 sm:grid-cols-2">
            <Dato etiqueta={TIPOS_DOCUMENTO[estudiante.tipo_documento]}>
              <span className="tabular-nums">{estudiante.numero_documento}</span>
            </Dato>
            <Dato etiqueta="Fecha de nacimiento">
              {estudiante.fecha_nacimiento && `${formatoFecha.format(new Date(estudiante.fecha_nacimiento))}${edad !== null ? ` (${edad} años)` : ""}`}
            </Dato>
            <Dato etiqueta="Curso y paralelo">
              {CURSOS[estudiante.curso]} &quot;{estudiante.paralelo}&quot;
            </Dato>
            <Dato etiqueta="Jornada">{JORNADAS[estudiante.jornada]}</Dato>
          </dl>
        </Tarjeta>

        {detalle ? (
          <Tarjeta titulo="Representante legal">
            {detalle.representante ? <TarjetaContacto contacto={detalle.representante} /> : <p className="text-sm text-slate-500">Sin representante registrado.</p>}
          </Tarjeta>
        ) : (
          <Tarjeta titulo="Información confidencial">
            <p className="text-sm text-slate-600">
              El representante, los contactos y los datos relevantes solo están disponibles para la coordinación del DECE.
              Cuando se le asigne un caso de este estudiante, podrá consultarlos.
            </p>
          </Tarjeta>
        )}
      </div>

      <Tarjeta
        titulo={`Casos (${casos.length})`}
        accion={
          estudiante.activo ? (
            <Link href={`/panel/casos/nuevo?estudiante=${id}`} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
              Abrir caso
            </Link>
          ) : undefined
        }
      >
        {casos.length === 0 ? (
          <p className="text-sm text-slate-500">
            {esCoordinadora ? "Este estudiante no tiene casos registrados." : "No tiene casos asignados de este estudiante."}
          </p>
        ) : (
          <ul className="-mx-4 -my-4 divide-y divide-slate-100 sm:-mx-5 sm:-my-5">
            {casos.map((c) => (
              <li key={c.id}>
                <TarjetaCaso caso={c} mostrarEstudiante={false} />
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>

      <Tarjeta
        titulo="Citas recientes y próximas"
        accion={
          estudiante.activo ? (
            <Link href={`/panel/agenda/nueva?estudiante=${id}`} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
              Agendar cita
            </Link>
          ) : undefined
        }
      >
        {citas.length === 0 ? (
          <p className="text-sm text-slate-500">No hay citas registradas.</p>
        ) : (
          <ul className="-mx-4 -my-4 divide-y divide-slate-100 sm:-mx-5 sm:-my-5">
            {citas.map((c) => (
              <li key={c.id}>
                <FilaCita cita={c} mostrarFecha mostrarProfesional />
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>

      <Tarjeta
        titulo={`Derivaciones (${derivaciones.length})`}
        accion={
          <Link href={`/panel/derivaciones/nueva?estudiante=${id}`} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
            Registrar derivación
          </Link>
        }
      >
        {derivaciones.length === 0 ? (
          <p className="text-sm text-slate-500">
            {esCoordinadora || tieneCasoActivo ? "Este estudiante no tiene derivaciones registradas." : "No hay derivaciones de este estudiante registradas por usted."}
          </p>
        ) : (
          <ul className="-mx-4 -my-4 divide-y divide-slate-100 sm:-mx-5 sm:-my-5">
            {derivaciones.map((d) => (
              <li key={d.id}>
                <TarjetaDerivacion derivacion={d} mostrarEstudiante={false} />
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>

      <Tarjeta
        titulo={`Historial de atenciones (${historial.length})`}
        accion={
          estudiante.activo ? (
            <Link href={`/panel/atenciones/nueva?estudiante=${id}`} className="rounded-md bg-marca-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-marca-800">
              Registrar atención
            </Link>
          ) : undefined
        }
      >
        {historial.length === 0 ? (
          <p className="text-sm text-slate-500">
            {esCoordinadora || tieneCasoActivo ? "Este estudiante aún no tiene atenciones registradas." : "Usted aún no ha registrado atenciones con este estudiante."}
          </p>
        ) : (
          <ol className="-mx-4 -my-4 divide-y divide-slate-100 sm:-mx-5 sm:-my-5">
            {historial.map((a) => (
              <li key={a.id}>
                <TarjetaAtencion atencion={a} mostrarEstudiantes={a.estudiantes.length > 1} />
              </li>
            ))}
          </ol>
        )}
      </Tarjeta>

      {detalle && (
        <>
          <Tarjeta titulo={`Otros contactos (${detalle.contactos.length})`}>
            {detalle.contactos.length === 0 ? (
              <p className="text-sm text-slate-500">No hay contactos adicionales.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {detalle.contactos.map((c, i) => (
                  <div key={i} className="py-4 first:pt-0 last:pb-0">
                    <TarjetaContacto contacto={c} />
                  </div>
                ))}
              </div>
            )}
          </Tarjeta>

          <Tarjeta
            titulo="Datos relevantes"
            accion={<span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200">Confidencial</span>}
          >
            <dl className="grid gap-3 sm:grid-cols-2">
              <Dato etiqueta="Discapacidad">
                {rel?.tiene_discapacidad
                  ? `Sí — ${TIPOS_DISCAPACIDAD[rel.tipo_discapacidad as keyof typeof TIPOS_DISCAPACIDAD] ?? "sin especificar"}${rel.porcentaje_discapacidad ? ` (${rel.porcentaje_discapacidad} %)` : ""}`
                  : "No"}
              </Dato>
              <Dato etiqueta="Vive con">
                {rel?.vive_con && `${VIVE_CON[rel.vive_con as keyof typeof VIVE_CON] ?? rel.vive_con}${rel.vive_con_detalle ? ` — ${rel.vive_con_detalle}` : ""}`}
              </Dato>
              <Dato etiqueta="Enfermedades o condiciones de salud">{rel?.enfermedades}</Dato>
              <Dato etiqueta="Medicación">{rel?.medicacion}</Dato>
              <Dato etiqueta="Observaciones" ancho>
                {rel?.observaciones}
              </Dato>
            </dl>
          </Tarjeta>

          {esCoordinadora && (
            <div className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <p className="text-sm text-slate-600">
                {estudiante.activo
                  ? "Si el estudiante se retiró de la institución, márquelo como inactivo. La ficha no se elimina."
                  : "Este estudiante está inactivo. Puede reactivarlo si vuelve a la institución."}
              </p>
              <BotonEstado id={id} activo={estudiante.activo} nombre={nombre} />
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function PaginaFicha(props: PageProps<"/panel/estudiantes/[id]">) {
  return (
    <div className="mx-auto max-w-5xl">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-slate-200/60" />}>
        <Ficha {...props} />
      </Suspense>
    </div>
  );
}
