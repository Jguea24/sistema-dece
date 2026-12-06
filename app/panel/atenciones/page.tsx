import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { exigirRol } from "@/lib/auth";
import { leerFiltrosAtenciones, listarAtenciones, POR_PAGINA_ATENCIONES, type FiltrosAtenciones } from "@/lib/datos-atenciones";
import { FiltrosAtencionesLista } from "./filtros-atenciones";
import { TarjetaAtencion } from "./tarjeta-atencion";

export const metadata: Metadata = { title: "Atenciones" };

function urlPagina(f: FiltrosAtenciones, pagina: number) {
  const p = new URLSearchParams();
  if (f.tipo) p.set("tipo", f.tipo);
  if (f.motivo) p.set("motivo", f.motivo);
  if (f.desde) p.set("desde", f.desde);
  if (f.hasta) p.set("hasta", f.hasta);
  if (pagina > 1) p.set("pagina", String(pagina));
  return p.size ? `/panel/atenciones?${p}` : "/panel/atenciones";
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/panel/atenciones">["searchParams"] }) {
  const usuario = await exigirRol("coordinadora", "profesional");
  const filtros = leerFiltrosAtenciones(await searchParams);
  const { atenciones, total } = await listarAtenciones(filtros);
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA_ATENCIONES));

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <header>
          <h1 className="text-2xl font-semibold text-slate-900">Atenciones</h1>
          <p className="mt-1 text-sm text-slate-600">
            {usuario.rol === "coordinadora" ? "Todas las atenciones registradas en el DECE." : "Las atenciones que usted ha registrado."}
          </p>
        </header>
        <Link href="/panel/atenciones/nueva" className="inline-flex items-center justify-center gap-2 rounded-md bg-marca-700 px-4 py-2 text-sm font-medium text-white hover:bg-marca-800">
          <span aria-hidden>+</span> Registrar atención
        </Link>
      </div>

      <FiltrosAtencionesLista filtros={filtros} />

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        {atenciones.length === 0 ? (
          <p className="px-4 py-12 text-center text-sm text-slate-500">
            {filtros.tipo || filtros.motivo || filtros.desde || filtros.hasta ? "No hay atenciones con esos filtros." : "Aún no hay atenciones registradas."}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {atenciones.map((a) => (
              <li key={a.id}>
                <TarjetaAtencion atencion={a} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <nav className="flex items-center justify-between gap-3 text-sm text-slate-600" aria-label="Paginación">
        <p>
          {total} atención{total === 1 ? "" : "es"}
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

export default function PaginaAtenciones({ searchParams }: PageProps<"/panel/atenciones">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-slate-200/60" />}>
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}
