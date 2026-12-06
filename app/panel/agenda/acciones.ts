"use server";

// Server Actions de la agenda. Solo coordinadora y profesional; la base lo vuelve a comprobar con RLS.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { leerSesion } from "@/lib/auth";
import { crearClienteServidor } from "@/lib/supabase/server";
import { validarCita, validarEstadoCita, type DatosCita, type Errores } from "@/lib/citas";
import { esUuid } from "@/lib/validacion";

export interface EstadoCitaForm {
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

function refrescar(c: { id: string; estudiante_id: string | null; caso_id: string | null }) {
  revalidatePath("/panel/agenda");
  revalidatePath(`/panel/agenda/${c.id}`);
  revalidatePath("/panel");
  if (c.estudiante_id) revalidatePath(`/panel/estudiantes/${c.estudiante_id}`);
  if (c.caso_id) revalidatePath(`/panel/casos/${c.caso_id}`);
}

function mensajeError(codigo?: string) {
  switch (codigo) {
    case "23P01":
      return "El profesional ya tiene una cita en ese horario. Elija otra hora.";
    case "22023":
      return "La cita debe asignarse a un profesional o a la coordinadora con cuenta activa, y no puede pasar de un año.";
    case "42501":
      return "No tiene permiso para esta operación (o el caso está cerrado / no lo tiene asignado).";
    default:
      return "No se pudo guardar la cita. Inténtelo de nuevo.";
  }
}

/** Agenda (sin id) o reprograma (con id) una cita. El profesional solo usa su propia agenda. */
export async function guardarCita(_previo: EstadoCitaForm, entrada: { id?: string; datos: DatosCita }): Promise<EstadoCitaForm> {
  const usuario = await usuarioDece();
  if (!usuario) return { ok: false, mensaje: "No tiene permiso para agendar citas." };
  const id = entrada?.id;
  if (id !== undefined && !esUuid(id)) return { ok: false, mensaje: "Cita no válida." };

  const recibidos = usuario.rol === "profesional" ? { ...entrada?.datos, profesional_id: usuario.id } : entrada?.datos;
  const { datos, errores } = validarCita(recibidos);
  if (Object.keys(errores).length > 0) return { ok: false, errores, mensaje: "Revise los campos marcados." };

  const fila = {
    fecha: datos.fecha,
    hora_inicio: datos.hora_inicio,
    hora_fin: datos.hora_fin,
    tipo: datos.tipo,
    profesional_id: datos.profesional_id,
    asunto: datos.asunto,
    participantes: datos.participantes || null,
    lugar: datos.lugar || null,
    notas: datos.notas || null,
  };

  const supabase = await crearClienteServidor();
  const { data, error } = id
    ? // El estudiante y el caso no cambian al reprogramar (la base también lo impide)
      await supabase.from("citas").update(fila).eq("id", id).select("id, estudiante_id, caso_id").maybeSingle()
    : await supabase
        .from("citas")
        .insert({ ...fila, estudiante_id: datos.estudiante_id || null, caso_id: datos.caso_id || null, creado_por: usuario.id })
        .select("id, estudiante_id, caso_id")
        .single();

  if (error || !data) {
    console.error("Error al guardar cita:", error?.code, error?.message);
    return { ok: false, mensaje: error ? mensajeError(error.code) : "No tiene permiso para modificar esta cita." };
  }

  refrescar(data);
  redirect(`/panel/agenda/${data.id}?guardado=1`);
}

/** Marca la cita como pendiente, atendida, no asistió o cancelada. */
export async function cambiarEstadoCita(id: string, estado: string, observacion: string): Promise<EstadoCitaForm> {
  const usuario = await usuarioDece();
  if (!usuario) return { ok: false, mensaje: "No tiene permiso." };
  if (!esUuid(id)) return { ok: false, mensaje: "Cita no válida." };

  const supabase = await crearClienteServidor();
  const { data: actual } = await supabase.from("citas").select("fecha").eq("id", id).maybeSingle();
  if (!actual) return { ok: false, mensaje: "La cita no existe o no tiene acceso." };

  const r = validarEstadoCita(estado, observacion, actual.fecha);
  if ("error" in r) return { ok: false, mensaje: r.error };

  const { data, error } = await supabase
    .from("citas")
    .update({ estado: r.estado, observacion_estado: r.observacion })
    .eq("id", id)
    .select("id, estudiante_id, caso_id")
    .maybeSingle();

  if (error || !data) {
    console.error("Error al cambiar estado de cita:", error?.code, error?.message);
    return {
      ok: false,
      mensaje:
        error?.code === "23P01"
          ? "No se puede reactivar: ya hay otra cita en ese horario."
          : error
            ? mensajeError(error.code)
            : "Solo la coordinadora o el profesional dueño de la agenda puede cambiar el estado.",
    };
  }

  refrescar(data);
  return { ok: true };
}
