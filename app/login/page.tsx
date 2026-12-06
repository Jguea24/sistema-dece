import type { Metadata } from "next";
import { Suspense } from "react";
import { FormularioLogin } from "./formulario-login";
import { Aviso } from "@/components/ui";

export const metadata: Metadata = { title: "Iniciar sesión" };

// Mensajes que llegan por ?aviso= tras un cierre de sesión forzado
const AVISOS: Record<string, string> = {
  desactivada: "Su cuenta ha sido desactivada y su sesión se cerró. Comuníquese con la coordinación del DECE.",
  "sin-perfil": "Su cuenta no tiene un perfil asignado. Comuníquese con la coordinación del DECE.",
};

async function AvisoSesion({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { aviso } = await searchParams;
  const texto = typeof aviso === "string" ? AVISOS[aviso] : undefined;
  return texto ? <Aviso tipo="info">{texto}</Aviso> : null;
}

export default function PaginaLogin({ searchParams }: PageProps<"/login">) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-marca-900 text-lg font-semibold text-white">
            D
          </div>
          <h1 className="text-xl font-semibold text-slate-900">Sistema DECE</h1>
          <p className="mt-1 text-sm text-slate-600">Departamento de Consejería Estudiantil</p>
        </div>

        <div className="space-y-5 rounded-lg border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <Suspense fallback={null}>
            <AvisoSesion searchParams={searchParams} />
          </Suspense>
          <FormularioLogin />
        </div>

        <p className="mt-6 text-center text-xs leading-relaxed text-slate-500">
          Acceso exclusivo para personal autorizado. Las cuentas son creadas por la coordinación del DECE.
        </p>
      </div>
    </main>
  );
}
