"use client";

import Image from "next/image";
import Link from "next/link";
import escudo from "@/public/escudo-institucion.jpg";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { GrupoMenu, IconoMenu, OpcionMenu } from "@/lib/menu";

const ICONOS: Record<IconoMenu, ReactNode> = {
  inicio: (
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 10.5 12 3l9 7.5M5 9v11h5v-6h4v6h5V9" />
  ),
  agenda: (
    <path strokeLinecap="round" strokeLinejoin="round" d="M8 3v3m8-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm3 8h2m4 0h2m-8 4h2" />
  ),
  estudiantes: (
    <path strokeLinecap="round" strokeLinejoin="round" d="M22 9 12 4 2 9l10 5 10-5Zm-16 2.2V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.8M22 9v6" />
  ),
  atenciones: (
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2m-6 9 2 2 4-4" />
  ),
  casos: (
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Zm4 6h4m-4 3h7" />
  ),
  derivaciones: (
    <path strokeLinecap="round" strokeLinejoin="round" d="M4 12h11m0 0-4-4m4 4-4 4M15 5h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-3" />
  ),
  reportes: (
    <path strokeLinecap="round" strokeLinejoin="round" d="M4 20h16M7 16v-5m5 5V7m5 9v-8" />
  ),
  usuarios: (
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm13 9v-1a4 4 0 0 0-3-3.87M16 4.13a3 3 0 0 1 0 5.74"
    />
  ),
};

/** Enlaces del menú agrupados por sección, con resaltado de la ruta activa. */
export function EnlacesMenu({ opciones }: { opciones: readonly OpcionMenu[] }) {
  const ruta = usePathname();
  const grupos = opciones.reduce<[GrupoMenu, OpcionMenu[]][]>((acc, o) => {
    const ultimo = acc[acc.length - 1];
    if (ultimo && ultimo[0] === o.grupo) ultimo[1].push(o);
    else acc.push([o.grupo, [o]]);
    return acc;
  }, []);

  return (
    <div className="space-y-6">
      {grupos.map(([grupo, lista]) => (
        <div key={grupo}>
          {grupos.length > 1 && <p className="mb-2 px-3 text-xs font-medium text-marca-200/70">{grupo}</p>}
          <ul className="space-y-0.5">
            {lista.map((opcion) => {
              const activa = opcion.href === "/panel" ? ruta === "/panel" : ruta.startsWith(opcion.href);
              return (
                <li key={opcion.href}>
                  <Link
                    href={opcion.href}
                    aria-current={activa ? "page" : undefined}
                    className={`relative flex h-9 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-acento-celeste ${
                      activa ? "bg-white/10 text-white" : "text-marca-100/85 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    {activa && <span className="absolute top-2 bottom-2 left-0 w-0.5 rounded-full bg-acento-celeste" aria-hidden />}
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className="h-[18px] w-[18px] shrink-0" aria-hidden>
                      {ICONOS[opcion.icono]}
                    </svg>
                    {opcion.etiqueta}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

/**
 * Estructura del panel: menú lateral (fijo en escritorio, desplegable en celular)
 * y barra superior. Sin usePathname aquí: el marco se prerenderiza fuera de <Suspense>.
 */
export function MarcoPanel({ menu, barra, children }: { menu: ReactNode; barra: ReactNode; children: ReactNode }) {
  const [abierto, setAbierto] = useState(false);

  return (
    <div className="tema min-h-dvh bg-slate-50 text-slate-900">
      {/* Fondo oscuro del menú en celular */}
      {abierto && <div className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden" onClick={() => setAbierto(false)} aria-hidden />}

      <aside
        id="menu-lateral"
        // Cerrar el menú en celular al tocar cualquier enlace
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a")) setAbierto(false);
        }}
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-marca-900 text-white transition-transform duration-200 ease-out lg:translate-x-0 print:hidden ${
          abierto ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4">
          <Link href="/panel" className="flex min-w-0 items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-acento-celeste">
            <Image src={escudo} alt="" className="h-10 w-10 shrink-0 rounded-lg border-2 border-white bg-white object-contain" sizes="40px" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">Sistema DECE</span>
              <span className="block truncate text-xs text-marca-200/80">U. E. Julio Moreno Espinosa</span>
            </span>
          </Link>
          <button type="button" onClick={() => setAbierto(false)} className="rounded-lg p-2 hover:bg-white/10 lg:hidden" aria-label="Cerrar menú">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5" aria-hidden>
              <path strokeLinecap="round" d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5" aria-label="Menú principal">
          {menu}
        </nav>

        <p className="flex items-center gap-2 border-t border-white/10 px-5 pt-4 pb-1 text-xs text-marca-200/70">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className="h-4 w-4 shrink-0" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" d="M7 11V8a5 5 0 0 1 10 0v3M6 11h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1Z" />
          </svg>
          Información confidencial de estudiantes
        </p>
        <p className="pr-5 pb-4 pl-11 text-xs text-marca-200/60 tabular-nums" title="Versión del sistema">
          Versión {process.env.APP_VERSION}
          {process.env.APP_COMMIT ? ` · ${process.env.APP_COMMIT}` : ""}
        </p>
      </aside>

      <div className="lg:pl-64 print:pl-0">
        {/* Barra superior */}
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-slate-200 bg-white/95 px-3 backdrop-blur sm:px-6 lg:px-8 print:hidden">
          <button
            type="button"
            onClick={() => setAbierto(true)}
            className="grid h-10 w-10 place-items-center rounded-lg text-slate-700 hover:bg-slate-100 lg:hidden"
            aria-label="Abrir menú"
            aria-expanded={abierto}
            aria-controls="menu-lateral"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5" aria-hidden>
              <path strokeLinecap="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <span className="truncate text-sm font-semibold text-marca-900 lg:hidden">Sistema DECE</span>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">{barra}</div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8 print:max-w-none print:p-0">{children}</main>
      </div>
    </div>
  );
}
