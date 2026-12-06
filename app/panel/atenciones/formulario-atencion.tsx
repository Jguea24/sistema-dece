"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { guardarAtencion, type EstadoAtencion } from "./acciones";
import { SelectorEstudiantes } from "./selector-estudiantes";
import { AreaTexto, Aviso, Boton, Campo, Entrada, Selector } from "@/components/ui";
import {
  DESCRIPCION_TIPO,
  hoyEcuador,
  LIMITES,
  MOTIVOS,
  TIPOS_ATENCION,
  validarAtencion,
  type DatosAtencion,
  type ErroresAtencion,
  type EstudianteBreve,
  type TipoAtencion,
} from "@/lib/atenciones";

const estadoInicial: EstadoAtencion = { ok: false };

interface Inicial {
  datos: Omit<DatosAtencion, "estudiantes">;
  estudiantes: EstudianteBreve[];
}

export function FormularioAtencion({
  id,
  inicial,
  volverA,
  caso,
}: {
  id?: string;
  inicial?: Inicial;
  volverA: string;
  caso?: { id: string; codigo: string } | null;
}) {
  const [datos, setDatos] = useState<Omit<DatosAtencion, "estudiantes">>(
    inicial?.datos ?? { fecha: hoyEcuador(), tipo: "individual", motivo: "", motivo_detalle: "", asistentes: "", observaciones: "", acuerdos: "" },
  );
  const [estudiantes, setEstudiantes] = useState<EstudianteBreve[]>(inicial?.estudiantes ?? []);
  const [erroresCliente, setErroresCliente] = useState<ErroresAtencion>({});
  const [estado, accion, enviando] = useActionState(guardarAtencion, estadoInicial);

  const errores = Object.keys(erroresCliente).length > 0 ? erroresCliente : (estado.errores ?? {});
  const invalido = (c: string) => ({ "aria-invalid": Boolean(errores[c]), "aria-describedby": errores[c] ? `${c}-error` : undefined });
  const cambiar = (campo: keyof typeof datos, valor: string) => setDatos((d) => ({ ...d, [campo]: valor }));
  const tipo = datos.tipo as TipoAtencion;

  function cambiarTipo(nuevo: TipoAtencion) {
    cambiar("tipo", nuevo);
    // Al pasar a individual, conservar solo el primer estudiante
    if (nuevo === "individual" && estudiantes.length > 1) setEstudiantes(estudiantes.slice(0, 1));
  }

  function enviar(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const completos = { ...datos, estudiantes: estudiantes.map((e) => e.id) };
    const { errores: nuevos } = validarAtencion(completos);
    setErroresCliente(nuevos);
    if (Object.keys(nuevos).length > 0) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    startTransition(() => accion({ id, casoId: caso?.id ?? null, datos: completos }));
  }

  return (
    <form onSubmit={enviar} noValidate className="space-y-5">
      {estado.mensaje && !estado.ok && <Aviso tipo="error">{estado.mensaje}</Aviso>}
      {caso && (
        <Aviso tipo="info">
          {caso.codigo ? (
            <>
              Esta atención queda vinculada al caso <strong>{caso.codigo}</strong> y aparecerá en su línea de tiempo.
            </>
          ) : (
            "Esta atención está vinculada a un caso y aparece en su línea de tiempo."
          )}
        </Aviso>
      )}

      <div className="space-y-5 rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        {/* Tipo de atención */}
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-700">Tipo de atención</legend>
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(TIPOS_ATENCION) as TipoAtencion[]).map((t) => (
              <label
                key={t}
                className={`cursor-pointer rounded-lg border px-2 py-2.5 text-center transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-marca-500 sm:px-3 ${
                  tipo === t ? "border-marca-700 bg-marca-50 text-marca-800" : "border-slate-200 text-slate-700 hover:border-slate-300"
                }`}
              >
                <input type="radio" name="tipo" value={t} checked={tipo === t} onChange={() => cambiarTipo(t)} className="sr-only" />
                <span className="block text-sm font-semibold">{TIPOS_ATENCION[t]}</span>
                <span className="mt-0.5 hidden text-xs text-slate-500 sm:block">{DESCRIPCION_TIPO[t]}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {/* Estudiantes */}
        <Campo etiqueta={tipo === "individual" ? "Estudiante" : "Estudiantes"} htmlFor="estudiantes" error={errores.estudiantes}>
          <SelectorEstudiantes seleccionados={estudiantes} cambiar={setEstudiantes} maximo={LIMITES[tipo]?.max ?? 1} error={errores.estudiantes} />
        </Campo>

        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Fecha de la atención" htmlFor="fecha" error={errores.fecha}>
            <Entrada id="fecha" type="date" value={datos.fecha} max={hoyEcuador()} min="2020-01-01" onChange={(e) => cambiar("fecha", e.target.value)} {...invalido("fecha")} />
          </Campo>
          <Campo etiqueta="Motivo" htmlFor="motivo" error={errores.motivo}>
            <Selector id="motivo" value={datos.motivo} onChange={(e) => cambiar("motivo", e.target.value)} {...invalido("motivo")}>
              <option value="">Seleccione…</option>
              {Object.entries(MOTIVOS).map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </Selector>
          </Campo>
        </div>

        <Campo
          etiqueta={datos.motivo === "otro" ? "Detalle del motivo (obligatorio)" : "Detalle del motivo (opcional)"}
          htmlFor="motivo_detalle"
          error={errores.motivo_detalle}
        >
          <Entrada id="motivo_detalle" value={datos.motivo_detalle} onChange={(e) => cambiar("motivo_detalle", e.target.value)} maxLength={300} placeholder="Ej.: bajo rendimiento en Matemática" {...invalido("motivo_detalle")} />
        </Campo>

        {(tipo === "familiar" || tipo === "grupal") && (
          <Campo
            etiqueta={tipo === "familiar" ? "Familiares que asistieron" : "Otros asistentes (opcional)"}
            htmlFor="asistentes"
            error={errores.asistentes}
            ayuda={tipo === "familiar" ? "Ej.: madre (María Núñez) y abuela." : "Ej.: docente tutor del curso."}
          >
            <Entrada id="asistentes" value={datos.asistentes} onChange={(e) => cambiar("asistentes", e.target.value)} maxLength={500} {...invalido("asistentes")} />
          </Campo>
        )}
      </div>

      <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold text-slate-900">Registro de la atención</h2>
          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200">Confidencial</span>
        </div>
        <Campo etiqueta="Observaciones" htmlFor="observaciones" error={errores.observaciones} ayuda="Lo tratado en la atención, situación encontrada y valoración profesional.">
          <AreaTexto id="observaciones" value={datos.observaciones} onChange={(e) => cambiar("observaciones", e.target.value)} maxLength={5000} rows={6} {...invalido("observaciones")} />
        </Campo>
        <Campo etiqueta="Acuerdos y compromisos (opcional)" htmlFor="acuerdos" error={errores.acuerdos} ayuda="Qué se comprometió cada parte y próximos pasos.">
          <AreaTexto id="acuerdos" value={datos.acuerdos} onChange={(e) => cambiar("acuerdos", e.target.value)} maxLength={3000} rows={4} />
        </Campo>
      </div>

      <div className="sticky bottom-0 -mx-4 flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:flex-row sm:justify-end sm:border-0 sm:bg-transparent sm:p-0">
        <Link href={volverA} className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
          Cancelar
        </Link>
        <Boton type="submit" disabled={enviando}>
          {enviando ? "Guardando…" : id ? "Guardar cambios" : "Registrar atención"}
        </Boton>
      </div>
    </form>
  );
}
