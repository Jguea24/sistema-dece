import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { obtenerUsuarioActual } from "@/lib/auth";
import { datosInicio } from "@/lib/datos-inicio";
import { fechaCorta, fechaLarga } from "@/lib/atenciones";
import { CATEGORIAS } from "@/lib/casos";
import { hora, TIPOS_CITA, type Cita } from "@/lib/citas";
import { diasDesde, nombreInstitucion } from "@/lib/derivaciones";
import { CURSOS, type Curso } from "@/lib/estudiantes";
import { nombrePropio } from "@/lib/texto";
import { NOMBRE_ROL } from "@/lib/tipos";
import { EtiquetaEstadoCita, tituloCita } from "./agenda/componentes";
import { EtiquetaPrioridad } from "./casos/componentes";

export const metadata: Metadata = { title: "Inicio" };

const PX_POR_MINUTO = 1.2; // 72 px por hora en la línea del día
const COLOR_TIPO = { estudiante: "bg-marca-600", representante: "bg-violet-500", otra: "bg-slate-400" } as const;
const FONDO_TIPO = { estudiante: "border-l-marca-600", representante: "border-l-violet-500", otra: "border-l-slate-400" } as const;

const minutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));

/* ---------- Piezas ---------- */
// Color de cada tipo de dato (ícono, borde superior y fondo suave)
const TONOS = {
  celeste: { icono: "bg-sky-100 text-sky-700", borde: "border-t-sky-500", vacio: "bg-sky-50 text-sky-600" },
  azul: { icono: "bg-marca-100 text-marca-700", borde: "border-t-marca-600", vacio: "bg-marca-50 text-marca-600" },
  ambar: { icono: "bg-amber-100 text-amber-700", borde: "border-t-amber-500", vacio: "bg-amber-50 text-amber-600" },
  verde: { icono: "bg-emerald-100 text-emerald-700", borde: "border-t-emerald-500", vacio: "bg-emerald-50 text-emerald-600" },
  rojo: { icono: "bg-red-100 text-red-700", borde: "border-t-red-500", vacio: "bg-red-50 text-red-600" },
} as const;
type Tono = keyof typeof TONOS;

// Íconos (trazos de 24 px)
const ICONOS = {
  agenda: "M8 3v3m8-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm3 8h2m4 0h2m-8 4h2",
  casos: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Zm4 6h4m-4 3h7",
  derivaciones: "M4 12h11m0 0-4-4m4 4-4 4M15 5h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-3",
  atenciones: "M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2m-6 9 2 2 4-4",
  alerta: "M12 9v4m0 3.5v.5M10.3 4.2 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z",
  reloj: "M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
} as const;
type NombreIcono = keyof typeof ICONOS;

function Icono({ nombre, className = "h-5 w-5" }: { nombre: NombreIcono; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d={ICONOS[nombre]} />
    </svg>
  );
}

