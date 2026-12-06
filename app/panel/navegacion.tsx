"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { IconoMenu, OpcionMenu } from "@/lib/menu";

const ICONOS: Record<IconoMenu, ReactNode> = {
  inicio: (
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 10.5 12 3l9 7.5M5 9v11h5v-6h4v6h5V9" />
  ),
  usuarios: (
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm13 9v-1a4 4 0 0 0-3-3.87M16 4.13a3 3 0 0 1 0 5.74"
    />
  ),
};

/** Enlaces del menú con resaltado de la ruta activa. */
export function EnlacesMenu({ opciones }: { opciones: readonly OpcionMenu[] }) {
  const ruta = usePathname();

  return (
    <ul className="space-y-1">
      {opciones.map((opcion) => {
        const activa = opcion.href === "/panel" ? ruta === "/panel" : ruta.startsWith(opcion.href);
        return (
          <li key={opcion.href}>
            <Link
              href={opcion.href}
              aria-current={activa ? "page" : undefined}
              className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                activa ? "bg-white/10 text-white" : "text-marca-100 hover:bg-white/5 hover:text-white"
              }`}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className="h-5 w-5 shrink-0" aria-hidden>
                {ICONOS[opcion.icono]}
              </svg>
              {opcion.etiqueta}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Contenedor del menú: fijo en escritorio, desplegable en celular. */
export function MarcoMenu({ children }: { children: ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  const ruta = usePathname();
  const [rutaPrevia, setRutaPrevia] = useState(ruta);

  // Cerrar el menú móvil al navegar (ajuste de estado durante el render)
  if (ruta !== rutaPrevia) {
    setRutaPrevia(ruta);
    setAbierto(false);
  }

  return (
    <>
      {/* Barra superior (solo celular) */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between bg-marca-900 px-4 text-white lg:hidden">
        <span className="font-semibold">Sistema DECE</span>
        <button
          type="button"
          onClick={() => setAbierto(true)}
          className="rounded-md p-2 hover:bg-white/10"
          aria-label="Abrir menú"
          aria-expanded={abierto}
          aria-controls="menu-lateral"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5" aria-hidden>
            <path strokeLinecap="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      </header>

      {/* Fondo oscuro del menú móvil */}
      {abierto && (
        <div className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden" onClick={() => setAbierto(false)} aria-hidden />
      )}

      <aside
        id="menu-lateral"
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-marca-900 text-white transition-transform lg:translate-x-0 ${
          abierto ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <div>
            <p className="font-semibold leading-tight">Sistema DECE</p>
            <p className="text-xs text-marca-100/80">Consejería Estudiantil</p>
          </div>
          <button
            type="button"
            onClick={() => setAbierto(false)}
            className="rounded-md p-1.5 hover:bg-white/10 lg:hidden"
            aria-label="Cerrar menú"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5" aria-hidden>
              <path strokeLinecap="round" d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        {children}
      </aside>
    </>
  );
}
