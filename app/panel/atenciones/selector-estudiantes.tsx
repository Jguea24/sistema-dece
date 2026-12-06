"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { buscarEstudiantes } from "./acciones";
import { CURSOS, type Curso } from "@/lib/estudiantes";
import type { EstudianteBreve } from "@/lib/atenciones";

const etiqueta = (e: EstudianteBreve) => `${CURSOS[e.curso as Curso] ?? e.curso} "${e.paralelo}"`;

/** Buscador de estudiantes con selección única o múltiple (chips). */
export function SelectorEstudiantes({
  seleccionados,
  cambiar,
  maximo,
  error,
}: {
  seleccionados: EstudianteBreve[];
  cambiar: (lista: EstudianteBreve[]) => void;
  maximo: number;
  error?: string;
}) {
  const idBase = useId();
  const [texto, setTexto] = useState("");
  const [resultados, setResultados] = useState<EstudianteBreve[]>([]);
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);
  const [buscando, iniciar] = useTransition();
  const temporizador = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lleno = seleccionados.length >= maximo;

  useEffect(() => () => clearTimeout(temporizador.current), []);

  function escribir(valor: string) {
    setTexto(valor);
    setActivo(0);
    clearTimeout(temporizador.current);
    if (valor.trim().length < 2) {
      setResultados([]);
      setAbierto(false);
      return;
    }
    temporizador.current = setTimeout(() => {
      iniciar(async () => {
        const encontrados = await buscarEstudiantes(valor);
        setResultados(encontrados);
        setAbierto(true);
      });
    }, 300);
  }

  function elegir(e: EstudianteBreve) {
    if (seleccionados.some((s) => s.id === e.id)) return;
    // En selección única, elegir reemplaza al anterior
    cambiar(maximo === 1 ? [e] : [...seleccionados, e]);
    setTexto("");
    setResultados([]);
    setAbierto(false);
  }

  function teclado(ev: React.KeyboardEvent<HTMLInputElement>) {
    if (!abierto || resultados.length === 0) return;
    if (ev.key === "ArrowDown") {
      ev.preventDefault();
      setActivo((i) => (i + 1) % resultados.length);
    } else if (ev.key === "ArrowUp") {
      ev.preventDefault();
      setActivo((i) => (i - 1 + resultados.length) % resultados.length);
    } else if (ev.key === "Enter") {
      ev.preventDefault();
      elegir(resultados[activo]);
    } else if (ev.key === "Escape") {
      setAbierto(false);
    }
  }

  const idLista = `${idBase}-lista`;

  return (
    <div className="space-y-2">
      {seleccionados.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Estudiantes seleccionados">
          {seleccionados.map((e) => (
            <li key={e.id} className="flex max-w-full items-center gap-1.5 rounded-full bg-marca-50 py-1 pr-1 pl-3 text-sm text-marca-800 ring-1 ring-marca-100">
              <span className="min-w-0 truncate">
                {e.apellidos} {e.nombres} <span className="text-marca-600/80">· {etiqueta(e)}</span>
              </span>
              <button
                type="button"
                onClick={() => cambiar(seleccionados.filter((s) => s.id !== e.id))}
                className="grid h-6 w-6 shrink-0 place-items-center rounded-full hover:bg-marca-100"
                aria-label={`Quitar a ${e.nombres} ${e.apellidos}`}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="h-3.5 w-3.5" aria-hidden>
                  <path strokeLinecap="round" d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}

      {(!lleno || maximo === 1) && (
        <div className="relative">
          <input
            id="estudiantes"
            type="search"
            role="combobox"
            aria-expanded={abierto}
            aria-controls={idLista}
            aria-autocomplete="list"
            aria-activedescendant={abierto && resultados[activo] ? `${idLista}-${activo}` : undefined}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "estudiantes-error" : undefined}
            value={texto}
            onChange={(e) => escribir(e.target.value)}
            onKeyDown={teclado}
            onBlur={() => setTimeout(() => setAbierto(false), 150)}
            onFocus={() => resultados.length > 0 && setAbierto(true)}
            placeholder={maximo === 1 && seleccionados.length === 1 ? "Buscar para cambiar de estudiante" : "Escriba nombre, apellido o cédula"}
            autoComplete="off"
            className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-marca-600 focus:ring-2 focus:ring-marca-600/20 focus:outline-none aria-[invalid=true]:border-red-500 sm:text-sm"
          />
          {buscando && <span className="absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 animate-spin rounded-full border-2 border-slate-300 border-t-marca-700" aria-hidden />}

          {abierto && (
            <ul id={idLista} role="listbox" className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-md border border-slate-200 bg-white py-1 shadow-lg">
              {resultados.length === 0 ? (
                <li className="px-3 py-2 text-sm text-slate-500">No se encontraron estudiantes activos.</li>
              ) : (
                resultados.map((e, i) => {
                  const yaEsta = seleccionados.some((s) => s.id === e.id);
                  return (
                    <li
                      key={e.id}
                      id={`${idLista}-${i}`}
                      role="option"
                      aria-selected={i === activo}
                      aria-disabled={yaEsta}
                      onMouseDown={(ev) => {
                        ev.preventDefault();
                        elegir(e);
                      }}
                      onMouseEnter={() => setActivo(i)}
                      className={`flex cursor-pointer items-center justify-between gap-3 px-3 py-2 text-sm ${i === activo ? "bg-marca-50" : ""} ${yaEsta ? "opacity-50" : ""}`}
                    >
                      <span className="min-w-0 truncate font-medium text-slate-900">
                        {e.apellidos} {e.nombres}
                      </span>
                      <span className="shrink-0 text-xs text-slate-500">{yaEsta ? "Ya agregado" : etiqueta(e)}</span>
                    </li>
                  );
                })
              )}
            </ul>
          )}
        </div>
      )}
      {maximo > 1 && (
        <p className="text-xs text-slate-500">
          {seleccionados.length} de máximo {maximo} estudiantes.
        </p>
      )}
    </div>
  );
}
