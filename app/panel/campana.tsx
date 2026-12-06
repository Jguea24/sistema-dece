"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import { cargarNotificaciones } from "./acciones-panel";
import type { Notificacion, TipoNotificacion } from "@/lib/notificaciones";

// Avisos ya vistos: se recuerdan en este navegador para no repetir el contador
const CLAVE = "dece-notificaciones-vistas";
const EVENTO = "dece-notificaciones";
const suscribir = (aviso: () => void) => {
  window.addEventListener("storage", aviso);
  window.addEventListener(EVENTO, aviso);
  return () => {
    window.removeEventListener("storage", aviso);
    window.removeEventListener(EVENTO, aviso);
  };
};
const leerVistas = () => localStorage.getItem(CLAVE) ?? "[]";
function guardarVistas(ids: string[]) {
  localStorage.setItem(CLAVE, JSON.stringify(ids.slice(-200)));
  window.dispatchEvent(new Event(EVENTO));
}

const ICONO: Record<TipoNotificacion, ReactNode> = {
  cita_hoy: <path d="M8 3v3m8-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" />,
  cita_vencida: <path d="M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />,
  derivacion: <path d="M4 12h11m0 0-4-4m4 4-4 4M15 5h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-3" />,
  caso_asignado: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />,
  caso_alta: <path d="M12 9v4m0 3.5v.5M10.3 4.2 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z" />,
};

/** Campana con menú de avisos pendientes. */
export function Campana({ iniciales }: { iniciales: Notificacion[] }) {
  const [lista, setLista] = useState(iniciales);
  const [abierto, setAbierto] = useState(false);
  const [cargando, iniciar] = useTransition();
  const contenedor = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const idPanel = useId();

  const vistasTexto = useSyncExternalStore(suscribir, leerVistas, () => "[]");
  const vistas = new Set<string>(JSON.parse(vistasTexto) as string[]);
  const nuevas = lista.filter((n) => !vistas.has(n.id)).length;

  const actualizar = useCallback(() => {
    iniciar(async () => setLista(await cargarNotificaciones()));
  }, []);

  // Refrescar cada 2 minutos mientras la pestaña está visible
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && actualizar(), 120_000);
    return () => clearInterval(t);
  }, [actualizar]);

  // Cerrar con Escape o al hacer clic fuera
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => !contenedor.current?.contains(e.target as Node) && setAbierto(false);
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAbierto(false);
        boton.current?.focus();
      }
    };
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", tecla);
    };
  }, [abierto]);

  function alternar() {
    if (abierto) return setAbierto(false);
    setAbierto(true);
    actualizar();
    // Al abrir, los avisos actuales pasan a "vistos"
    guardarVistas([...new Set([...vistas, ...lista.map((n) => n.id)])]);
  }

  return (
    <div ref={contenedor} className="relative">
      <button
        ref={boton}
        type="button"
        onClick={alternar}
        aria-expanded={abierto}
        aria-controls={idPanel}
        aria-label={nuevas > 0 ? `Notificaciones, ${nuevas} nuevas` : "Notificaciones"}
        className="relative grid h-10 w-10 place-items-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-600"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden>
          <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9Zm4.3 13a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {nuevas > 0 && (
          <span className="absolute top-1.5 right-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[10px] leading-none font-semibold text-white ring-2 ring-white tabular-nums" aria-hidden>
            {nuevas > 9 ? "9+" : nuevas}
          </span>
        )}
      </button>
      <span role="status" aria-atomic="true" className="sr-only">
        {nuevas > 0 ? `${nuevas} notificaciones nuevas` : ""}
      </span>

      {abierto && (
        <div
          id={idPanel}
          role="region"
          aria-label="Notificaciones"
          className="fixed inset-x-3 top-16 z-50 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg sm:absolute sm:inset-x-auto sm:top-12 sm:right-0 sm:w-96 motion-safe:animate-[aparecer_150ms_ease-out]"
        >
          <header className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">Notificaciones</h2>
            <span className="text-xs text-slate-500 tabular-nums">{cargando ? "Actualizando…" : lista.length > 0 ? `${lista.length} pendientes` : ""}</span>
          </header>

          {lista.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="mx-auto h-8 w-8 text-emerald-600" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" d="m8.5 12.5 2.5 2.5 4.5-5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
              </svg>
              <p className="mt-2 text-sm font-medium text-slate-900">Todo al día</p>
              <p className="mt-0.5 text-sm text-slate-500">No hay pendientes por revisar</p>
            </div>
          ) : (
            <ul className="max-h-[60vh] divide-y divide-slate-100 overflow-y-auto">
              {lista.map((n) => (
                <li key={n.id}>
                  <Link
                    href={n.enlace}
                    onClick={() => setAbierto(false)}
                    className="flex gap-3 px-4 py-3 transition-colors hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none"
                  >
                    <span
                      className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${n.urgente ? "bg-red-50 text-red-700" : "bg-marca-50 text-marca-700"}`}
                      aria-hidden
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                        {ICONO[n.tipo]}
                      </svg>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="text-sm font-medium text-slate-900">{n.titulo}</span>
                        {!vistas.has(n.id) && <span className="h-2 w-2 shrink-0 rounded-full bg-acento-celeste" aria-label="Nueva" />}
                      </span>
                      <span className="mt-0.5 block truncate text-sm text-slate-500">{n.detalle}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <p className="border-t border-slate-100 bg-slate-50 px-4 py-2 text-xs text-slate-500">Los avisos desaparecen cuando se resuelve el pendiente</p>
        </div>
      )}
    </div>
  );
}
