"use server";

// Server Actions de casos. Solo coordinadora y profesional; la base lo vuelve a comprobar con RLS.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { leerSesion } from "@/lib/auth";
import { crearClienteServidor } from "@/lib/supabase/server";
import { PRIORIDADES, validarAccion, validarCambioEstado, validarCaso, type DatosAccion, type DatosCaso, type Errores } from "@/lib/casos";
import { esUuid } from "@/lib/validacion";

export interface EstadoCasoForm {
  ok: boolean;
  mensaje?: string;
  errores?: Errores;
}

async function usuarioDece() {
  const sesion = await leerSesion();
  if (sesion.estado !== "ok") return null;
  const { rol, id } = sesion.usuario;
  return rol === "coordinadora" || rol === "profesional" ? { id, rol } : null;
}

function refrescar(casoId: string, estudianteId?: string) {
  revalidatePath("/panel/casos");
  revalidatePath(`/panel/casos/${casoId}`);
  if (estudianteId) revalidatePath(`/panel/estudiantes/${estudianteId}`);
}

/** Abre un caso nuevo. El profesional solo puede asignárselo a sí mismo. */
export async function abrirCaso(_previo: EstadoCasoForm, entrada: DatosCaso): Promise<EstadoCasoForm> {
  const usuario = await usuarioDece();
  if (!usuario) return { ok: false, mensaje: "No tiene permiso para abrir casos." };

  const { datos, errores } = validarCaso(usuario.rol === "profesional" ? { ...entrada, profesional_id: usuario.id } : entrada);
  if (Object.keys(errores).length > 0) return { ok: false, errores, mensaje: "Revise los campos marcados." };

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("casos").insert(datos).select("id").single();

  if (error || !data) {
    console.error("Error al abrir caso:", error?.code, error?.message);
    const mensaje =
      error?.code === "23505"
        ? "Este estudiante ya tiene un caso activo de esa categoría. Registre las acciones en ese caso."
        : error?.code === "22023"
          ? "El responsable debe ser un profesional o la coordinadora, con cuenta activa."
          : error?.code === "42501"
            ? "No tiene permiso para abrir este caso."
            : "No se pudo abrir el caso. Inténtelo de nuevo.";
    return { ok: false, mensaje };
  }

  refrescar(data.id, datos.estudiante_id);
  redirect(`/panel/casos/${data.id}?guardado=1`);
}

/** Registra una acción en la línea de tiempo de un caso activo. */
export async function registrarAccion(
  _previo: EstadoCasoForm,
  entrada: { casoId: string; datos: DatosAccion },
): Promise<EstadoCasoForm> {
  const usuario = await usuarioDece();
  if (!usuario) return { ok: false, mensaje: "No tiene permiso para registrar acciones." };
  if (!esUuid(entrada?.casoId)) return { ok: false, mensaje: "Caso no válido." };

  const { datos, errores } = validarAccion(entrada.datos);
  if (Object.keys(errores).length > 0) return { ok: false, errores, mensaje: "Revise los campos marcados." };

  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("casos_acciones").insert({
    caso_id: entrada.casoId,
    fecha: datos.fecha,
    tipo: datos.tipo,
    descripcion: datos.descripcion,
    derivado_a: datos.derivado_a || null,
    registrado_por: usuario.id,
  });

  if (error) {
    console.error("Error al registrar acción:", error.code, error.message);
    return {
      ok: false,
      mensaje: error.code === "42501" ? "No puede registrar acciones en este caso (está cerrado o no lo tiene asignado)." : "No se pudo registrar la acción.",
    };
  }

  refrescar(entrada.casoId);
  return { ok: true, mensaje: "Acción registrada en la línea de tiempo." };
}

/** Cambia el estado (abierto, en seguimiento, cerrado). Cerrar exige motivo. */
export async function cambiarEstadoCaso(casoId: string, estado: string, motivo: string): Promise<EstadoCasoForm> {
  const usuario = await usuarioDece();
  if (!usuario) return { ok: false, mensaje: "No tiene permiso." };
  if (!esUuid(casoId)) return { ok: false, mensaje: "Caso no válido." };

  const r = validarCambioEstado(estado, motivo);
  if ("error" in r) return { ok: false, mensaje: r.error };

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("casos")
    .update({ estado: r.estado, motivo_cierre: r.motivo })
    .eq("id", casoId)
    .select("id, estudiante_id")
    .maybeSingle();

  if (error || !data) {
    console.error("Error al cambiar estado:", error?.code, error?.message);
    return {
      ok: false,
      mensaje:
        error?.code === "23505"
          ? "No se puede reabrir: el estudiante ya tiene otro caso activo de esa categoría."
          : "No se pudo cambiar el estado del caso.",
    };
  }

  refrescar(casoId, data.estudiante_id);
  return { ok: true };
}

/** Cambia prioridad y, solo la coordinadora, el profesional responsable. */
export async function actualizarCaso(casoId: string, cambios: { prioridad?: string; profesional_id?: string }): Promise<EstadoCasoForm> {
  const usuario = await usuarioDece();
  if (!usuario) return { ok: false, mensaje: "No tiene permiso." };
  if (!esUuid(casoId)) return { ok: false, mensaje: "Caso no válido." };

  const datos: { prioridad?: string; profesional_id?: string } = {};
  if (cambios.prioridad !== undefined) {
    if (!(cambios.prioridad in PRIORIDADES)) return { ok: false, mensaje: "Prioridad no válida." };
    datos.prioridad = cambios.prioridad;
  }
  if (cambios.profesional_id !== undefined) {
    if (usuario.rol !== "coordinadora") return { ok: false, mensaje: "Solo la coordinadora puede reasignar casos." };
    if (!esUuid(cambios.profesional_id)) return { ok: false, mensaje: "Responsable no válido." };
    datos.profesional_id = cambios.profesional_id;
  }
  if (Object.keys(datos).length === 0) return { ok: true };

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("casos").update(datos).eq("id", casoId).select("id, estudiante_id").maybeSingle();

  if (error || !data) {
    console.error("Error al actualizar caso:", error?.code, error?.message);
    return {
      ok: false,
      mensaje: error?.code === "22023" ? "El responsable debe ser un profesional o la coordinadora, con cuenta activa." : "No se pudo actualizar el caso.",
    };
  }

  refrescar(casoId, data.estudiante_id);
  return { ok: true };
}
