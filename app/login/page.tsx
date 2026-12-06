import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { FormularioLogin } from "./formulario-login";
import escudo from "@/public/escudo-institucion.jpg";

export const metadata: Metadata = { title: "Iniciar sesión" };

// Mensajes que llegan por ?aviso= tras un cierre de sesión forzado
const AVISOS: Record<string, string> = {
  desactivada: "Su cuenta fue desactivada y su sesión se cerró. Comuníquese con la coordinación del DECE.",
  "sin-perfil": "Su cuenta no tiene un perfil asignado. Comuníquese con la coordinación del DECE.",
};

async function AvisoSesion({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { aviso } = await searchParams;
  const texto = typeof aviso === "string" ? AVISOS[aviso] : undefined;
  if (!texto) return null;
  return (
    <div role="status" className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] leading-snug text-amber-900">
      {texto}
    </div>
  );
}

// Doble línea decorativa roja y celeste (colores del escudo)
function LineaDecorativa({ className = "" }: { className?: string }) {
  return (
    <span className={`flex gap-1.5 ${className}`} aria-hidden>
      <i className="block h-[3px] w-6 rounded-full bg-acento-rojo" />
      <i className="block h-[3px] w-6 rounded-full bg-acento-celeste" />
    </span>
  );
}

/*
  Diseño compacto que cabe en una sola pantalla:
  - Celular: franja institucional horizontal arriba + formulario.
  - Tableta/PC (md+): dos columnas.
  - Pantallas bajas (alto ≤ 720px): se reducen espacios con la variante "bajo:".
*/
export default function PaginaLogin({ searchParams }: PageProps<"/login">) {
  return (
    <div className="fondo-login flex min-h-dvh flex-col">
      <main className="flex flex-1 items-center justify-center p-3 sm:p-5">
        <div className="grid w-full max-w-[400px] grid-cols-[minmax(0,1fr)] overflow-hidden rounded-2xl border border-white/70 bg-white shadow-[0_18px_44px_rgb(27_54_88/0.16),0_2px_8px_rgb(27_54_88/0.05)] md:max-w-[800px] md:grid-cols-[minmax(0,38fr)_minmax(0,62fr)]">
          {/* Panel institucional */}
          <section
            aria-label="Unidad Educativa Julio Moreno Espinosa"
            className="fondo-marca relative isolate flex items-center gap-3 overflow-hidden px-4 py-3.5 text-white md:flex-col md:justify-center md:gap-0 md:px-6 md:py-8 md:text-center"
          >
            <span className="absolute -top-20 -right-24 -z-10 hidden h-64 w-64 rounded-full border border-white/10 md:block" aria-hidden />
            <span className="absolute -bottom-24 -left-20 -z-10 hidden h-72 w-72 rounded-full border border-white/10 md:block" aria-hidden />

            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border-[3px] border-white bg-white shadow-[0_6px_16px_rgb(1_16_37/0.25)] md:mb-4 md:h-[84px] md:w-[84px] md:rounded-xl md:border-4 bajo:md:mb-3 bajo:md:h-[68px] bajo:md:w-[68px]">
              <Image src={escudo} alt="Escudo de la Unidad Educativa Julio Moreno Espinosa" className="h-full w-full object-contain" priority sizes="84px" />
            </div>

            <div className="min-w-0 md:flex md:flex-col md:items-center">
              <p className="text-[10px] font-bold tracking-[0.2em] text-marca-200 uppercase md:mb-1.5">Unidad Educativa</p>
              <h1 className="truncate text-[15px] leading-tight font-bold tracking-[0.04em] uppercase md:text-lg md:whitespace-normal md:text-balance">
                Julio Moreno Espinosa
              </h1>
              <p className="mt-0.5 truncate text-[11px] text-marca-200 md:hidden">Sistema Integral de Gestión DECE</p>

              <LineaDecorativa className="my-3 hidden md:flex" />
              <p className="hidden text-xs leading-relaxed font-bold tracking-[0.16em] text-[#e3eff9] uppercase md:block">
                Sistema Integral
                <br />
                de Gestión DECE
              </p>
              <p className="mt-3 hidden text-[11px] tracking-[0.3em] text-[#bfd3e8] md:block">2026</p>
            </div>
          </section>

          {/* Formulario */}
          <section className="px-4 py-5 sm:px-7 md:px-9 md:py-7 bajo:md:py-5">
            <div className="mx-auto w-full max-w-[340px]">
              <header className="mb-4 text-center bajo:mb-3">
                <div className="mx-auto mb-2 hidden h-10 w-10 place-items-center rounded-xl bg-marca-50 text-marca-700 md:grid bajo:md:hidden" aria-hidden>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px]">
                    <path d="M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20m17 0v-1.5a4 4 0 0 0-3-3.87M14 3.2a4 4 0 0 1 0 7.6M9.5 10.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z" />
                  </svg>
                </div>
                <h2 className="text-[22px] leading-tight font-bold tracking-[-0.02em] text-tinta md:text-2xl">Iniciar sesión</h2>
                <LineaDecorativa className="mt-2 mb-1.5 justify-center" />
                <p className="text-[13px] text-slate-600">Ingrese sus credenciales para continuar.</p>
              </header>

              <Suspense fallback={null}>
                <AvisoSesion searchParams={searchParams} />
              </Suspense>
              <FormularioLogin />

              <p className="mt-4 border-t border-slate-200 pt-3 text-center text-[11px] leading-snug text-slate-500">
                ¿Olvidó su contraseña? Contacte a la coordinación del DECE.
              </p>
            </div>
          </section>
        </div>
      </main>

      <footer className="flex items-center justify-center gap-1.5 bg-marca-900 px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-[11px] text-[#f1f6fb]">
        <span>Sistema Integral de Gestión DECE</span>
        <span aria-hidden>·</span>
        <span>2026</span>
      </footer>
    </div>
  );
}
