"use client";

import Link from "next/link";
import { startTransition, useActionState, useState, useTransition } from "react";
import { guardarCita, type EstadoCitaForm } from "./acciones";
import { casosParaVincular } from "../derivaciones/acciones";
import { SelectorEstudiantes } from "../atenciones/selector-estudiantes";
import { AreaTexto, Aviso, Boton, Campo, Entrada, Selector } from "@/components/ui";
import type { EstudianteBreve } from "@/lib/atenciones";
import { CATEGORIAS, type Categoria, type PersonaBreve } from "@/lib/casos";
import { TIPOS_CITA, validarCita, type DatosCita, type Errores, type TipoCita } from "@/lib/citas";

const estadoInicial: EstadoCitaForm = { ok: false };
type CasoBreve = { id: string; codigo: string; categoria: string };
type Campos = Omit<DatosCita, "estudiante_id" | "caso_id">;

/** Suma minutos a "HH:MM" (sin pasar de 21:00). */
function sumarMinutos(h: string, minutos: number) {
  const [hh, mm] = h.split(":").map(Number);
  const total = Math.min(hh * 60 + mm + minutos, 21 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/**
 * Agendar (sin `id`) o reprogramar (con `id`) una cita.
 * Al reprogramar, el estudiante y el caso no cambian.
 * `responsables` solo se envía a la coordinadora (puede agendar para otros).
 */
export function FormularioCita({
  id,
  inicial,
  estudianteInicial,
  casosIniciales = [],
  casoInicial = "",
  responsables,
  volverA,
}: {
  id?: string;
  inicial: Campos;
  estudianteInicial?: EstudianteBreve;
  casosIniciales?: CasoBreve[];
  casoInicial?: string;
  responsables?: PersonaBreve[];
  volverA: string;
}) {
  const [datos, setDatos] = useState<Campos>(inicial);
  const [estudiantes, setEstudiantes] = useState<EstudianteBreve[]>(estudianteInicial ? [estudianteInicial] : []);
  const [casos, setCasos] = useState<CasoBreve[]>(casosIniciales);
  const [casoId, setCasoId] = useState(casoInicial);
  const [erroresCliente, setErroresCliente] = useState<Errores>({});
  const [estado, accion, enviando] = useActionState(guardarCita, estadoInicial);
  const [cargandoCasos, iniciar] = useTransition();

  const errores = Object.keys(erroresCliente).length > 0 ? erroresCliente : (estado.errores ?? {});
  const invalido = (c: string) => ({ "aria-invalid": Boolean(errores[c]), "aria-describedby": errores[c] ? `${c}-error` : undefined });
  const cambiar = (campo: keyof Campos, valor: string) => setDatos((d) => ({ ...d, [campo]: valor }));
  const tipo = datos.tipo as TipoCita;
  // Al reprogramar una cita sin estudiante, solo puede ser "otra"
  const tiposPermitidos = (Object.keys(TIPOS_CITA) as TipoCita[]).filter((t) => !id || estudianteInicial || t === "otra");

  function cambiarInicio(valor: string) {
    // Mantener la duración al mover la hora de inicio
    const [h1, m1] = datos.hora_inicio.split(":").map(Number);
    const [h2, m2] = datos.hora_fin.split(":").map(Number);
    const duracion = h2 * 60 + m2 - (h1 * 60 + m1);
    setDatos((d) => ({ ...d, hora_inicio: valor, hora_fin: /^\d{2}:\d{2}$/.test(valor) ? sumarMinutos(valor, duracion > 0 ? duracion : 45) : d.hora_fin }));
  }

  function cambiarEstudiante(lista: EstudianteBreve[]) {
    setEstudiantes(lista);
    setCasoId("");
    setCasos([]);
    if (lista[0]) iniciar(async () => setCasos(await casosParaVincular(lista[0].id)));
  }

  function enviar(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const completos: DatosCita = { ...datos, estudiante_id: estudiantes[0]?.id ?? "", caso_id: casoId };
    const { errores: nuevos } = validarCita(completos);
    setErroresCliente(nuevos);
    if (Object.keys(nuevos).length > 0) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    startTransition(() => accion({ id, datos: completos }));
  }

  return (
    <form onSubmit={enviar} noValidate className="space-y-5">
      {estado.mensaje && !estado.ok && <Aviso tipo="error">{estado.mensaje}</Aviso>}

      <div className="space-y-5 rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-700">Tipo</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {tiposPermitidos.map((t) => (
              <label
                key={t}
                className={`cursor-pointer rounded-lg border px-3 py-2 text-center text-sm font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-marca-500 ${
                  tipo === t ? "border-marca-700 bg-marca-50 text-marca-800" : "border-slate-200 text-slate-700 hover:border-slate-300"
                }`}
              >
                <input type="radio" name="tipo" value={t} checked={tipo === t} onChange={() => cambiar("tipo", t)} className="sr-only" />
                {TIPOS_CITA[t]}
              </label>
            ))}
          </div>
        </fieldset>

        {id ? (
          estudianteInicial && (
            <p className="text-sm text-slate-600">
              Estudiante: <strong className="text-slate-900">{`${estudianteInicial.apellidos} ${estudianteInicial.nombres}`}</strong>
              {casoInicial && casosIniciales[0] && <> · Caso {casosIniciales[0].codigo}</>}
            </p>
          )
        ) : (
          <>
            <Campo etiqueta={tipo === "otra" ? "Estudiante (opcional)" : "Estudiante"} htmlFor="estudiantes" error={errores.estudiante_id}>
              <SelectorEstudiantes seleccionados={estudiantes} cambiar={cambiarEstudiante} maximo={1} error={errores.estudiante_id} />
            </Campo>
            {estudiantes[0] && casos.length > 0 && (
              <Campo etiqueta="Caso relacionado (opcional)" htmlFor="caso_id" error={errores.caso_id}>
                <Selector id="caso_id" value={casoId} onChange={(e) => setCasoId(e.target.value)} disabled={cargandoCasos}>
                  <option value="">Sin caso vinculado</option>
                  {casos.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.codigo} · {CATEGORIAS[c.categoria as Categoria] ?? c.categoria}
                    </option>
                  ))}
                </Selector>
              </Campo>
            )}
          </>
        )}

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <div className="col-span-2 sm:col-span-1">
            <Campo etiqueta="Fecha" htmlFor="fecha" error={errores.fecha}>
              <Entrada id="fecha" type="date" value={datos.fecha} min="2020-01-01" onChange={(e) => cambiar("fecha", e.target.value)} {...invalido("fecha")} />
            </Campo>
          </div>
          <Campo etiqueta="Hora de inicio" htmlFor="hora_inicio" error={errores.hora_inicio}>
            <Entrada id="hora_inicio" type="time" step={300} min="06:00" max="20:00" value={datos.hora_inicio} onChange={(e) => cambiarInicio(e.target.value)} {...invalido("hora_inicio")} />
          </Campo>
          <Campo etiqueta="Hora de fin" htmlFor="hora_fin" error={errores.hora_fin}>
            <Entrada id="hora_fin" type="time" step={300} min="06:00" max="21:00" value={datos.hora_fin} onChange={(e) => cambiar("hora_fin", e.target.value)} {...invalido("hora_fin")} />
          </Campo>
        </div>

        {responsables && (
          <Campo etiqueta="Agenda de" htmlFor="profesional_id" error={errores.profesional_id}>
            <Selector id="profesional_id" value={datos.profesional_id} onChange={(e) => cambiar("profesional_id", e.target.value)} {...invalido("profesional_id")}>
              <option value="">Seleccione…</option>
              {!responsables.some((p) => p.id === datos.profesional_id) && datos.profesional_id && <option value={datos.profesional_id}>(Cuenta desactivada)</option>}
              {responsables.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.apellidos} {p.nombres}
                </option>
              ))}
            </Selector>
          </Campo>
        )}

        <Campo etiqueta="Asunto" htmlFor="asunto" error={errores.asunto}>
          <Entrada
            id="asunto"
            value={datos.asunto}
            onChange={(e) => cambiar("asunto", e.target.value)}
            maxLength={300}
            placeholder={tipo === "representante" ? "Ej.: informar sobre el rendimiento académico" : "Ej.: seguimiento emocional"}
            {...invalido("asunto")}
          />
        </Campo>

        {tipo !== "estudiante" && (
          <Campo
            etiqueta={tipo === "representante" ? "Se convoca a" : "Participantes"}
            htmlFor="participantes"
            error={errores.participantes}
            ayuda={tipo === "representante" ? "Ej.: madre (María Núñez) y padre." : "Ej.: tutor del curso, inspector general."}
          >
            <Entrada id="participantes" value={datos.participantes} onChange={(e) => cambiar("participantes", e.target.value)} maxLength={300} {...invalido("participantes")} />
          </Campo>
        )}

        <Campo etiqueta="Lugar (opcional)" htmlFor="lugar">
          <Entrada id="lugar" value={datos.lugar} onChange={(e) => cambiar("lugar", e.target.value)} maxLength={150} placeholder="Ej.: oficina DECE" />
        </Campo>
        <Campo etiqueta="Notas (opcional)" htmlFor="notas" ayuda="Preparación o recordatorios para la cita.">
          <AreaTexto id="notas" value={datos.notas} onChange={(e) => cambiar("notas", e.target.value)} maxLength={3000} rows={3} />
        </Campo>
      </div>

      <div className="sticky bottom-0 -mx-4 flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:flex-row sm:justify-end sm:border-0 sm:bg-transparent sm:p-0">
        <Link href={volverA} className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
          Cancelar
        </Link>
        <Boton type="submit" disabled={enviando}>
          {enviando ? "Guardando…" : id ? "Guardar cambios" : "Agendar cita"}
        </Boton>
      </div>
    </form>
  );
}
