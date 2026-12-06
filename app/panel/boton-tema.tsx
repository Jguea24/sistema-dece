"use client";

import { useSyncExternalStore } from "react";

// El tema vive en <html data-tema="oscuro">; se guarda en este navegador.
const EVENTO = "dece-tema";
const suscribir = (aviso: () => void) => {
  window.addEventListener(EVENTO, aviso);
  return () => window.removeEventListener(EVENTO, aviso);
};
const esOscuro = () => document.documentElement.dataset.tema === "oscuro";

/** Botón sol/luna para cambiar entre modo claro y modo oscuro. */
export function BotonTema() {
  const oscuro = useSyncExternalStore(suscribir, esOscuro, () => false);

  function alternar() {
    const nuevo = !oscuro;
    if (nuevo) document.documentElement.dataset.tema = "oscuro";
    else delete document.documentElement.dataset.tema;
    try {
      localStorage.setItem("dece-tema", nuevo ? "oscuro" : "claro");
    } catch {
      // Navegación privada sin almacenamiento: el cambio dura hasta recargar
    }
    window.dispatchEvent(new Event(EVENTO));
  }

  return (
    <button
      type="button"
      onClick={alternar}
      aria-pressed={oscuro}
      aria-label={oscuro ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
      title={oscuro ? "Modo claro" : "Modo oscuro"}
      className="grid h-10 w-10 place-items-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-600"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden>
        {oscuro ? (
          // Sol
          <path d="M12 3v1.5m0 15V21m9-9h-1.5M4.5 12H3m15.36-6.36-1.06 1.06M6.7 17.3l-1.06 1.06m12.72 0-1.06-1.06M6.7 6.7 5.64 5.64M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z" />
        ) : (
          // Luna
          <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z" />
        )}
      </svg>
    </button>
  );
}
