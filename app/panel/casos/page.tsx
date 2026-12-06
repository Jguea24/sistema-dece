import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { exigirRol } from "@/lib/auth";
import { leerFiltrosCasos, listarCasos, listarResponsables, POR_PAGINA_CASOS, type FiltrosCasos } from "@/lib/datos-casos";
import { FiltrosCasosLista } from "./filtros-casos";
import { TarjetaCaso } from "./componentes";

export const metadata: Metadata = { title: "Casos y seguimiento" };

function urlPagina(f: FiltrosCasos, pagina: number) {
  const p = new URLSearchParams();
  if (f.estado !== "activos") p.set("estado", f.estado);
  if (f.categoria) p.set("categoria", f.categoria);
  if (f.prioridad) p.set("prioridad", f.prioridad);
  if (f.responsable) p.set("responsable", f.responsable);
  if (pagina > 1) p.set("pagina", String(pagina));
  return p.size ? `/panel/casos?${p}` : "/panel/casos";
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/panel/casos">["searchParams"] }) {
  const usuario = await exigirRol("coordinadora", "profesional");
  const esCoordinadora = usuario.rol === "coordinadora";
  const filtros = leerFiltrosCasos(await searchParams);
  const [{ casos, total }, responsables] = await Promise.all([
    listarCasos(filtros),
    esCoordinadora ? listarResponsables() : Promise.resolve(undefined),
  ]);
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA_CASOS));
  const hayFiltros = filtros.estado !== "activos" || filtros.categoria || filtros.prioridad || filtros.responsable;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <header>
          <h1 className="text-2xl font-semibold text-slate-900">Casos y seguimiento</h1>
          <p className="mt-1 text-sm text-slate-600">
            {esCoordinadora ? "Situaciones que requieren acompañamiento continuo." : "Los casos que tiene asignados."}
          </p>
        </header>
        <Link href="/panel/casos/nuevo" className="inline-flex items-center justify-center gap-2 rounded-md bg-marca-700 px-4 py-2 text-sm font-medium text-white hover:bg-marca-800">
          <span aria-hidden>+</span> Abrir caso
        </Link>
      </div>

      <FiltrosCasosLista filtros={filtros} responsables={responsables} />

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        {casos.length === 0 ? (
          <p className="px-4 py-12 text-center text-sm text-slate-500">{hayFiltros ? "No hay casos con esos filtros." : "No hay casos activos."}</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {casos.map((c) => (
              <li key={c.id}>
                <TarjetaCaso caso={c} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <nav className="flex items-center justify-between gap-3 text-sm text-slate-600" aria-label="Paginación">
        <p>
          {total} caso{total === 1 ? "" : "s"}
          {paginas > 1 && ` · Página ${filtros.pagina} de ${paginas}`}
        </p>
        {paginas > 1 && (
          <div className="flex gap-2">
            {filtros.pagina > 1 && (
              <Link href={urlPagina(filtros, filtros.pagina - 1)} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 font-medium hover:bg-slate-50">
                Anterior
              </Link>
            )}
            {filtros.pagina < paginas && (
              <Link href={urlPagina(filtros, filtros.pagina + 1)} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 font-medium hover:bg-slate-50">
                Siguiente
              </Link>
            )}
          </div>
        )}
      </nav>
    </div>
  );
}

export default function PaginaCasos({ searchParams }: PageProps<"/panel/casos">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-slate-200/60" />}>
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}
