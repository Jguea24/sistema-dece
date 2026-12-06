// Notificaciones del panel (solo servidor). No se guardan en la base: se calculan
// a partir de pendientes reales y desaparecen solas cuando se resuelven.
// RLS limita lo que cada usuario puede ver.
import "server-only";
import { crearClienteServidor } from "./supabase/server";
import { hoyEcuador } from "./atenciones";
import { CATEGORIAS, type Categoria } from "./casos";
import { sumarDias, hora } from "./citas";
import { nombreInstitucion, type Institucion } from "./derivaciones";
import type { UsuarioActual } from "./auth";

export type TipoNotificacion = "cita_hoy" | "cita_vencida" | "derivacion" | "caso_asignado" | "caso_alta";

export interface Notificacion {
  id: string; // estable: sirve para recordar cuáles ya se vieron
  tipo: TipoNotificacion;
  titulo: string;
  detalle: string;
  enlace: string;
  urgente: boolean;
}

const MAX = 15;
const DIAS_DERIVACION = 15;

type Estudiante = { nombres: string; apellidos: string } | null;
const alumno = (e: Estudiante) => (e ? `${e.apellidos} ${e.nombres}` : "Sin estudiante");

export async function calcularNotificaciones(usuario: UsuarioActual): Promise<Notificacion[]> {
  if (usuario.rol !== "coordinadora" && usuario.rol !== "profesional") return [];
  const supabase = await crearClienteServidor();
  const hoy = hoyEcuador();

  const [citasHoy, citasVencidas, derivaciones, asignados, alta] = await Promise.all([
    // Citas pendientes de hoy en la agenda propia
    supabase
      .from("citas")
      .select("id, hora_inicio, asunto, estudiante:estudiantes ( nombres, apellidos )")
      .eq("profesional_id", usuario.id)
      .eq("fecha", hoy)
      .eq("estado", "pendiente")
      .order("hora_inicio")
      .returns<{ id: string; hora_inicio: string; asunto: string; estudiante: Estudiante }[]>(),
    // Citas pasadas (últimos 30 días) sin marcar asistencia
    supabase
      .from("citas")
      .select("id, fecha, asunto, estudiante:estudiantes ( nombres, apellidos )")
      .eq("profesional_id", usuario.id)
      .eq("estado", "pendiente")
      .lt("fecha", hoy)
      .gte("fecha", sumarDias(hoy, -30))
      .order("fecha", { ascending: false })
      .limit(5)
      .returns<{ id: string; fecha: string; asunto: string; estudiante: Estudiante }[]>(),
    // Derivaciones sin respuesta desde hace más de 15 días
    supabase
        .from("derivaciones")
        .select("id, fecha_derivacion, institucion, institucion_detalle, registrado_por, estudiante:estudiantes ( nombres, apellidos ), caso:casos ( profesional_id )")
        .eq("estado", "pendiente")
        .lte("fecha_derivacion", sumarDias(hoy, -DIAS_DERIVACION))
        .order("fecha_derivacion")
        .limit(30)
        .returns<
          {
            id: string;
            fecha_derivacion: string;
            institucion: Institucion;
            institucion_detalle: string | null;
            registrado_por: string;
            estudiante: Estudiante;
            caso: { profesional_id: string } | null;
          }[]
        >(),
    // Casos asignados a mí en los últimos 7 días por otra persona
    supabase
      .from("casos")
      .select("id, codigo, categoria, estudiante:estudiantes ( nombres, apellidos )")
      .eq("profesional_id", usuario.id)
      .neq("abierto_por", usuario.id)
      .neq("estado", "cerrado")
      .gte("created_at", `${sumarDias(hoy, -7)}T00:00:00-05:00`)
      .order("created_at", { ascending: false })
      .limit(5)
      .returns<{ id: string; codigo: string; categoria: Categoria; estudiante: Estudiante }[]>(),
    // Coordinadora: casos activos de prioridad alta
    usuario.rol === "coordinadora"
      ? supabase.from("casos").select("id", { count: "exact", head: true }).eq("prioridad", "alta").neq("estado", "cerrado")
      : Promise.resolve({ count: 0 }),
  ]);

  const lista: Notificacion[] = [];

  const hoyLista = citasHoy.data ?? [];
  if (hoyLista.length > 0) {
    const primera = hoyLista[0];
    lista.push({
      id: `cita_hoy:${hoy}:${hoyLista.length}`,
      tipo: "cita_hoy",
      titulo: hoyLista.length === 1 ? "Tiene 1 cita hoy" : `Tiene ${hoyLista.length} citas hoy`,
      detalle: `La primera a las ${hora(primera.hora_inicio)} · ${primera.estudiante ? alumno(primera.estudiante) : primera.asunto}`,
      enlace: `/panel/agenda?dia=${hoy}`,
      urgente: false,
    });
  }

  for (const c of citasVencidas.data ?? []) {
    lista.push({
      id: `cita_vencida:${c.id}`,
      tipo: "cita_vencida",
      titulo: "Cita pasada sin marcar asistencia",
      detalle: `${c.estudiante ? alumno(c.estudiante) : c.asunto} · ${c.fecha.split("-").reverse().join("/")}`,
      enlace: `/panel/agenda/${c.id}`,
      urgente: false,
    });
  }

  // El profesional solo recibe avisos de las que registró o de sus casos
  const propias = (derivaciones.data ?? [])
    .filter((d) => usuario.rol === "coordinadora" || d.registrado_por === usuario.id || d.caso?.profesional_id === usuario.id)
    .slice(0, 5);
  for (const d of propias) {
    const dias = Math.round((new Date(`${hoy}T00:00:00Z`).getTime() - new Date(`${d.fecha_derivacion}T00:00:00Z`).getTime()) / 86_400_000);
    lista.push({
      id: `derivacion:${d.id}`,
      tipo: "derivacion",
      titulo: `Derivación sin respuesta hace ${dias} días`,
      detalle: `${nombreInstitucion(d, true)} · ${alumno(d.estudiante)}`,
      enlace: `/panel/derivaciones/${d.id}`,
      urgente: dias > 30,
    });
  }

  for (const c of asignados.data ?? []) {
    lista.push({
      id: `caso_asignado:${c.id}`,
      tipo: "caso_asignado",
      titulo: `Se le asignó el caso ${c.codigo}`,
      detalle: `${CATEGORIAS[c.categoria] ?? c.categoria} · ${alumno(c.estudiante)}`,
      enlace: `/panel/casos/${c.id}`,
      urgente: false,
    });
  }

  const nAlta = alta.count ?? 0;
  if (nAlta > 0) {
    lista.push({
      id: `caso_alta:${nAlta}`,
      tipo: "caso_alta",
      titulo: nAlta === 1 ? "1 caso activo de prioridad alta" : `${nAlta} casos activos de prioridad alta`,
      detalle: "Revise su seguimiento",
      enlace: "/panel/casos?prioridad=alta",
      urgente: true,
    });
  }

  // Urgentes primero, conservando el orden de cada grupo
  return lista.sort((a, b) => Number(b.urgente) - Number(a.urgente)).slice(0, MAX);
}
