import type { Metadata } from "next";
import { Suspense } from "react";
import { exigirRol } from "@/lib/auth";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { crearClienteServidor } from "@/lib/supabase/server";
import type { Perfil, UsuarioConCorreo } from "@/lib/tipos";
import { GestionUsuarios } from "./gestion-usuarios";

export const metadata: Metadata = { title: "Usuarios" };

// Carga perfiles (con RLS) y los correos desde Supabase Auth (requiere clave secreta)
async function cargarUsuarios(): Promise<UsuarioConCorreo[]> {
  const supabase = await crearClienteServidor();
  const { data: perfiles, error } = await supabase
    .from("perfiles")
    .select("id, nombres, apellidos, cedula, rol, activo, created_at, updated_at")
    .order("apellidos")
    .returns<Perfil[]>();

  if (error) throw new Error("No se pudo cargar la lista de usuarios.");

  const admin = crearClienteAdmin();
  const correos = new Map<string, string>();
  for (let pagina = 1; ; pagina++) {
    const { data } = await admin.auth.admin.listUsers({ page: pagina, perPage: 1000 });
    data.users.forEach((u) => correos.set(u.id, u.email ?? ""));
    if (data.users.length < 1000) break;
  }

  return (perfiles ?? []).map((p) => ({ ...p, correo: correos.get(p.id) ?? "" }));
}

async function ContenidoUsuarios() {
  // Solo coordinadora; cualquier otro rol es redirigido a /panel
  const coordinadora = await exigirRol("coordinadora");
  const usuarios = await cargarUsuarios();
  return <GestionUsuarios usuarios={usuarios} idActual={coordinadora.id} />;
}

export default function PaginaUsuarios() {
  return (
    <>
      <header className="mb-6">
        <h1 className="text-2xl font-semibold text-slate-900">Usuarios</h1>
        <p className="mt-1 text-sm text-slate-600">Cree, edite y active o desactive las cuentas del personal.</p>
      </header>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-lg bg-slate-200/60" />}>
        <ContenidoUsuarios />
      </Suspense>
    </>
  );
}
