"use server";

// Server Actions de gestión de usuarios. Son endpoints públicos: cada una
// verifica primero que quien la ejecuta sea una coordinadora activa.
import { revalidatePath } from "next/cache";
import { verificarCoordinadora } from "@/lib/auth";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { crearClienteServidor } from "@/lib/supabase/server";
import type { EstadoFormulario } from "@/lib/tipos";
import { esUuid, validarDatosUsuario } from "@/lib/validacion";

const SIN_PERMISO: EstadoFormulario = { ok: false, mensaje: "No tiene permiso para realizar esta acción." };

// Desactivar equivale a bloquear el inicio de sesión en Supabase Auth (≈100 años)
const BLOQUEO_INDEFINIDO = "876000h";

function datosDelFormulario(formData: FormData) {
  return Object.fromEntries(
    ["nombres", "apellidos", "cedula", "correo", "rol", "contrasena"].map((campo) => [campo, formData.get(campo)]),
  );
}

// ¿Existe ya otra persona con esta cédula? (la coordinadora puede leer todos los perfiles por RLS)
async function cedulaEnUso(cedula: string, excluirId?: string) {
  const supabase = await crearClienteServidor();
  let consulta = supabase.from("perfiles").select("id").eq("cedula", cedula);
  if (excluirId) consulta = consulta.neq("id", excluirId);
  const { data } = await consulta.limit(1);
  return Boolean(data && data.length > 0);
}

function esCorreoDuplicado(error: { code?: string; message?: string }) {
  return error.code === "email_exists" || /already (been )?registered/i.test(error.message ?? "");
}

// Si hay error, devuelve lo escrito (sin contraseña) para que el formulario no se vacíe
function conValores(resultado: EstadoFormulario, formData: FormData): EstadoFormulario {
  if (resultado.ok) return resultado;
  const valores: Record<string, string> = {};
  for (const campo of ["nombres", "apellidos", "cedula", "correo", "rol"]) {
    const valor = formData.get(campo);
    if (typeof valor === "string") valores[campo] = valor.slice(0, 254);
  }
  return { ...resultado, valores };
}

export async function crearUsuario(_previo: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  return conValores(await procesarCreacion(formData), formData);
}

export async function editarUsuario(_previo: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  return conValores(await procesarEdicion(formData), formData);
}

/** Crea un usuario en Supabase Auth; el trigger de la base crea su perfil. */
async function procesarCreacion(formData: FormData): Promise<EstadoFormulario> {
  const coordinadora = await verificarCoordinadora();
  if (!coordinadora) return SIN_PERMISO;

  const { datos, errores } = validarDatosUsuario(datosDelFormulario(formData), true);
  if (Object.keys(errores).length > 0) {
    return { ok: false, errores, mensaje: "Revise los campos marcados." };
  }

  if (await cedulaEnUso(datos.cedula)) {
    return { ok: false, errores: { cedula: "Ya existe un usuario con esta cédula." } };
  }

  const admin = crearClienteAdmin();
  const { data, error } = await admin.auth.admin.createUser({
    email: datos.correo,
    password: datos.contrasena,
    email_confirm: true,
    // Datos personales → user_metadata; el rol → app_metadata (no editable por el usuario)
    user_metadata: { nombres: datos.nombres, apellidos: datos.apellidos, cedula: datos.cedula },
    app_metadata: { rol: datos.rol },
  });

  if (error || !data.user) {
    if (error && esCorreoDuplicado(error)) {
      return { ok: false, errores: { correo: "Ya existe un usuario con este correo." } };
    }
    console.error("Error al crear usuario:", error?.code, error?.message);
    return { ok: false, mensaje: "No se pudo crear el usuario. Inténtelo de nuevo." };
  }

  // Supabase Auth puede aplicar app_metadata después del INSERT, así que el trigger
  // podría crear el perfil con el rol por defecto ('docente'). Se fija aquí el rol elegido.
  const { error: errorRol } = await admin.from("perfiles").update({ rol: datos.rol }).eq("id", data.user.id);
  revalidatePath("/panel/usuarios");

  if (errorRol) {
    console.error("Error al asignar rol:", errorRol.code, errorRol.message);
    return { ok: false, mensaje: "El usuario se creó, pero no se pudo asignar el rol. Edítelo para corregirlo." };
  }
  return { ok: true, mensaje: `Usuario ${datos.nombres} ${datos.apellidos} creado correctamente.` };
}

