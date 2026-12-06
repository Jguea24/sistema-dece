"use client";

import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { Entrada, Selector } from "@/components/ui";
import { ESTADOS_DERIVACION, INSTITUCION_CORTA } from "@/lib/derivaciones";
import type { FiltrosDerivaciones } from "@/lib/datos-derivaciones";

type Clave = "estado" | "institucion" | "desde" | "hasta";

/** Filtros por estado, institución y fechas (en la URL). */
export function FiltrosDerivacionesLista({ filtros }: { filtros: FiltrosDerivaciones }) {
  const router = useRouter();
  const ruta = usePathname();
  const [cargando, iniciar] = useTransition();

  function aplicar(cambios: Partial<Record<Clave, string>>) {
    const valores = { estado: filtros.estado, institucion: filtros.institucion, desde: filtros.desde, hasta: filtros.hasta, ...cambios };
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(valores)) if (v) params.set(k, v);
    iniciar(() => router.replace(params.size ? `${ruta}?${params}` : ruta, { scroll: false }));
  }

  const hayFiltros = filtros.estado || filtros.institucion || filtros.desde || filtros.hasta;

  return (
    <div className="space-y-2" aria-busy={cargando}>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Selector aria-label="Estado" value={filtros.estado} onChange={(e) => aplicar({ estado: e.target.value })}>
          <option value="">Todos los estados</option>
          {Object.entries(ESTADOS_DERIVACION).map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </Selector>
        <Selector aria-label="Institución" value={filtros.institucion} onChange={(e) => aplicar({ institucion: e.target.value })}>
          <option value="">Todas las instituciones</option>
          {Object.entries(INSTITUCION_CORTA).map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </Selector>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-500">Desde</span>
          <Entrada type="date" value={filtros.desde} onChange={(e) => aplicar({ desde: e.target.value })} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-500">Hasta</span>
          <Entrada type="date" value={filtros.hasta} onChange={(e) => aplicar({ hasta: e.target.value })} />
        </label>
      </div>
      {hayFiltros && (
        <button type="button" onClick={() => iniciar(() => router.replace(ruta, { scroll: false }))} className="text-sm font-medium text-marca-700 hover:underline">
          Limpiar filtros
        </button>
      )}
    </div>
  );
}
