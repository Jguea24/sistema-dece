"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { abrirCaso, type EstadoCasoForm } from "./acciones";
import { SelectorEstudiantes } from "../atenciones/selector-estudiantes";
import { AreaTexto, Aviso, Boton, Campo, Entrada, Selector } from "@/components/ui";
import { hoyEcuador, type EstudianteBreve } from "@/lib/atenciones";
import { CATEGORIAS, PRIORIDADES, validarCaso, type DatosCaso, type Errores, type PersonaBreve, type Prioridad } from "@/lib/casos";

const estadoInicial: EstadoCasoForm = { ok: false };

/**
 * Apertura de un caso. Si se recibe `responsables`, la coordinadora elige al responsable;
 * si no, el caso queda asignado a quien lo abre (`usuarioId`).
 */
export function FormularioCaso({
  estudianteInicial,
  responsables,
  usuarioId,
  volverA,
}: {
  estudianteInicial?: EstudianteBreve;
  responsables?: PersonaBreve[];
  usuarioId: string;
  volverA: string;
}) {
  const [estudiantes, setEstudiantes] = useState<EstudianteBreve[]>(estudianteInicial ? [estudianteInicial] : []);
  const [datos, setDatos] = useState<Omit<DatosCaso, "estudiante_id">>({
    categoria: "",
    prioridad: "media",
    descripcion: "",
    profesional_id: responsables ? "" : usuarioId,
    fecha_apertura: hoyEcuador(),
  });
  const [erroresCliente, setErroresCliente] = useState<Errores>({});
  const [estado, accion, enviando] = useActionState(abrirCaso, estadoInicial);

  const errores = Object.keys(erroresCliente).length > 0 ? erroresCliente : (estado.errores ?? {});
  const invalido = (c: string) => ({ "aria-invalid": Boolean(errores[c]), "aria-describedby": errores[c] ? `${c}-error` : undefined });
  const cambiar = (campo: keyof typeof datos, valor: string) => setDatos((d) => ({ ...d, [campo]: valor }));

  function enviar(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const completos: DatosCaso = { ...datos, estudiante_id: estudiantes[0]?.id ?? "" };
    const { errores: nuevos } = validarCaso(completos);
    setErroresCliente(nuevos);
    if (Object.keys(nuevos).length > 0) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    startTransition(() => accion(completos));
  }

  return (
    <form onSubmit={enviar} noValidate className="space-y-5">
      {estado.mensaje && !estado.ok && <Aviso tipo="error">{estado.mensaje}</Aviso>}

      <div className="space-y-5 rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <Campo etiqueta="Estudiante" htmlFor="estudiantes" error={errores.estudiante_id}>
          <SelectorEstudiantes seleccionados={estudiantes} cambiar={setEstudiantes} maximo={1} error={errores.estudiante_id} />
        </Campo>

        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Categoría" htmlFor="categoria" error={errores.categoria}>
            <Selector id="categoria" value={datos.categoria} onChange={(e) => cambiar("categoria", e.target.value)} {...invalido("categoria")}>
              <option value="">Seleccione…</option>
              {Object.entries(CATEGORIAS).map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </Selector>
          </Campo>
          <Campo etiqueta="Fecha de apertura" htmlFor="fecha_apertura" error={errores.fecha_apertura}>
            <Entrada
              id="fecha_apertura"
              type="date"
              value={datos.fecha_apertura}
              max={hoyEcuador()}
              min="2020-01-01"
              onChange={(e) => cambiar("fecha_apertura", e.target.value)}
              {...invalido("fecha_apertura")}
            />
          </Campo>
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-700">Prioridad</legend>
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(PRIORIDADES) as Prioridad[]).map((p) => (
              <label
                key={p}
                className={`cursor-pointer rounded-lg border px-3 py-2 text-center text-sm font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-marca-500 ${
                  datos.prioridad === p ? "border-marca-700 bg-marca-50 text-marca-800" : "border-slate-200 text-slate-700 hover:border-slate-300"
                }`}
              >
                <input type="radio" name="prioridad" value={p} checked={datos.prioridad === p} onChange={() => cambiar("prioridad", p)} className="sr-only" />
                {PRIORIDADES[p]}
              </label>
            ))}
          </div>
        </fieldset>

        {responsables && (
          <Campo etiqueta="Profesional responsable" htmlFor="profesional_id" error={errores.profesional_id}>
            <Selector id="profesional_id" value={datos.profesional_id} onChange={(e) => cambiar("profesional_id", e.target.value)} {...invalido("profesional_id")}>
              <option value="">Seleccione…</option>
              {responsables.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.apellidos} {p.nombres}
                  {p.id === usuarioId ? " (usted)" : ""}
                </option>
              ))}
            </Selector>
          </Campo>
        )}

        <Campo etiqueta="Descripción de la situación" htmlFor="descripcion" error={errores.descripcion} ayuda="Cómo se detectó, hechos relevantes y riesgo identificado.">
          <AreaTexto id="descripcion" value={datos.descripcion} onChange={(e) => cambiar("descripcion", e.target.value)} maxLength={5000} rows={6} {...invalido("descripcion")} />
        </Campo>
        {!responsables && <p className="text-xs text-slate-500">El caso quedará asignado a usted como profesional responsable.</p>}
      </div>

      <div className="sticky bottom-0 -mx-4 flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:flex-row sm:justify-end sm:border-0 sm:bg-transparent sm:p-0">
        <Link href={volverA} className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
          Cancelar
        </Link>
        <Boton type="submit" disabled={enviando}>
          {enviando ? "Abriendo…" : "Abrir caso"}
        </Boton>
      </div>
    </form>
  );
}
