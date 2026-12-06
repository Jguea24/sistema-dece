"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Entrada, Selector } from "@/components/ui";
import { CURSOS, JORNADAS, PARALELOS } from "@/lib/estudiantes";
import type { FiltrosEstudiantes } from "@/lib/datos-estudiantes";

/** Barra de búsqueda y filtros. Actualiza la URL; el servidor hace la consulta. */
export function FiltrosLista({ filtros }: { filtros: FiltrosEstudiantes }) {
  const router = useRouter();
  const ruta = usePathname();
  const [cargando, iniciar] = useTransition();
  const [texto, setTexto] = useState(filtros.q);
  const temporizador = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  function aplicar(cambios: Partial<Record<keyof FiltrosEstudiantes, string>>) {
    const valores = { q: filtros.q, curso: filtros.curso, paralelo: filtros.paralelo, jornada: filtros.jornada, estado: filtros.estado, ...cambios };
    const params = new URLSearchParams();
    for (const [clave, valor] of Object.entries(valores)) {
      if (valor && !(clave === "estado" && valor === "activos")) params.set(clave, valor);
    }
    // Cualquier cambio de filtro vuelve a la página 1
    iniciar(() => router.replace(params.size ? `${ruta}?${params}` : ruta, { scroll: false }));
  }

  // Búsqueda con espera de 350 ms mientras se escribe
  function escribir(valor: string) {
    setTexto(valor);
    clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => aplicar({ q: valor.trim() }), 350);
  }
  useEffect(() => () => clearTimeout(temporizador.current), []);

  const hayFiltros = filtros.q || filtros.curso || filtros.paralelo || filtros.jornada || filtros.estado !== "activos";

  return (
    <div className="space-y-3" aria-busy={cargando}>
      <div className="relative">
        <label htmlFor="buscar-estudiante" className="sr-only">
          Buscar por nombre o documento
        </label>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden>
          <path strokeLinecap="round" d="m21 21-4.3-4.3M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14Z" />
        </svg>
        <Entrada id="buscar-estudiante" type="search" placeholder="Buscar por nombre, apellido o documento" value={texto} onChange={(e) => escribir(e.target.value)} className="pl-9" />
        {cargando && <span className="absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 animate-spin rounded-full border-2 border-slate-300 border-t-marca-700" aria-hidden />}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Selector aria-label="Curso" value={filtros.curso} onChange={(e) => aplicar({ curso: e.target.value })}>
          <option value="">Todos los cursos</option>
          {Object.entries(CURSOS).map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </Selector>
        <Selector aria-label="Paralelo" value={filtros.paralelo} onChange={(e) => aplicar({ paralelo: e.target.value })}>
          <option value="">Todos los paralelos</option>
          {PARALELOS.map((p) => (
            <option key={p} value={p}>
              Paralelo {p}
            </option>
          ))}
        </Selector>
        <Selector aria-label="Jornada" value={filtros.jornada} onChange={(e) => aplicar({ jornada: e.target.value })}>
          <option value="">Todas las jornadas</option>
          {Object.entries(JORNADAS).map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </Selector>
        <Selector aria-label="Estado" value={filtros.estado} onChange={(e) => aplicar({ estado: e.target.value })}>
          <option value="activos">Activos</option>
          <option value="inactivos">Inactivos (retirados)</option>
          <option value="todos">Todos</option>
        </Selector>
      </div>

      {hayFiltros && (
        <button
          type="button"
          onClick={() => {
            setTexto("");
            iniciar(() => router.replace(ruta, { scroll: false }));
          }}
          className="text-sm font-medium text-marca-700 hover:underline"
        >
          Limpiar filtros
        </button>
      )}
    </div>
  );
}
