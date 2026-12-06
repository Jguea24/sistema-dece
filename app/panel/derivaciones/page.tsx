import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { exigirRol } from "@/lib/auth";
import { leerFiltrosDerivaciones, listarDerivaciones, POR_PAGINA_DERIVACIONES, type FiltrosDerivaciones } from "@/lib/datos-derivaciones";
import { FiltrosDerivacionesLista } from "./filtros-derivaciones";
import { TarjetaDerivacion } from "./componentes";

export const metadata: Metadata = { title: "Derivaciones" };

function urlPagina(f: FiltrosDerivaciones, pagina: number) {
  const p = new URLSearchParams();
  if (f.estado) p.set("estado", f.estado);
  if (f.institucion) p.set("institucion", f.institucion);
  if (f.desde) p.set("desde", f.desde);
  if (f.hasta) p.set("hasta", f.hasta);
  if (pagina > 1) p.set("pagina", String(pagina));
  return p.size ? `/panel/derivaciones?${p}` : "/panel/derivaciones";
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/panel/derivaciones">["searchParams"] }) {
  const usuario = await exigirRol("coordinadora", "profesional");
  const filtros = leerFiltrosDerivaciones(await searchParams);
  const { derivaciones, total } = await listarDerivaciones(filtros);
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA_DERIVACIONES));
  const hayFiltros = filtros.estado || filtros.institucion || filtros.desde || filtros.hasta;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <header>
          <h1 className="text-2xl font-semibold text-slate-900">Derivaciones</h1>
          <p className="mt-1 text-sm text-slate-600">
            {usuario.rol === "coordinadora"
              ? "Derivaciones a instituciones externas y su respuesta."
              : "Las derivaciones que registró y las de los estudiantes a su cargo."}
          </p>
        </header>
        <Link href="/panel/derivaciones/nueva" className="inline-flex items-center justify-center gap-2 rounded-md bg-marca-700 px-4 py-2 text-sm font-medium text-white hover:bg-marca-800">
          <span aria-hidden>+</span> Registrar derivación
        </Link>
      </div>

      <FiltrosDerivacionesLista filtros={filtros} />

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        {derivaciones.length === 0 ? (
          <p className="px-4 py-12 text-center text-sm text-slate-500">{hayFiltros ? "No hay derivaciones con esos filtros." : "Aún no hay derivaciones registradas."}</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {derivaciones.map((d) => (
              <li key={d.id}>
                <TarjetaDerivacion derivacion={d} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <nav className="flex items-center justify-between gap-3 text-sm text-slate-600" aria-label="Paginación">
        <p>
          {total} derivaci{total === 1 ? "ón" : "ones"}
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

export default function PaginaDerivaciones({ searchParams }: PageProps<"/panel/derivaciones">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-slate-200/60" />}>
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}
