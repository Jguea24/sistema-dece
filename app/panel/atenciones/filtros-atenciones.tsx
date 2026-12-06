"use client";

import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { Entrada, Selector } from "@/components/ui";
import { MOTIVOS, TIPOS_ATENCION } from "@/lib/atenciones";
import type { FiltrosAtenciones } from "@/lib/datos-atenciones";

/** Filtros por tipo, motivo y rango de fechas (en la URL). */
export function FiltrosAtencionesLista({ filtros }: { filtros: FiltrosAtenciones }) {
  const router = useRouter();
  const ruta = usePathname();
  const [cargando, iniciar] = useTransition();

  function aplicar(cambios: Partial<Record<"tipo" | "motivo" | "desde" | "hasta", string>>) {
    const valores = { tipo: filtros.tipo, motivo: filtros.motivo, desde: filtros.desde, hasta: filtros.hasta, ...cambios };
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(valores)) if (v) params.set(k, v);
    iniciar(() => router.replace(params.size ? `${ruta}?${params}` : ruta, { scroll: false }));
  }

  const hayFiltros = filtros.tipo || filtros.motivo || filtros.desde || filtros.hasta;

  return (
    <div className="space-y-2" aria-busy={cargando}>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Selector aria-label="Tipo" value={filtros.tipo} onChange={(e) => aplicar({ tipo: e.target.value })}>
          <option value="">Todos los tipos</option>
          {Object.entries(TIPOS_ATENCION).map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </Selector>
        <Selector aria-label="Motivo" value={filtros.motivo} onChange={(e) => aplicar({ motivo: e.target.value })}>
          <option value="">Todos los motivos</option>
          {Object.entries(MOTIVOS).map(([v, t]) => (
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
