import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { exigirRol } from "@/lib/auth";
import { obtenerReporte } from "@/lib/datos-reportes";
import {
  etiquetaCategoria,
  etiquetaCurso,
  etiquetaInstitucion,
  etiquetaMes,
  etiquetaMotivo,
  etiquetaProtocolo,
  etiquetaTipoAtencion,
  leerPeriodo,
  porcentaje,
  textoPeriodo,
} from "@/lib/reportes";
import { BotonImprimir } from "@/components/boton-imprimir";
import { SelectorPeriodo } from "./selector-periodo";
import { TablaBarras } from "./tabla-barras";

export const metadata: Metadata = { title: "Reportes" };

const formatoGenerado = new Intl.DateTimeFormat("es-EC", { dateStyle: "long", timeStyle: "short", timeZone: "America/Guayaquil" });

function Indicador({ titulo, valor, detalle }: { titulo: string; valor: ReactNode; detalle?: string }) {
  return (
    <div className="break-inside-avoid rounded-lg border border-slate-200 bg-white p-4 shadow-sm print:shadow-none">
      <p className="text-xs font-medium text-slate-500">{titulo}</p>
      <p className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">{valor}</p>
      {detalle && <p className="mt-0.5 text-xs text-slate-500">{detalle}</p>}
    </div>
  );
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/panel/reportes">["searchParams"] }) {
  const usuario = await exigirRol("coordinadora", "profesional");
  const { desde, hasta, periodo } = leerPeriodo(await searchParams);
  const r = await obtenerReporte(desde, hasta);
  const s = r.resumen;
  const citasCerradas = s.citas_atendidas + s.citas_no_asistio;
  const esCoordinadora = usuario.rol === "coordinadora";

  return (
    <div className="space-y-5">
      {/* Encabezado de pantalla */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between print:hidden">
        <header>
          <h1 className="text-2xl font-semibold text-slate-900">Reportes</h1>
          <p className="mt-1 text-sm text-slate-600">
            {esCoordinadora ? "Estadísticas de todo el DECE" : "Estadísticas de su trabajo y de sus casos"}, {textoPeriodo(desde, hasta)}.
          </p>
        </header>
        <div className="flex gap-2">
          <a
            href={`/panel/reportes/excel?desde=${desde}&hasta=${hasta}`}
            className="inline-flex items-center gap-1.5 rounded-md bg-marca-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-marca-800"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-4 w-4" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14" />
            </svg>
            Excel
          </a>
          <BotonImprimir />
        </div>
      </div>

      <SelectorPeriodo key={`${desde}-${hasta}`} periodo={periodo} desde={desde} hasta={hasta} />

      {/* Encabezado del documento impreso / PDF */}
      <div className="hidden border-b border-slate-300 pb-3 print:block">
        <p className="text-sm font-semibold text-slate-700">Unidad Educativa Julio Moreno Espinosa · Departamento de Consejería Estudiantil</p>
        <h1 className="mt-1 text-xl font-semibold text-slate-900">Informe estadístico del DECE</h1>
        <p className="text-sm text-slate-700 first-letter:uppercase">Periodo {textoPeriodo(desde, hasta)}</p>
        <p className="text-xs text-slate-500">
          Generado el {formatoGenerado.format(new Date())} por {usuario.nombres} {usuario.apellidos}
          {!esCoordinadora && " (datos de su trabajo)"}. Datos agregados, sin información personal.
        </p>
      </div>

      {/* Indicadores principales */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 print:grid-cols-3">
        <Indicador titulo="Atenciones" valor={s.atenciones} detalle={`${s.estudiantes_atendidos} estudiantes atendidos`} />
        <Indicador titulo="Casos nuevos" valor={s.casos_nuevos} detalle={`${s.casos_cerrados} cerrados en el periodo`} />
        <Indicador titulo="Casos activos hoy" valor={s.casos_activos_hoy} detalle="Abiertos o en seguimiento" />
        <Indicador titulo="Derivaciones" valor={s.derivaciones} detalle={`${s.derivaciones_pendientes} pendientes de respuesta`} />
        <Indicador titulo="Citas atendidas" valor={s.citas_atendidas} detalle={`${s.citas_no_asistio} no asistieron · ${s.citas_canceladas} canceladas`} />
        <Indicador titulo="Asistencia a citas" valor={porcentaje(s.citas_atendidas, citasCerradas)} detalle={s.citas_sin_actualizar ? `${s.citas_sin_actualizar} citas sin actualizar` : "Atendidas / (atendidas + no asistió)"} />
      </div>

      <TablaBarras
        titulo="Por mes"
        descripcion="Atenciones registradas por mes; a la derecha, casos nuevos, derivaciones y citas atendidas."
        filas={r.por_mes}
        etiqueta={(f) => etiquetaMes(f.mes)}
        barra={{ titulo: "Atenciones", valor: (f) => f.atenciones }}
        extras={[
          { titulo: "Casos nuevos", valor: (f) => f.casos_nuevos },
          { titulo: "Derivaciones", valor: (f) => f.derivaciones },
          { titulo: "Citas atendidas", valor: (f) => f.citas_atendidas },
        ]}
      />

      <TablaBarras
        titulo="Por curso"
        descripcion="Una atención grupal con estudiantes de varios cursos cuenta en cada curso; por eso el total puede superar al de atenciones."
        filas={r.por_curso}
        etiqueta={(f) => etiquetaCurso(f.curso)}
        barra={{ titulo: "Atenciones", valor: (f) => f.atenciones }}
        extras={[
          { titulo: "Estudiantes", valor: (f) => f.estudiantes },
          { titulo: "Casos nuevos", valor: (f) => f.casos_nuevos },
        ]}
      />

      <TablaBarras
        titulo="Casos por tipo"
        descripcion="Casos abiertos y cerrados en el periodo, y casos activos a la fecha."
        filas={r.casos_por_categoria}
        etiqueta={(f) => etiquetaCategoria(f.clave)}
        barra={{ titulo: "Casos nuevos", valor: (f) => f.nuevos }}
        extras={[
          { titulo: "Cerrados", valor: (f) => f.cerrados },
          { titulo: "Activos hoy", valor: (f) => f.activos_hoy },
        ]}
        vacio="No hay casos en el periodo."
      />

      <div className="grid gap-5 lg:grid-cols-2 print:grid-cols-2">
        <TablaBarras titulo="Atenciones por motivo" filas={r.atenciones_por_motivo} etiqueta={(f) => etiquetaMotivo(f.clave)} barra={{ titulo: "Atenciones", valor: (f) => f.total }} />
        <TablaBarras titulo="Atenciones por tipo" filas={r.atenciones_por_tipo} etiqueta={(f) => etiquetaTipoAtencion(f.clave)} barra={{ titulo: "Atenciones", valor: (f) => f.total }} />
      </div>

      <TablaBarras
        titulo="Derivaciones por institución"
        filas={r.derivaciones_por_institucion}
        etiqueta={(f) => etiquetaInstitucion(f.clave)}
        barra={{ titulo: "Derivaciones", valor: (f) => f.total }}
        extras={[
          { titulo: "Respondidas", valor: (f) => f.respondidas },
          { titulo: "Pendientes", valor: (f) => f.pendientes },
          { titulo: "Sin respuesta", valor: (f) => f.sin_respuesta },
        ]}
        vacio="No hay derivaciones en el periodo."
      />

      <TablaBarras
        titulo="Derivaciones por protocolo aplicado"
        filas={r.derivaciones_por_protocolo}
        etiqueta={(f) => etiquetaProtocolo(f.clave)}
        barra={{ titulo: "Derivaciones", valor: (f) => f.total }}
        vacio="No hay derivaciones en el periodo."
      />
    </div>
  );
}

export default function PaginaReportes({ searchParams }: PageProps<"/panel/reportes">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-slate-200/60" />}>
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}
