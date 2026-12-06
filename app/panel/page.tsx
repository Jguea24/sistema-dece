import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { obtenerUsuarioActual } from "@/lib/auth";
import { opcionesParaRol } from "@/lib/menu";
import { NOMBRE_ROL } from "@/lib/tipos";

export const metadata: Metadata = { title: "Inicio" };

async function Bienvenida() {
  const usuario = await obtenerUsuarioActual();
  const accesos = opcionesParaRol(usuario.rol).filter((o) => o.href !== "/panel");

  return (
    <>
      <header className="mb-8">
        <h1 className="text-2xl font-semibold text-slate-900">Bienvenida/o, {usuario.nombres}</h1>
        <p className="mt-1 text-sm text-slate-600">
          Ha ingresado como <span className="font-medium text-slate-800">{NOMBRE_ROL[usuario.rol]}</span>.
        </p>
      </header>

      {accesos.length > 0 ? (
        <section aria-labelledby="accesos">
          <h2 id="accesos" className="mb-3 text-sm font-medium text-slate-700">
            Accesos rápidos
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {accesos.map((acceso) => (
              <Link
                key={acceso.href}
                href={acceso.href}
                className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm transition-colors hover:border-marca-600"
              >
                <p className="font-medium text-slate-900">{acceso.etiqueta}</p>
                <p className="mt-1 text-sm text-slate-600">Ir a {acceso.etiqueta.toLowerCase()}</p>
              </Link>
            ))}
          </div>
        </section>
      ) : (
        <p className="rounded-lg border border-slate-200 bg-white p-5 text-sm text-slate-600">
          Los módulos disponibles para su rol aparecerán aquí a medida que se habiliten.
        </p>
      )}
    </>
  );
}

export default function PaginaPanel() {
  return (
    <Suspense fallback={<div className="h-24 animate-pulse rounded-lg bg-slate-200/60" />}>
      <Bienvenida />
    </Suspense>
  );
}
