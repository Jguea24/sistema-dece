import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { exigirRol } from "@/lib/auth";
import { leerFiltros, listarEstudiantes, POR_PAGINA, type FiltrosEstudiantes } from "@/lib/datos-estudiantes";
import { calcularEdad, etiquetaCurso, JORNADAS } from "@/lib/estudiantes";
import { FiltrosLista } from "./filtros";

export const metadata: Metadata = { title: "Estudiantes" };

// Enlace a otra página conservando los filtros
function urlPagina(f: FiltrosEstudiantes, pagina: number) {
  const params = new URLSearchParams();
  if (f.q) params.set("q", f.q);
  if (f.curso) params.set("curso", f.curso);
  if (f.paralelo) params.set("paralelo", f.paralelo);
  if (f.jornada) params.set("jornada", f.jornada);
  if (f.estado !== "activos") params.set("estado", f.estado);
  if (pagina > 1) params.set("pagina", String(pagina));
  return params.size ? `/panel/estudiantes?${params}` : "/panel/estudiantes";
}

async function ContenidoLista({ searchParams }: { searchParams: PageProps<"/panel/estudiantes">["searchParams"] }) {
  // Coordinadora y profesional; el docente vuelve a /panel
  const usuario = await exigirRol("coordinadora", "profesional");
  const filtros = leerFiltros(await searchParams);
  const { estudiantes, total } = await listarEstudiantes(filtros);
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const esCoordinadora = usuario.rol === "coordinadora";

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <header>
          <h1 className="text-2xl font-semibold text-slate-900">Estudiantes</h1>
          <p className="mt-1 text-sm text-slate-600">
            {esCoordinadora ? "Registre y consulte las fichas de los estudiantes." : "Consulte los datos básicos de los estudiantes."}
          </p>
        </header>
        {esCoordinadora && (
          <Link
            href="/panel/estudiantes/nuevo"
            className="inline-flex items-center justify-center gap-2 rounded-md bg-marca-700 px-4 py-2 text-sm font-medium text-white hover:bg-marca-800"
          >
            <span aria-hidden>+</span> Nuevo estudiante
          </Link>
        )}
      </div>

      <FiltrosLista filtros={filtros} />

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        {estudiantes.length === 0 ? (
          <p className="px-4 py-12 text-center text-sm text-slate-500">
            {total === 0 && !filtros.q && !filtros.curso ? "Aún no hay estudiantes registrados." : "No se encontraron estudiantes con esos filtros."}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {estudiantes.map((e) => {
              const edad = calcularEdad(e.fecha_nacimiento);
              return (
                <li key={e.id}>
                  <Link href={`/panel/estudiantes/${e.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50 sm:gap-4">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-marca-50 text-sm font-semibold text-marca-700" aria-hidden>
                      {e.apellidos[0]}
                      {e.nombres[0]}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-slate-900">
                        {e.apellidos} {e.nombres}
                        {!e.activo && <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200">Inactivo</span>}
                      </p>
                      <p className="truncate text-sm text-slate-500">
                        <span className="tabular-nums">{e.numero_documento}</span>
                        {edad !== null && <> · {edad} años</>}
                      </p>
                    </div>
                    <div className="hidden shrink-0 text-right text-sm sm:block">
                      <p className="font-medium text-slate-700">{etiquetaCurso(e)}</p>
                      <p className="text-slate-500">{JORNADAS[e.jornada]}</p>
                    </div>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4 shrink-0 text-slate-400" aria-hidden>
                      <path strokeLinecap="round" strokeLinejoin="round" d="m9 6 6 6-6 6" />
                    </svg>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Paginación */}
      <nav className="flex items-center justify-between gap-3 text-sm text-slate-600" aria-label="Paginación">
        <p>
          {total} estudiante{total === 1 ? "" : "s"}
          {paginas > 1 && (
            <>
              {" "}
              · Página {filtros.pagina} de {paginas}
            </>
          )}
        </p>
        {paginas > 1 && (
          <div className="flex gap-2">
            {filtros.pagina > 1 ? (
              <Link href={urlPagina(filtros, filtros.pagina - 1)} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 font-medium hover:bg-slate-50">
                Anterior
              </Link>
            ) : null}
            {filtros.pagina < paginas ? (
              <Link href={urlPagina(filtros, filtros.pagina + 1)} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 font-medium hover:bg-slate-50">
                Siguiente
              </Link>
            ) : null}
          </div>
        )}
      </nav>
    </div>
  );
}

function Cargando() {
  return (
    <div className="space-y-4" aria-hidden>
      <div className="h-8 w-48 animate-pulse rounded bg-slate-200/70" />
      <div className="h-10 animate-pulse rounded-md bg-slate-200/60" />
      <div className="h-72 animate-pulse rounded-lg bg-slate-200/60" />
    </div>
  );
}

export default function PaginaEstudiantes({ searchParams }: PageProps<"/panel/estudiantes">) {
  return (
    <Suspense fallback={<Cargando />}>
      <ContenidoLista searchParams={searchParams} />
    </Suspense>
  );
}
