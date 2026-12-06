"use client";

import { startTransition, useActionState, useState } from "react";
import { registrarRespuesta, type EstadoDerivacionForm } from "../acciones";
import { AreaTexto, Aviso, Boton, Campo, Entrada } from "@/components/ui";
import { hoyEcuador } from "@/lib/atenciones";
import { ESTADOS_DERIVACION, validarRespuesta, type DatosRespuesta, type Errores, type EstadoDerivacion } from "@/lib/derivaciones";

const estadoInicial: EstadoDerivacionForm = { ok: false };

/** Registro de la respuesta de la institución (o de que no respondió). */
export function FormularioRespuesta({ id, fechaDerivacion, inicial }: { id: string; fechaDerivacion: string; inicial: DatosRespuesta }) {
  const [datos, setDatos] = useState<DatosRespuesta>(
    inicial.estado === "pendiente" ? { estado: "respondida", fecha_respuesta: hoyEcuador(), respuesta: "" } : inicial,
  );
  const [erroresCliente, setErroresCliente] = useState<Errores>({});
  const [estado, accion, enviando] = useActionState(registrarRespuesta, estadoInicial);

  const errores = Object.keys(erroresCliente).length > 0 ? erroresCliente : (estado.errores ?? {});
  const invalido = (c: string) => ({ "aria-invalid": Boolean(errores[c]), "aria-describedby": errores[c] ? `${c}-error` : undefined });
  const cambiar = (campo: keyof DatosRespuesta, valor: string) => setDatos((d) => ({ ...d, [campo]: valor }));

  function enviar(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const { errores: nuevos } = validarRespuesta(datos, fechaDerivacion);
    setErroresCliente(nuevos);
    if (Object.keys(nuevos).length > 0) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('form [aria-invalid="true"]')?.focus());
      return;
    }
    if (datos.estado === "pendiente" && !window.confirm("¿Volver a marcar como pendiente? Se borrará la respuesta registrada.")) return;
    startTransition(() => accion({ id, fechaDerivacion, datos }));
  }

  return (
    <form onSubmit={enviar} noValidate className="space-y-4">
      {estado.mensaje && <Aviso tipo={estado.ok ? "exito" : "error"}>{estado.mensaje}</Aviso>}
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-slate-700">Estado</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {(Object.keys(ESTADOS_DERIVACION) as EstadoDerivacion[]).map((e) => (
            <label
              key={e}
              className={`cursor-pointer rounded-lg border px-3 py-2 text-center text-sm font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-marca-500 ${
                datos.estado === e ? "border-marca-700 bg-marca-50 text-marca-800" : "border-slate-200 text-slate-700 hover:border-slate-300"
              }`}
            >
              <input type="radio" name="estado_respuesta" value={e} checked={datos.estado === e} onChange={() => cambiar("estado", e)} className="sr-only" />
              {ESTADOS_DERIVACION[e]}
            </label>
          ))}
        </div>
      </fieldset>
      {datos.estado !== "pendiente" && (
        <>
          <Campo etiqueta={datos.estado === "respondida" ? "Fecha de la respuesta" : "Fecha de la última gestión"} htmlFor="fecha_respuesta" error={errores.fecha_respuesta}>
            <Entrada
              id="fecha_respuesta"
              type="date"
              value={datos.fecha_respuesta}
              min={fechaDerivacion}
              max={hoyEcuador()}
              onChange={(e) => cambiar("fecha_respuesta", e.target.value)}
              {...invalido("fecha_respuesta")}
            />
          </Campo>
          <Campo
            etiqueta={datos.estado === "respondida" ? "Respuesta recibida" : "Gestiones realizadas"}
            htmlFor="respuesta"
            error={errores.respuesta}
            ayuda={datos.estado === "respondida" ? "Qué respondió o qué acciones tomó la institución." : "Ej.: se insistió por teléfono y correo sin obtener respuesta."}
          >
            <AreaTexto id="respuesta" value={datos.respuesta} onChange={(e) => cambiar("respuesta", e.target.value)} maxLength={5000} rows={4} {...invalido("respuesta")} />
          </Campo>
        </>
      )}
      <div className="flex justify-end">
        <Boton type="submit" disabled={enviando} className="w-full sm:w-auto">
          {enviando ? "Guardando…" : "Guardar respuesta"}
        </Boton>
      </div>
    </form>
  );
}
