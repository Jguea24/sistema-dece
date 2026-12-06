"use client";

import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { Selector } from "@/components/ui";
import { CATEGORIAS, ESTADOS_CASO, PRIORIDADES, type PersonaBreve } from "@/lib/casos";
import type { FiltrosCasos } from "@/lib/datos-casos";

type Clave = "estado" | "categoria" | "prioridad" | "responsable";

/** Filtros de la lista de casos (en la URL). El de responsable solo lo ve la coordinadora. */
export function FiltrosCasosLista({ filtros, responsables }: { filtros: FiltrosCasos; responsables?: PersonaBreve[] }) {
  const router = useRouter();
  const ruta = usePathname();
  const [cargando, iniciar] = useTransition();

  function aplicar(cambios: Partial<Record<Clave, string>>) {
    const valores = { estado: filtros.estado, categoria: filtros.categoria, prioridad: filtros.prioridad, responsable: filtros.responsable, ...cambios };
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(valores)) if (v && !(k === "estado" && v === "activos")) params.set(k, v);
    iniciar(() => router.replace(params.size ? `${ruta}?${params}` : ruta, { scroll: false }));
  }

  const hayFiltros = filtros.estado !== "activos" || filtros.categoria || filtros.prioridad || filtros.responsable;

  return (
    <div className="space-y-2" aria-busy={cargando}>
      <div className={`grid grid-cols-2 gap-2 ${responsables ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
        <Selector aria-label="Estado" value={filtros.estado} onChange={(e) => aplicar({ estado: e.target.value })}>
          <option value="activos">Casos activos</option>
          {Object.entries(ESTADOS_CASO).map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
          <option value="todos">Todos los estados</option>
        </Selector>
        <Selector aria-label="Categoría" value={filtros.categoria} onChange={(e) => aplicar({ categoria: e.target.value })}>
          <option value="">Todas las categorías</option>
          {Object.entries(CATEGORIAS).map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </Selector>
        <Selector aria-label="Prioridad" value={filtros.prioridad} onChange={(e) => aplicar({ prioridad: e.target.value })}>
          <option value="">Todas las prioridades</option>
          {Object.entries(PRIORIDADES).map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </Selector>
        {responsables && (
          <Selector aria-label="Responsable" value={filtros.responsable} onChange={(e) => aplicar({ responsable: e.target.value })}>
            <option value="">Todos los responsables</option>
            {responsables.map((p) => (
              <option key={p.id} value={p.id}>
                {p.apellidos} {p.nombres}
              </option>
            ))}
          </Selector>
        )}
      </div>
      {hayFiltros && (
        <button type="button" onClick={() => iniciar(() => router.replace(ruta, { scroll: false }))} className="text-sm font-medium text-marca-700 hover:underline">
          Limpiar filtros
        </button>
      )}
    </div>
  );
}
