"use server";

// Server Actions de derivaciones. Solo coordinadora y profesional; la base lo vuelve a comprobar con RLS.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { leerSesion } from "@/lib/auth";
import { crearClienteServidor } from "@/lib/supabase/server";
import { casosActivosEstudiante } from "@/lib/datos-derivaciones";
import { validarDerivacion, validarRespuesta, type DatosDerivacion, type DatosRespuesta, type Errores } from "@/lib/derivaciones";
import { esUuid } from "@/lib/validacion";

export interface EstadoDerivacionForm {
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

function refrescar(d: { id: string; estudiante_id: string; caso_id: string | null }) {
  revalidatePath("/panel/derivaciones");
  revalidatePath(`/panel/derivaciones/${d.id}`);
  revalidatePath(`/panel/estudiantes/${d.estudiante_id}`);
  if (d.caso_id) revalidatePath(`/panel/casos/${d.caso_id}`);
}

/** Registra (sin id) o corrige (con id) una derivación. */
export async function guardarDerivacion(
  _previo: EstadoDerivacionForm,
  entrada: { id?: string; datos: DatosDerivacion },
): Promise<EstadoDerivacionForm> {
  const usuario = await usuarioDece();
  if (!usuario) return { ok: false, mensaje: "No tiene permiso para registrar derivaciones." };
  const id = entrada?.id;
  if (id !== undefined && !esUuid(id)) return { ok: false, mensaje: "Derivación no válida." };

  const { datos, errores } = validarDerivacion(entrada?.datos);
  if (Object.keys(errores).length > 0) return { ok: false, errores, mensaje: "Revise los campos marcados." };

  const fila = {
    institucion: datos.institucion,
    institucion_detalle: datos.institucion_detalle || null,
    protocolo: datos.protocolo || null,
    fecha_derivacion: datos.fecha_derivacion,
    medio: datos.medio,
    numero_oficio: datos.numero_oficio || null,
    motivo: datos.motivo,
  };

  const supabase = await crearClienteServidor();
  const resultado = id
    ? // Estudiante y caso no cambian al editar (la base también lo impide)
      await supabase.from("derivaciones").update(fila).eq("id", id).select("id, estudiante_id, caso_id").maybeSingle()
    : await supabase
        .from("derivaciones")
        .insert({ ...fila, estudiante_id: datos.estudiante_id, caso_id: datos.caso_id || null, registrado_por: usuario.id })
        .select("id, estudiante_id, caso_id")
        .single();

  const { data, error } = resultado;
  if (error || !data) {
    console.error("Error al guardar derivación:", error?.code, error?.message);
    const mensaje =
      error?.code === "42501"
        ? datos.caso_id
          ? "No se pudo vincular al caso: está cerrado, no lo tiene asignado o es de otro estudiante."
          : "No tiene permiso para modificar esta derivación."
        : error?.code === "23514"
          ? "La fecha de derivación no puede ser posterior a la fecha de respuesta ya registrada."
          : !error
            ? "No tiene permiso para modificar esta derivación."
            : "No se pudo guardar la derivación. Inténtelo de nuevo.";
    return { ok: false, mensaje };
  }

  refrescar(data);
  redirect(`/panel/derivaciones/${data.id}?guardado=1`);
}

/** Registra o actualiza la respuesta de la institución. */
export async function registrarRespuesta(
  _previo: EstadoDerivacionForm,
  entrada: { id: string; fechaDerivacion: string; datos: DatosRespuesta },
): Promise<EstadoDerivacionForm> {
  const usuario = await usuarioDece();
  if (!usuario) return { ok: false, mensaje: "No tiene permiso." };
  if (!esUuid(entrada?.id)) return { ok: false, mensaje: "Derivación no válida." };

  const { datos, errores } = validarRespuesta(entrada.datos, String(entrada.fechaDerivacion ?? ""));
  if (Object.keys(errores).length > 0) return { ok: false, errores, mensaje: "Revise los campos marcados." };

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("derivaciones")
    .update({ estado: datos.estado, fecha_respuesta: datos.fecha_respuesta || null, respuesta: datos.respuesta || null })
    .eq("id", entrada.id)
    .select("id, estudiante_id, caso_id")
    .maybeSingle();

  if (error || !data) {
    console.error("Error al registrar respuesta:", error?.code, error?.message);
    return {
      ok: false,
      mensaje: error?.code === "23514" ? "La fecha de respuesta no puede ser anterior a la derivación." : "No se pudo guardar la respuesta (verifique que tenga permiso).",
    };
  }

  refrescar(data);
  return { ok: true, mensaje: "Respuesta guardada." };
}

/** Casos activos de un estudiante, para el selector del formulario. */
export async function casosParaVincular(estudianteId: string) {
  if (!(await usuarioDece()) || !esUuid(estudianteId)) return [];
  return casosActivosEstudiante(estudianteId);
}
