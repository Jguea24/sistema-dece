// Exporta el reporte estadístico a Excel (.xlsx). Solo coordinadora y profesional;
// los datos salen de la misma función de la base (con RLS) que la pantalla.
import ExcelJS from "exceljs";
import type { NextRequest } from "next/server";
import { leerSesion } from "@/lib/auth";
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
  textoPeriodo,
} from "@/lib/reportes";

const AZUL = "FF0B2852";

/** Agrega una hoja con título, encabezados y filas (con fila de total opcional). */
function agregarHoja(
  libro: ExcelJS.Workbook,
  nombre: string,
  titulo: string,
  subtitulo: string,
  encabezados: string[],
  filas: (string | number)[][],
  conTotal = true,
) {
  const hoja = libro.addWorksheet(nombre, { views: [{ state: "frozen", ySplit: 4 }] });
  hoja.addRow([titulo]).font = { bold: true, size: 13, color: { argb: AZUL } };
  hoja.addRow([subtitulo]).font = { italic: true, size: 10, color: { argb: "FF475569" } };
  hoja.addRow([]);

  const cabecera = hoja.addRow(encabezados);
  cabecera.eachCell((c) => {
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: AZUL } };
    c.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  });

  for (const f of filas) hoja.addRow(f);
  if (filas.length === 0) hoja.addRow(["Sin datos en el periodo"]).font = { italic: true, color: { argb: "FF64748B" } };

  if (conTotal && filas.length > 1) {
    const totales = encabezados.map((_, i) => (i === 0 ? "Total" : filas.reduce((s, f) => s + (typeof f[i] === "number" ? (f[i] as number) : 0), 0)));
    const filaTotal = hoja.addRow(totales);
    filaTotal.font = { bold: true };
    filaTotal.eachCell((c) => (c.border = { top: { style: "thin", color: { argb: "FF94A3B8" } } }));
  }

  hoja.columns.forEach((col, i) => (col.width = i === 0 ? 42 : 16));
  return hoja;
}

export async function GET(request: NextRequest) {
  const sesion = await leerSesion();
  if (sesion.estado !== "ok" || (sesion.usuario.rol !== "coordinadora" && sesion.usuario.rol !== "profesional")) {
    return new Response("No autorizado", { status: 403 });
  }

  const { desde, hasta } = leerPeriodo(Object.fromEntries(request.nextUrl.searchParams));
  let r;
  try {
    r = await obtenerReporte(desde, hasta);
  } catch {
    return new Response("No se pudo generar el reporte.", { status: 500 });
  }

  const u = sesion.usuario;
  const alcance = u.rol === "coordinadora" ? "Todo el DECE" : `Datos de ${u.nombres} ${u.apellidos}`;
  const sub = `U. E. Julio Moreno Espinosa · DECE · Periodo ${textoPeriodo(desde, hasta)} · ${alcance}`;
  const s = r.resumen;

  const libro = new ExcelJS.Workbook();
  libro.creator = "Sistema DECE";
  libro.created = new Date();

  const resumen = agregarHoja(
    libro,
    "Resumen",
    "Informe estadístico del DECE",
    sub,
    ["Indicador", "Valor"],
    [
      ["Atenciones registradas", s.atenciones],
      ["Estudiantes atendidos (distintos)", s.estudiantes_atendidos],
      ["Casos abiertos en el periodo", s.casos_nuevos],
      ["Casos cerrados en el periodo", s.casos_cerrados],
      ["Casos activos a la fecha", s.casos_activos_hoy],
      ["Derivaciones realizadas", s.derivaciones],
      ["Derivaciones pendientes de respuesta", s.derivaciones_pendientes],
      ["Citas atendidas", s.citas_atendidas],
      ["Citas: no asistió", s.citas_no_asistio],
      ["Citas canceladas", s.citas_canceladas],
      ["Citas pasadas sin actualizar", s.citas_sin_actualizar],
    ],
    false,
  );
  resumen.addRow([]);
  resumen.addRow(["Datos agregados, sin información personal de los estudiantes."]).font = { italic: true, size: 9, color: { argb: "FF64748B" } };

  agregarHoja(
    libro,
    "Por mes",
    "Actividad por mes",
    sub,
    ["Mes", "Atenciones", "Casos nuevos", "Derivaciones", "Citas atendidas"],
    r.por_mes.map((f) => [etiquetaMes(f.mes, true), f.atenciones, f.casos_nuevos, f.derivaciones, f.citas_atendidas]),
  );
  agregarHoja(
    libro,
    "Por curso",
    "Actividad por curso",
    `${sub} · Una atención grupal con varios cursos cuenta en cada curso.`,
    ["Curso", "Atenciones", "Estudiantes atendidos", "Casos nuevos"],
    r.por_curso.map((f) => [etiquetaCurso(f.curso), f.atenciones, f.estudiantes, f.casos_nuevos]),
  );
  agregarHoja(
    libro,
    "Casos por tipo",
    "Casos por tipo",
    sub,
    ["Tipo de caso", "Abiertos en el periodo", "Cerrados en el periodo", "Activos a la fecha"],
    r.casos_por_categoria.map((f) => [etiquetaCategoria(f.clave), f.nuevos, f.cerrados, f.activos_hoy]),
  );
  agregarHoja(
    libro,
    "Atenciones",
    "Atenciones por motivo y por tipo",
    sub,
    ["Motivo", "Atenciones"],
    r.atenciones_por_motivo.map((f) => [etiquetaMotivo(f.clave), f.total]),
  ).addRows([[], ["Tipo de atención", "Atenciones"], ...r.atenciones_por_tipo.map((f) => [etiquetaTipoAtencion(f.clave), f.total])]);
  agregarHoja(
    libro,
    "Derivaciones",
    "Derivaciones por institución",
    sub,
    ["Institución", "Total", "Respondidas", "Pendientes", "Sin respuesta"],
    r.derivaciones_por_institucion.map((f) => [etiquetaInstitucion(f.clave), f.total, f.respondidas, f.pendientes, f.sin_respuesta]),
  ).addRows([[], ["Protocolo aplicado", "Derivaciones"], ...r.derivaciones_por_protocolo.map((f) => [etiquetaProtocolo(f.clave), f.total])]);

  const buffer = await libro.xlsx.writeBuffer();
  const archivo = `reporte-dece_${desde}_${hasta}.xlsx`;
  return new Response(buffer as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${archivo}"`,
      "Cache-Control": "no-store",
    },
  });
}
