"use client";

import { useRef } from "react";
import { useFormStatus } from "react-dom";
import { cerrarSesion } from "@/app/login/acciones";

function BotonConfirmar() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex h-10 items-center justify-center rounded-lg bg-red-600 px-4 text-sm font-medium text-white transition-colors hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:opacity-60"
    >
      {pending ? "Saliendo…" : "Sí, salir"}
    </button>
  );
}

/** Botón «Salir» que pide confirmación antes de cerrar la sesión. */
export function BotonSalir() {
  const dialogo = useRef<HTMLDialogElement>(null);
  const boton = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button
        ref={boton}
        type="button"
        onClick={() => dialogo.current?.showModal()}
        className="inline-flex h-10 items-center gap-2 rounded-lg px-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-600 sm:px-3"
        aria-haspopup="dialog"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden>
          <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10" />
        </svg>
        <span className="hidden sm:inline">Salir</span>
        <span className="sr-only sm:hidden">Salir</span>
      </button>

      <dialog
        ref={dialogo}
        aria-labelledby="titulo-salir"
        aria-describedby="texto-salir"
        // Clic en el fondo oscuro: cerrar sin salir
        onClick={(e) => e.target === dialogo.current && dialogo.current?.close()}
        onClose={() => boton.current?.focus()}
        className="dialogo m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-white p-0 shadow-xl open:motion-safe:animate-[aparecer_150ms_ease-out]"
      >
        <div className="p-6">
          <span className="grid h-11 w-11 place-items-center rounded-full bg-red-50 text-red-600" aria-hidden>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
              <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10" />
            </svg>
          </span>
          <h2 id="titulo-salir" className="mt-4 text-lg font-semibold text-slate-900">
            ¿Desea salir del sistema?
          </h2>
          <p id="texto-salir" className="mt-1 text-sm text-slate-600">
            Se cerrará su sesión en este dispositivo. Todo lo que ya guardó se conserva.
          </p>
          <form action={cerrarSesion} className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              autoFocus
              onClick={() => dialogo.current?.close()}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-600"
            >
              No, quedarme
            </button>
            <BotonConfirmar />
          </form>
        </div>
      </dialog>
    </>
  );
}
