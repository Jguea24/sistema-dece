"use client";

import { startTransition, useActionState, useState } from "react";
import { registrarAccion, type EstadoCasoForm } from "../acciones";
import { AreaTexto, Aviso, Boton, Campo, Entrada, Selector } from "@/components/ui";
import { hoyEcuador } from "@/lib/atenciones";
import { TIPOS_ACCION, validarAccion, type DatosAccion, type Errores } from "@/lib/casos";

const estadoInicial: EstadoCasoForm = { ok: false };
const vacio = (): DatosAccion => ({ fecha: hoyEcuador(), tipo: "seguimiento", descripcion: "", derivado_a: "" });

/** Agrega una acción a la línea de tiempo del caso. */
export function RegistrarAccion({ casoId }: { casoId: string }) {
  const [datos, setDatos] = useState<DatosAccion>(vacio);
  const [erroresCliente, setErroresCliente] = useState<Errores>({});
  const [estado, accion, enviando] = useActionState(registrarAccion, estadoInicial);
  const [ultimo, setUltimo] = useState(estado);

  // Al registrarse con éxito, limpiar el formulario
  if (estado !== ultimo) {
    setUltimo(estado);
    if (estado.ok) setDatos(vacio());
  }

  const errores = Object.keys(erroresCliente).length > 0 ? erroresCliente : (estado.errores ?? {});
  const invalido = (c: string) => ({ "aria-invalid": Boolean(errores[c]), "aria-describedby": errores[c] ? `${c}-error` : undefined });
  const cambiar = (campo: keyof DatosAccion, valor: string) => setDatos((d) => ({ ...d, [campo]: valor }));

  function enviar(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const { errores: nuevos } = validarAccion(datos);
    setErroresCliente(nuevos);
    if (Object.keys(nuevos).length > 0) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('form [aria-invalid="true"]')?.focus());
      return;
    }
    startTransition(() => accion({ casoId, datos }));
  }

  return (
    <form onSubmit={enviar} noValidate className="space-y-4">
      {estado.mensaje && <Aviso tipo={estado.ok ? "exito" : "error"}>{estado.mensaje}</Aviso>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Tipo de acción" htmlFor="tipo_accion" error={errores.tipo}>
          <Selector id="tipo_accion" value={datos.tipo} onChange={(e) => cambiar("tipo", e.target.value)} {...invalido("tipo")}>
            {Object.entries(TIPOS_ACCION).map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta="Fecha" htmlFor="fecha_accion" error={errores.fecha}>
          <Entrada id="fecha_accion" type="date" value={datos.fecha} max={hoyEcuador()} min="2020-01-01" onChange={(e) => cambiar("fecha", e.target.value)} {...invalido("fecha")} />
        </Campo>
      </div>
      {datos.tipo === "derivacion" && (
        <Campo etiqueta="Derivado a" htmlFor="derivado_a" error={errores.derivado_a} ayuda="Ej.: Centro de Salud, Junta Cantonal de Protección de Derechos, Fiscalía.">
          <Entrada id="derivado_a" value={datos.derivado_a} onChange={(e) => cambiar("derivado_a", e.target.value)} maxLength={200} {...invalido("derivado_a")} />
        </Campo>
      )}
      <Campo etiqueta="Descripción" htmlFor="descripcion_accion" error={errores.descripcion}>
        <AreaTexto id="descripcion_accion" value={datos.descripcion} onChange={(e) => cambiar("descripcion", e.target.value)} maxLength={5000} rows={4} {...invalido("descripcion")} />
      </Campo>
      <div className="flex justify-end">
        <Boton type="submit" disabled={enviando} className="w-full sm:w-auto">
          {enviando ? "Registrando…" : "Registrar acción"}
        </Boton>
      </div>
    </form>
  );
}
