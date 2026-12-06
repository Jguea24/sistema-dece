import { Suspense } from "react";
import { obtenerUsuarioActual } from "@/lib/auth";
import { opcionesParaRol } from "@/lib/menu";
import { NOMBRE_ROL } from "@/lib/tipos";
import { cerrarSesion } from "@/app/login/acciones";
import { EnlacesMenu, MarcoMenu } from "./navegacion";

// Contenido del menú que depende del usuario (se transmite dentro de <Suspense>)
async function ContenidoMenu() {
  const usuario = await obtenerUsuarioActual();
  const opciones = opcionesParaRol(usuario.rol);

  return (
    <>
      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Menú principal">
        <EnlacesMenu opciones={opciones} />
      </nav>
      <div className="border-t border-white/10 p-4">
        <p className="truncate text-sm font-medium">
          {usuario.nombres} {usuario.apellidos}
        </p>
        <p className="truncate text-xs text-marca-100/80">{NOMBRE_ROL[usuario.rol]}</p>
        <form action={cerrarSesion} className="mt-3">
          <button
            type="submit"
            className="w-full rounded-md border border-white/20 px-3 py-1.5 text-sm text-white transition-colors hover:bg-white/10"
          >
            Cerrar sesión
          </button>
        </form>
      </div>
    </>
  );
}

function MenuCargando() {
  return (
    <div className="flex-1 space-y-2 px-3 py-4" aria-hidden>
      <div className="h-9 animate-pulse rounded-md bg-white/5" />
      <div className="h-9 animate-pulse rounded-md bg-white/5" />
    </div>
  );
}

export default function LayoutPanel({ children }: LayoutProps<"/panel">) {
  return (
    <div className="min-h-screen">
      <MarcoMenu>
        <Suspense fallback={<MenuCargando />}>
          <ContenidoMenu />
        </Suspense>
      </MarcoMenu>
      <main className="lg:pl-64">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">{children}</div>
      </main>
    </div>
  );
}