function Indicador({
  titulo,
  valor,
  detalle,
  enlace,
  tono,
  icono,
  alerta = false,
}: {
  titulo: string;
  valor: number;
  detalle: string;
  enlace: string;
  tono: Tono;
  icono: NombreIcono;
  alerta?: boolean;
}) {
  return (
    <Link
      href={enlace}
      className={`group rounded-xl border border-t-4 border-slate-200 bg-white p-5 shadow-sm transition-[border-color,box-shadow] hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-600 ${TONOS[tono].borde}`}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-600">{titulo}</p>
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${TONOS[tono].icono}`}>
          <Icono nombre={icono} />
        </span>
      </div>
      <p className="mt-1 text-3xl font-semibold text-slate-900 tabular-nums">{valor}</p>
      <p className={`mt-1 text-sm ${alerta ? "font-medium text-red-700" : "text-slate-500"}`}>{detalle}</p>
    </Link>
  );
}

function Panel({ titulo, accion, tono, icono, children }: { titulo: string; accion?: ReactNode; tono: Tono; icono: NombreIcono; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="flex h-14 items-center justify-between gap-3 border-b border-slate-100 px-5">
        <h2 className="flex items-center gap-2.5 font-semibold text-slate-900">
          <span className={`grid h-8 w-8 place-items-center rounded-lg ${TONOS[tono].icono}`}>
            <Icono nombre={icono} className="h-4 w-4" />
          </span>
          {titulo}
        </h2>
        {accion}
      </header>
      {children}
    </section>
  );
}

/** Mensaje vacío con ícono de color. */
function Vacio({ tono, icono, titulo, texto, children }: { tono: Tono; icono: NombreIcono; titulo: string; texto?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-5 py-8 text-center">
      <span className={`grid h-12 w-12 place-items-center rounded-full ${TONOS[tono].vacio}`}>
        <Icono nombre={icono} className="h-6 w-6" />
      </span>
      <p className="mt-3 text-sm font-medium text-slate-900">{titulo}</p>
      {texto && <p className="mt-0.5 text-sm text-slate-500">{texto}</p>}
      {children}
    </div>
  );
}

const enlaceSecundario = "text-sm font-medium text-marca-700 hover:text-marca-900 hover:underline";

/** Línea de horas del día con las citas en su lugar y la marca de la hora actual. */
function AgendaDelDia({ citas, ahora }: { citas: Cita[]; ahora: number }) {
  const inicio = Math.min(7 * 60, ...citas.map((c) => Math.floor(minutos(c.hora_inicio) / 60) * 60));
  const fin = Math.max(16 * 60, ...citas.map((c) => Math.ceil(minutos(c.hora_fin) / 60) * 60));
  const horas = Array.from({ length: (fin - inicio) / 60 + 1 }, (_, i) => inicio + i * 60);
  const alto = (fin - inicio) * PX_POR_MINUTO;

  return (
    <div className="relative px-5 py-4">
      <div className="relative ml-12" style={{ height: alto }}>
        {/* Rejilla de horas */}
        {horas.map((m) => (
          <div key={m} className="absolute right-0 left-0 border-t border-slate-100" style={{ top: (m - inicio) * PX_POR_MINUTO }}>
            <span className="absolute -top-2.5 -left-12 w-10 text-right text-xs text-slate-400 tabular-nums">{String(m / 60).padStart(2, "0")}:00</span>
          </div>
        ))}

        {/* Citas */}
        {citas.map((c) => {
          const top = (minutos(c.hora_inicio) - inicio) * PX_POR_MINUTO;
          const altura = Math.max(28, (minutos(c.hora_fin) - minutos(c.hora_inicio)) * PX_POR_MINUTO - 4);
          const corta = altura < 52;
          return (
            <Link
              key={c.id}
              href={`/panel/agenda/${c.id}`}
              className={`absolute right-0 left-2 overflow-hidden rounded-lg border border-l-4 border-slate-200 bg-marca-50/60 px-3 ${corta ? "py-1" : "py-1.5"} transition-colors hover:bg-marca-50 focus-visible:outline-2 focus-visible:outline-marca-600 ${FONDO_TIPO[c.tipo]}`}
              style={{ top: top + 2, height: altura }}
            >
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-700 tabular-nums">
                  {hora(c.hora_inicio)}–{hora(c.hora_fin)}
                </span>
                <span className="truncate text-sm font-medium text-slate-900">{tituloCita(c)}</span>
                <span className="ml-auto hidden sm:inline-flex">
                  <EtiquetaEstadoCita cita={c} />
                </span>
              </div>
              {!corta && (
                <p className="mt-0.5 truncate text-xs text-slate-600">
                  {TIPOS_CITA[c.tipo]}
                  {c.estudiante && ` · ${c.asunto}`}
                  {c.lugar && ` · ${c.lugar}`}
                </p>
              )}
            </Link>
          );
        })}

        {/* Hora actual */}
        {ahora >= inicio && ahora <= fin && (
          <div className="pointer-events-none absolute right-0 left-0 z-10 flex items-center" style={{ top: (ahora - inicio) * PX_POR_MINUTO }} aria-hidden>
            <span className="-ml-1.5 h-3 w-3 rounded-full bg-red-600 ring-2 ring-white" />
            <span className="h-0.5 flex-1 bg-red-600/70" />
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- Página ---------- */
async function Tablero() {
  const usuario = await obtenerUsuarioActual();
  const nombre = nombrePropio(`${usuario.nombres} ${usuario.apellidos}`);
  const esDece = usuario.rol === "coordinadora" || usuario.rol === "profesional";

  if (!esDece) {
    return (
      <div className="space-y-6">
        <header>
          <p className="text-sm text-slate-500">
            {NOMBRE_ROL[usuario.rol]} · {nombre}
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-slate-900">Inicio</h1>
        </header>
        <section className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-semibold text-slate-900">Su cuenta está activa</h2>
          <p className="mt-1 text-sm text-slate-600">
            Como docente o tutor podrá reportar alertas sobre sus estudiantes al DECE cuando ese módulo se habilite. Si necesita apoyo urgente, comuníquese directamente con el departamento.
          </p>
        </section>
      </div>
    );
  }

  const d = await datosInicio(usuario.id);
  const ahora = (() => {
    const [h, m] = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Guayaquil" }).format(new Date()).split(":");
    return Number(h) * 60 + Number(m);
  })();
  const pendientesHoy = d.citasHoy.filter((c) => c.estado === "pendiente").length;
  const diferencia = d.atencionesMes - d.atencionesMesAnterior;

  return (
    <div className="space-y-6">
      {/* Encabezado: franja institucional con la línea tricolor del escudo */}
      <div className="relative overflow-hidden rounded-2xl bg-marca-900 text-white shadow-sm">
        <div className="flex flex-col gap-5 p-6 sm:flex-row sm:items-end sm:justify-between sm:p-7">
          <header>
            <p className="text-sm text-marca-200">
              {NOMBRE_ROL[usuario.rol]} · {nombre}
            </p>
            <h1 className="mt-1 text-2xl font-semibold first-letter:uppercase sm:text-3xl">{fechaLarga(d.hoy)}</h1>
            <p className="mt-2 text-sm text-marca-100/90">
              {d.citasHoy.length === 0
                ? "Hoy no tiene citas agendadas"
                : `Hoy tiene ${d.citasHoy.length} ${d.citasHoy.length === 1 ? "cita" : "citas"} · ${pendientesHoy} por atender`}
            </p>
          </header>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Link
              href="/panel/agenda/nueva"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-white/25 px-4 text-sm font-medium text-white transition-colors hover:bg-white/10"
            >
              Agendar cita
            </Link>
            <Link
              href="/panel/atenciones/nueva"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-white px-4 text-sm font-medium text-marca-900 transition-colors hover:bg-marca-50"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4" aria-hidden>
                <path strokeLinecap="round" d="M12 5v14M5 12h14" />
              </svg>
              Registrar atención
            </Link>
          </div>
        </div>
        <div className="flex h-1.5" aria-hidden>
          <span className="flex-[3] bg-acento-celeste" />
          <span className="flex-1 bg-acento-rojo" />
          <span className="flex-[3] bg-white/90" />
        </div>
      </div>

      {/* Indicadores */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Indicador
          titulo="Citas de hoy"
          tono="celeste"
          icono="agenda"
          valor={d.citasHoy.length}
          detalle={d.citasHoy.length === 0 ? "Agenda libre" : `${pendientesHoy} por atender`}
          enlace={`/panel/agenda?dia=${d.hoy}`}
        />
        <Indicador
          titulo="Casos activos"
          tono="azul"
          icono="casos"
          valor={d.casosActivos}
          detalle={d.casosAlta > 0 ? `${d.casosAlta} de prioridad alta` : "Ninguno de prioridad alta"}
          enlace="/panel/casos"
          alerta={d.casosAlta > 0}
        />
        <Indicador
          titulo="Derivaciones sin respuesta"
          tono="ambar"
          icono="derivaciones"
          valor={d.derivacionesPendientes}
          detalle={d.derivacionesVencidas > 0 ? `${d.derivacionesVencidas} con más de 15 días` : "Ninguna con más de 15 días"}
          enlace="/panel/derivaciones?estado=pendiente"
          alerta={d.derivacionesVencidas > 0}
        />
        <Indicador
          titulo="Atenciones este mes"
          tono="verde"
          icono="atenciones"
          valor={d.atencionesMes}
          detalle={
            diferencia === 0
              ? "Igual que el mes anterior a la fecha"
              : `${diferencia > 0 ? "+" : "−"}${Math.abs(diferencia)} vs el mes anterior a la fecha`
          }
          enlace="/panel/atenciones"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {/* Agenda del día */}
        <Panel
          titulo="Agenda de hoy"
          tono="celeste"
          icono="agenda"
          accion={
            <Link href={`/panel/agenda?dia=${d.hoy}`} className={enlaceSecundario}>
              Ver agenda
            </Link>
          }
        >
          {d.citasHoy.length === 0 ? (
            <Vacio tono="celeste" icono="agenda" titulo="No tiene citas hoy" texto="Las citas que agende aparecerán aquí en su horario">
              <Link
                href="/panel/agenda/nueva"
                className="mt-4 inline-flex h-9 items-center rounded-lg bg-sky-600 px-4 text-sm font-medium text-white transition-colors hover:bg-sky-700"
              >
                Agendar una cita
              </Link>
            </Vacio>
          ) : (
            <>
              <AgendaDelDia citas={d.citasHoy} ahora={ahora} />
              <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-100 px-5 py-3 text-xs text-slate-600">
                {(Object.keys(COLOR_TIPO) as (keyof typeof COLOR_TIPO)[]).map((t) => (
                  <span key={t} className="inline-flex items-center gap-1.5">
                    <span className={`h-2 w-2 rounded-full ${COLOR_TIPO[t]}`} aria-hidden /> {TIPOS_CITA[t]}
                  </span>
                ))}
              </div>
            </>
          )}
        </Panel>

        <div className="space-y-6">
          {/* Casos prioritarios */}
          <Panel
            titulo="Casos prioritarios"
            tono="rojo"
            icono="alerta"
            accion={
              <Link href="/panel/casos/nuevo" className={enlaceSecundario}>
                Abrir caso
              </Link>
            }
          >
            {d.casosPrioritarios.length === 0 ? (
              <Vacio tono="verde" icono="casos" titulo="Sin casos activos" texto="Los casos abiertos aparecerán aquí" />
            ) : (
              <ul className="divide-y divide-slate-100">
                {d.casosPrioritarios.map((c) => (
                  <li key={c.id}>
                    <Link href={`/panel/casos/${c.id}`} className="block px-5 py-3 transition-colors hover:bg-slate-50">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-slate-500">{c.codigo}</span>
                        <span className="text-sm font-medium text-slate-900">{CATEGORIAS[c.categoria]}</span>
                        <span className="ml-auto">
                          <EtiquetaPrioridad prioridad={c.prioridad} />
                        </span>
                      </div>
                      {c.estudiante && (
                        <p className="mt-0.5 truncate text-sm text-slate-600">
                          {c.estudiante.apellidos} {c.estudiante.nombres} · {CURSOS[c.estudiante.curso as Curso] ?? c.estudiante.curso} &quot;{c.estudiante.paralelo}&quot;
                        </p>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {/* Derivaciones más antiguas sin respuesta */}
          <Panel
            titulo="Esperando respuesta"
            tono="ambar"
            icono="reloj"
            accion={
              <Link href="/panel/derivaciones/nueva" className={enlaceSecundario}>
                Registrar
              </Link>
            }
          >
            {d.derivacionesAntiguas.length === 0 ? (
              <Vacio tono="verde" icono="derivaciones" titulo="Todo respondido" texto="No hay derivaciones pendientes" />
            ) : (
              <ul className="divide-y divide-slate-100">
                {d.derivacionesAntiguas.map((x) => {
                  const dias = diasDesde(x.fecha_derivacion);
                  return (
                    <li key={x.id}>
                      <Link href={`/panel/derivaciones/${x.id}`} className="flex items-start gap-3 px-5 py-3 transition-colors hover:bg-slate-50">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-slate-900">{nombreInstitucion(x, true)}</span>
                          <span className="block truncate text-sm text-slate-600">
                            {x.estudiante ? `${x.estudiante.apellidos} ${x.estudiante.nombres}` : "—"} · {fechaCorta(x.fecha_derivacion)}
                          </span>
                        </span>
                        <span className={`shrink-0 text-xs tabular-nums ${dias > 15 ? "font-semibold text-red-700" : "text-slate-500"}`}>
                          {dias} {dias === 1 ? "día" : "días"}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

export default function PaginaPanel() {
  return (
    <Suspense fallback={<div className="h-96 rounded-xl bg-slate-200/50" aria-label="Cargando" />}>
      <Tablero />
    </Suspense>
  );
}
