"use server";

// Server Actions del módulo de estudiantes. Cada una verifica primero que
// quien la ejecuta sea coordinadora; la base de datos lo vuelve a comprobar con RLS.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { verificarCoordinadora } from "@/lib/auth";
import { crearClienteServidor } from "@/lib/supabase/server";
import { validarFicha, type ErroresFicha, type FichaEstudiante } from "@/lib/estudiantes";
import { esUuid } from "@/lib/validacion";

export interface EstadoFicha {
  ok: boolean;
  mensaje?: string;
  errores?: ErroresFicha;
}

const SIN_PERMISO: EstadoFicha = { ok: false, mensaje: "No tiene permiso para realizar esta acción." };

/** Crea (sin id) o actualiza (con id) la ficha completa en una sola transacción. */
export async function guardarEstudiante(
  _previo: EstadoFicha,
  datos: { id?: string; ficha: FichaEstudiante },
): Promise<EstadoFicha> {
  if (!(await verificarCoordinadora())) return SIN_PERMISO;

  const id = datos?.id;
  if (id !== undefined && !esUuid(id)) return { ok: false, mensaje: "Estudiante no válido." };

  const { ficha, errores } = validarFicha(datos?.ficha);
  if (Object.keys(errores).length > 0) {
    return { ok: false, errores, mensaje: "Revise los campos marcados." };
  }

  const supabase = await crearClienteServidor();
  const { data: idGuardado, error } = await supabase.rpc("guardar_estudiante", {
    p_id: id ?? null,
    p_estudiante: ficha.estudiante,
    p_relevantes: ficha.relevantes,
    p_contactos: [ficha.representante, ...ficha.contactos],
  });

  if (error || typeof idGuardado !== "string") {
    if (error?.code === "23505") {
      return {
        ok: false,
        errores: { "estudiante.numero_documento": "Ya existe un estudiante con este documento." },
        mensaje: "Revise los campos marcados.",
      };
    }
    console.error("Error al guardar estudiante:", error?.code, error?.message);
    return { ok: false, mensaje: "No se pudo guardar la ficha. Inténtelo de nuevo." };
  }

  revalidatePath("/panel/estudiantes");
  redirect(`/panel/estudiantes/${idGuardado}?guardado=1`);
}

/** Marca a un estudiante como activo o inactivo (retirado). Nunca se elimina. */
export async function cambiarEstadoEstudiante(id: string, activar: boolean): Promise<EstadoFicha> {
  if (!(await verificarCoordinadora())) return SIN_PERMISO;
  if (!esUuid(id) || typeof activar !== "boolean") return { ok: false, mensaje: "Solicitud no válida." };

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("estudiantes").update({ activo: activar }).eq("id", id).select("id");

  if (error || !data || data.length === 0) {
    console.error("Error al cambiar estado de estudiante:", error?.code, error?.message);
    return { ok: false, mensaje: "No se pudo cambiar el estado del estudiante." };
  }

  revalidatePath("/panel/estudiantes");
  revalidatePath(`/panel/estudiantes/${id}`);
  return { ok: true, mensaje: activar ? "Estudiante reactivado." : "Estudiante marcado como inactivo." };
}
