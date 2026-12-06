import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { exigirRol } from "@/lib/auth";
import { hoyEcuador, fechaLarga } from "@/lib/atenciones";
import { citaVencida, DIAS_SEMANA, diasCalendario, hora, mesDe, mesVecino, nombreMes, type Cita } from "@/lib/citas";
import { citasEnRango } from "@/lib/datos-citas";
import { listarResponsables } from "@/lib/datos-casos";
import { esUuid } from "@/lib/validacion";
import { BORDE_TIPO, FilaCita, tituloCita } from "./componentes";
import { SelectorProfesional } from "./selector-profesional";

export const metadata: Metadata = { title: "Agenda" };

const MES = /^\d{4}-(0[1-9]|1[0-2])$/;
const DIA = /^\d{4}-\d{2}-\d{2}$/;

async function Contenido({ searchParams }: { searchParams: PageProps<"/panel/agenda">["searchParams"] }) {
  const usuario = await exigirRol("coordinadora", "profesional");
  const esCoordinadora = usuario.rol === "coordinadora";
  const p = await searchParams;
  const uno = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

  // Día y mes seleccionados (por defecto hoy, en hora de Ecuador)
  const hoy = hoyEcuador();
  const diaParam = uno(p.dia);
  const mes = MES.test(uno(p.mes)) ? uno(p.mes) : DIA.test(diaParam) ? mesDe(diaParam) : mesDe(hoy);
  const dia = DIA.test(diaParam) && mesDe(diaParam) === mes ? diaParam : mesDe(hoy) === mes ? hoy : `${mes}-01`;
  const profesional = esCoordinadora && esUuid(uno(p.profesional)) ? uno(p.profesional) : "";

  const dias = diasCalendario(mes);
  const [citas, responsables] = await Promise.all([
    citasEnRango(dias[0], dias[dias.length - 1], profesional || undefined),
    esCoordinadora ? listarResponsables() : Promise.resolve([]),
  ]);

  const porDia = new Map<string, Cita[]>();
  for (const c of citas) porDia.set(c.fecha, [...(porDia.get(c.fecha) ?? []), c]);
  const delDia = porDia.get(dia) ?? [];
  const porActualizar = citas.filter((c) => citaVencida(c) && mesDe(c.fecha) === mes).length;

  const url = (cambios: Record<string, string>) => {
    const q = new URLSearchParams({ mes, dia, ...(profesional ? { profesional } : {}), ...cambios });
    return `/panel/agenda?${q}`;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <header>
          <h1 className="text-2xl font-semibold text-slate-900">Agenda</h1>
          <p className="mt-1 text-sm text-slate-600">Citas con estudiantes y reuniones con representantes.</p>
        </header>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {esCoordinadora && <SelectorProfesional responsables={responsables} actual={profesional} usuarioId={usuario.id} />}
          <Link
            href={`/panel/agenda/nueva?fecha=${dia >= hoy ? dia : hoy}`}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-marca-700 px-4 py-2 text-sm font-medium text-white hover:bg-marca-800"
          >
            <span aria-hidden>+</span> Agendar cita
          </Link>
        </div>
      </div>

      {porActualizar > 0 && (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Hay {porActualizar} cita{porActualizar === 1 ? "" : "s"} pasada{porActualizar === 1 ? "" : "s"} en este mes sin marcar como atendida o no asistió.
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_22rem]">
        {/* Calendario mensual */}
        <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm" aria-label={`Calendario de ${nombreMes(mes)}`}>
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2.5 sm:px-4">
            <Link href={url({ mes: mesVecino(mes, -1), dia: `${mesVecino(mes, -1)}-01` })} className="rounded-md p-2 text-slate-600 hover:bg-slate-100" aria-label="Mes anterior">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" d="m15 18-6-6 6-6" />
              </svg>
            </Link>
            <div className="flex items-center gap-2">
              <h2 className="font-semibold text-slate-900 first-letter:uppercase">{nombreMes(mes)}</h2>
              {mes !== mesDe(hoy) && (
                <Link href={url({ mes: mesDe(hoy), dia: hoy })} className="rounded-md border border-slate-300 px-2 py-0.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                  Hoy
                </Link>
              )}
            </div>
            <Link href={url({ mes: mesVecino(mes, 1), dia: `${mesVecino(mes, 1)}-01` })} className="rounded-md p-2 text-slate-600 hover:bg-slate-100" aria-label="Mes siguiente">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" d="m9 18 6-6-6-6" />
              </svg>
            </Link>
          </div>

          <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50 text-center text-xs font-medium text-slate-500">
            {DIAS_SEMANA.map((d) => (
              <div key={d} className="py-2">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {dias.map((d) => {
              const lista = (porDia.get(d) ?? []).filter((c) => c.estado !== "cancelada");
              const fuera = mesDe(d) !== mes;
              const seleccionado = d === dia;
              const esHoy = d === hoy;
              return (
                <Link
                  key={d}
                  href={url({ mes: mesDe(d), dia: d })}
                  aria-label={`${fechaLarga(d)}${lista.length ? `, ${lista.length} cita${lista.length === 1 ? "" : "s"}` : ""}`}
                  aria-current={seleccionado ? "date" : undefined}
                  className={`min-h-14 border-r border-b border-slate-100 p-1 transition-colors sm:min-h-24 sm:p-1.5 [&:nth-child(7n)]:border-r-0 ${
                    seleccionado ? "bg-marca-50 ring-2 ring-marca-600 ring-inset" : "hover:bg-slate-50"
                  } ${fuera ? "bg-slate-50/60" : ""}`}
                >
                  <span
                    className={`inline-grid h-6 w-6 place-items-center rounded-full text-xs font-semibold tabular-nums ${
                      esHoy ? "bg-marca-700 text-white" : fuera ? "text-slate-400" : "text-slate-800"
                    }`}
                  >
                    {Number(d.slice(8))}
                  </span>
                  {/* Celular: puntos. Pantallas grandes: primeras citas del día */}
                  {lista.length > 0 && (
                    <>
                      <span className="mt-1 flex flex-wrap justify-center gap-0.5 sm:hidden" aria-hidden>
                        {lista.slice(0, 4).map((c) => (
                          <span key={c.id} className={`h-1.5 w-1.5 rounded-full ${c.tipo === "representante" ? "bg-violet-500" : c.tipo === "otra" ? "bg-slate-400" : "bg-marca-600"}`} />
                        ))}
                      </span>
                      <span className="mt-1 hidden space-y-0.5 sm:block" aria-hidden>
                        {lista.slice(0, 3).map((c) => (
                          <span key={c.id} className={`block truncate rounded-sm border-l-2 bg-white px-1 text-[11px] leading-4 text-slate-700 ${BORDE_TIPO[c.tipo]}`}>
                            {hora(c.hora_inicio)} {tituloCita(c)}
                          </span>
                        ))}
                        {lista.length > 3 && <span className="block px-1 text-[11px] text-slate-500">+{lista.length - 3} más</span>}
                      </span>
                    </>
                  )}
                </Link>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-100 px-4 py-2 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-marca-600" aria-hidden /> Estudiante
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-violet-500" aria-hidden /> Representante
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-slate-400" aria-hidden /> Otra reunión
            </span>
          </div>
        </section>

        {/* Citas del día seleccionado */}
        <section className="h-fit overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm" aria-labelledby="titulo-dia">
          <header className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 sm:px-5">
            <h2 id="titulo-dia" className="font-semibold text-slate-900 first-letter:uppercase">
              {dia === hoy ? "Hoy" : fechaLarga(dia)}
            </h2>
            {dia >= hoy && (
              <Link href={`/panel/agenda/nueva?fecha=${dia}`} className="text-sm font-medium text-marca-700 hover:underline">
                + Agendar
              </Link>
            )}
          </header>
          {delDia.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-500">No hay citas este día.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {delDia.map((c) => (
                <li key={c.id}>
                  <FilaCita cita={c} mostrarProfesional={esCoordinadora && !profesional} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

export default function PaginaAgenda({ searchParams }: PageProps<"/panel/agenda">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-slate-200/60" />}>
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}
