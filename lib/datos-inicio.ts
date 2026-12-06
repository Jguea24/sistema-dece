// Datos del tablero de inicio (solo servidor). RLS limita lo que ve cada usuario.
import "server-only";
import { crearClienteServidor } from "./supabase/server";
import { hoyEcuador } from "./atenciones";
import type { Caso } from "./casos";
import { sumarDias } from "./citas";
import { citasEnRango } from "./datos-citas";
import type { Derivacion } from "./derivaciones";

export async function datosInicio(usuarioId: string) {
  const supabase = await crearClienteServidor();
  const hoy = hoyEcuador();
  const inicioMes = `${hoy.slice(0, 7)}-01`;
  const inicioMesAnterior = `${sumarDias(inicioMes, -1).slice(0, 7)}-01`;
  // Mismo tramo del mes anterior (del 1 al mismo día), para comparar con justicia
  const mismoDiaMesAnterior = (() => {
    const d = `${inicioMesAnterior.slice(0, 8)}${hoy.slice(8)}`;
    const finMesAnterior = sumarDias(inicioMes, -1);
    return d > finMesAnterior ? finMesAnterior : d;
  })();

  const contar = (tabla: string) => supabase.from(tabla).select("id", { count: "exact", head: true });

  const [citasHoy, casosActivos, casosAlta, derivPendientes, derivVencidas, atencionesMes, atencionesMesAnt, prioritarios, derivaciones] =
    await Promise.all([
      citasEnRango(hoy, hoy, usuarioId),
      contar("casos").neq("estado", "cerrado"),
      contar("casos").neq("estado", "cerrado").eq("prioridad", "alta"),
      contar("derivaciones").eq("estado", "pendiente"),
      contar("derivaciones").eq("estado", "pendiente").lte("fecha_derivacion", sumarDias(hoy, -15)),
      contar("atenciones").gte("fecha", inicioMes).lte("fecha", hoy),
      contar("atenciones").gte("fecha", inicioMesAnterior).lte("fecha", mismoDiaMesAnterior),
      supabase
        .from("casos")
        .select(
          "id, codigo, categoria, prioridad, descripcion, estado, fecha_apertura, fecha_cierre, motivo_cierre, profesional_id, created_at, updated_at, estudiante:estudiantes ( id, nombres, apellidos, curso, paralelo ), profesional:perfiles!profesional_id ( id, nombres, apellidos )",
        )
        .neq("estado", "cerrado")
        .order("prioridad")
        .order("fecha_apertura")
        .limit(5)
        .returns<Caso[]>(),
      supabase
        .from("derivaciones")
        .select("id, fecha_derivacion, institucion, institucion_detalle, estado, estudiante:estudiantes ( id, nombres, apellidos, curso, paralelo )")
        .eq("estado", "pendiente")
        .order("fecha_derivacion")
        .limit(5)
        .returns<Pick<Derivacion, "id" | "fecha_derivacion" | "institucion" | "institucion_detalle" | "estado" | "estudiante">[]>(),
    ]);

  return {
    hoy,
    citasHoy: citasHoy.filter((c) => c.estado !== "cancelada"),
    casosActivos: casosActivos.count ?? 0,
    casosAlta: casosAlta.count ?? 0,
    derivacionesPendientes: derivPendientes.count ?? 0,
    derivacionesVencidas: derivVencidas.count ?? 0,
    atencionesMes: atencionesMes.count ?? 0,
    atencionesMesAnterior: atencionesMesAnt.count ?? 0,
    casosPrioritarios: prioritarios.data ?? [],
    derivacionesAntiguas: derivaciones.data ?? [],
  };
}
