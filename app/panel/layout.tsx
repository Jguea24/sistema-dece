import { Suspense } from "react";
import { obtenerUsuarioActual } from "@/lib/auth";
import { opcionesParaRol } from "@/lib/menu";
import { calcularNotificaciones } from "@/lib/notificaciones";
import { iniciales, nombrePropio } from "@/lib/texto";
import { NOMBRE_ROL } from "@/lib/tipos";
import { BotonSalir } from "./boton-salir";
import { BotonTema } from "./boton-tema";
import { Campana } from "./campana";
import { EnlacesMenu, MarcoPanel } from "./navegacion";

// Enlaces del menú según el rol (se transmiten dentro de <Suspense>)
async function ContenidoMenu() {
  const usuario = await obtenerUsuarioActual();
  return <EnlacesMenu opciones={opcionesParaRol(usuario.rol)} />;
}

// Lado derecho de la barra superior: notificaciones, usuario y salir
async function BarraUsuario() {
  const usuario = await obtenerUsuarioActual();
  const notificaciones = await calcularNotificaciones(usuario).catch(() => []);
  const nombre = nombrePropio(`${usuario.nombres.split(" ")[0]} ${usuario.apellidos.split(" ")[0]}`);

  return (
    <>
      <BotonTema />
      <Campana iniciales={notificaciones} />
      <span className="mx-1 hidden h-6 w-px bg-slate-200 sm:block" aria-hidden />
      <div className="hidden items-center gap-3 pr-1 sm:flex">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-marca-700 text-sm font-semibold text-white ring-2 ring-acento-celeste/40" aria-hidden>
          {iniciales(usuario.nombres, usuario.apellidos)}
        </span>
        <span className="hidden leading-tight md:block">
          <span className="block max-w-48 truncate text-sm font-medium text-slate-900">{nombre}</span>
          <span className="block max-w-48 truncate text-xs text-slate-500">{NOMBRE_ROL[usuario.rol]}</span>
        </span>
      </div>
      <BotonSalir />
    </>
  );
}

function MenuCargando() {
  return (
    <div className="space-y-2" aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="h-9 rounded-lg bg-white/5" />
      ))}
    </div>
  );
}

export default function LayoutPanel({ children }: LayoutProps<"/panel">) {
  return (
    <MarcoPanel
      menu={
        <Suspense fallback={<MenuCargando />}>
          <ContenidoMenu />
        </Suspense>
      }
      barra={
        <Suspense fallback={<div className="h-9 w-40 rounded-lg bg-slate-100" aria-hidden />}>
          <BarraUsuario />
        </Suspense>
      }
    >
      {children}
    </MarcoPanel>
  );
}