/** Edita datos personales, correo y rol de un usuario. */
async function procesarEdicion(formData: FormData): Promise<EstadoFormulario> {
  const coordinadora = await verificarCoordinadora();
  if (!coordinadora) return SIN_PERMISO;

  const id = formData.get("id");
  if (!esUuid(id)) return { ok: false, mensaje: "Usuario no válido." };

  const { datos, errores } = validarDatosUsuario(datosDelFormulario(formData), false);
  if (Object.keys(errores).length > 0) {
    return { ok: false, errores, mensaje: "Revise los campos marcados." };
  }

  const supabase = await crearClienteServidor();
  const { data: actual } = await supabase.from("perfiles").select("rol").eq("id", id).maybeSingle<{ rol: string }>();
  if (!actual) return { ok: false, mensaje: "El usuario no existe." };

  // Nadie puede cambiar su propio rol (también lo impide un trigger en la base)
  if (id === coordinadora.id && datos.rol !== actual.rol) {
    return { ok: false, errores: { rol: "No puede cambiar su propio rol." } };
  }

  if (await cedulaEnUso(datos.cedula, id)) {
    return { ok: false, errores: { cedula: "Ya existe otro usuario con esta cédula." } };
  }

  // Actualizar el perfil con la sesión de la coordinadora: RLS y triggers aplican
  const { error: errorPerfil } = await supabase
    .from("perfiles")
    .update({ nombres: datos.nombres, apellidos: datos.apellidos, cedula: datos.cedula, rol: datos.rol })
    .eq("id", id);

  if (errorPerfil) {
    console.error("Error al editar perfil:", errorPerfil.code, errorPerfil.message);
    return {
      ok: false,
      mensaje: errorPerfil.code === "23505" ? "Ya existe otro usuario con esta cédula." : "No se pudo guardar los cambios.",
    };
  }

  // El correo vive en Supabase Auth: cambiarlo requiere la clave secreta.
  // (perfiles.rol es la fuente de verdad del rol; app_metadata solo se usa al crear.)
  const admin = crearClienteAdmin();
  const { data: usuarioAuth } = await admin.auth.admin.getUserById(id);
  let errorAuth: { code?: string; message?: string } | null = null;
  if (usuarioAuth.user && usuarioAuth.user.email !== datos.correo) {
    ({ error: errorAuth } = await admin.auth.admin.updateUserById(id, { email: datos.correo, email_confirm: true }));
  }

  revalidatePath("/panel/usuarios");

  if (errorAuth) {
    if (esCorreoDuplicado(errorAuth)) {
      return { ok: false, errores: { correo: "Ya existe otro usuario con este correo." }, mensaje: "Se guardaron los datos, pero no el correo." };
    }
    console.error("Error al actualizar usuario en Auth:", errorAuth.code, errorAuth.message);
    return { ok: false, mensaje: "Se guardaron los datos, pero no se pudo actualizar el correo." };
  }

  return { ok: true, mensaje: "Cambios guardados correctamente." };
}

/** Activa o desactiva un usuario (nunca se elimina). */
export async function cambiarEstadoUsuario(id: string, activar: boolean): Promise<EstadoFormulario> {
  const coordinadora = await verificarCoordinadora();
  if (!coordinadora) return SIN_PERMISO;

  if (!esUuid(id) || typeof activar !== "boolean") return { ok: false, mensaje: "Solicitud no válida." };
  if (id === coordinadora.id) return { ok: false, mensaje: "No puede desactivar su propia cuenta." };

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("perfiles").update({ activo: activar }).eq("id", id).select("id");

  if (error || !data || data.length === 0) {
    console.error("Error al cambiar estado:", error?.code, error?.message);
    return { ok: false, mensaje: "No se pudo cambiar el estado del usuario." };
  }

  // Bloquear/desbloquear también en Supabase Auth: impide iniciar sesión y renovar el token
  const admin = crearClienteAdmin();
  const { error: errorAuth } = await admin.auth.admin.updateUserById(id, {
    ban_duration: activar ? "none" : BLOQUEO_INDEFINIDO,
  });
  if (errorAuth) console.error("Error al (des)bloquear en Auth:", errorAuth.code, errorAuth.message);

  revalidatePath("/panel/usuarios");
  return { ok: true, mensaje: activar ? "Usuario activado." : "Usuario desactivado." };
}
