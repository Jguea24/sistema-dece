"use server";

// Server Actions de atenciones. Solo coordinadora y profesional; la base lo vuelve a comprobar con RLS.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { leerSesion } from "@/lib/auth";
import { crearClienteServidor } from "@/lib/supabase/server";
import { validarAtencion, type DatosAtencion, type ErroresAtencion, type EstudianteBreve } from "@/lib/atenciones";
import { normalizarBusqueda } from "@/lib/estudiantes";
import { esUuid } from "@/lib/validacion";

export interface EstadoAtencion {
  ok: boolean;
  mensaje?: string;
  errores?: ErroresAtencion;
}

// Coordinadora o profesional activo
async function puedeAtender() {
  const sesion = await leerSesion();
  return sesion.estado === "ok" && (sesion.usuario.rol === "coordinadora" || sesion.usuario.rol === "profesional");
}

/** Registra (sin id) o edita (con id) una atención con sus participantes. */
export async function guardarAtencion(
  _previo: EstadoAtencion,
  entrada: { id?: string; casoId?: string | null; datos: DatosAtencion },
): Promise<EstadoAtencion> {
  if (!(await puedeAtender())) return { ok: false, mensaje: "No tiene permiso para registrar atenciones." };

  const id = entrada?.id;
  if (id !== undefined && !esUuid(id)) return { ok: false, mensaje: "Atención no válida." };
  const casoId = entrada?.casoId ?? null;
  if (casoId !== null && !esUuid(casoId)) return { ok: false, mensaje: "Caso no válido." };

  const { datos, errores } = validarAtencion(entrada?.datos);
  if (Object.keys(errores).length > 0) return { ok: false, errores, mensaje: "Revise los campos marcados." };

  const { estudiantes, ...atencion } = datos;
  const supabase = await crearClienteServidor();
  const { data: idGuardado, error } = await supabase.rpc("guardar_atencion", {
    p_id: id ?? null,
    p_atencion: atencion,
    p_estudiantes: estudiantes,
    p_caso_id: casoId,
  });

  if (error || typeof idGuardado !== "string") {
    console.error("Error al guardar atención:", error?.code, error?.message);
    const mensaje =
      error?.code === "42501"
        ? casoId
          ? "No se pudo vincular al caso: está cerrado o no lo tiene asignado. Si edita una atención, solo quien la registró puede modificarla."
          : "No puede editar esta atención: solo quien la registró puede modificarla."
        : error?.code === "22023" && casoId
          ? "El estudiante del caso debe estar entre los participantes de la atención."
          : error?.code === "23503"
          ? "Alguno de los estudiantes seleccionados ya no existe."
          : "No se pudo guardar la atención. Inténtelo de nuevo.";
    return { ok: false, mensaje };
  }

  revalidatePath("/panel/atenciones");
  if (casoId) revalidatePath(`/panel/casos/${casoId}`);
  for (const e of estudiantes) revalidatePath(`/panel/estudiantes/${e}`);
  redirect(`/panel/atenciones/${idGuardado}?guardado=1`);
}

/** Búsqueda de estudiantes activos para el selector del formulario (máx. 8). */
export async function buscarEstudiantes(termino: string): Promise<EstudianteBreve[]> {
  if (!(await puedeAtender())) return [];
  const limpio = normalizarBusqueda(typeof termino === "string" ? termino.slice(0, 80) : "").replace(/[%_\\]/g, "");
  if (limpio.length < 2) return [];

  const supabase = await crearClienteServidor();
  const { data } = await supabase
    .from("estudiantes")
    .select("id, nombres, apellidos, curso, paralelo")
    .eq("activo", true)
    .ilike("busqueda", `%${limpio}%`)
    .order("apellidos")
    .limit(8);
  return (data ?? []) as EstudianteBreve[];
}
