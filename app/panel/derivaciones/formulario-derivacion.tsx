"use client";

import Link from "next/link";
import { startTransition, useActionState, useState, useTransition } from "react";
import { casosParaVincular, guardarDerivacion, type EstadoDerivacionForm } from "./acciones";
import { SelectorEstudiantes } from "../atenciones/selector-estudiantes";
import { AreaTexto, Aviso, Boton, Campo, Entrada, Selector } from "@/components/ui";
import { hoyEcuador, type EstudianteBreve } from "@/lib/atenciones";
import { CATEGORIAS, type Categoria } from "@/lib/casos";
import { INSTITUCIONES, MEDIOS, PROTOCOLOS, validarDerivacion, type DatosDerivacion, type Errores } from "@/lib/derivaciones";

const estadoInicial: EstadoDerivacionForm = { ok: false };

type CasoBreve = { id: string; codigo: string; categoria: string };

const DERIVACION_VACIA: Omit<DatosDerivacion, "estudiante_id" | "caso_id"> = {
  institucion: "",
  institucion_detalle: "",
  protocolo: "",
  fecha_derivacion: "",
  medio: "oficio",
  numero_oficio: "",
  motivo: "",
};

/**
 * Registro (sin `id`) o corrección (con `id`) de una derivación.
 * Al editar, el estudiante y el caso no cambian.
 */
export function FormularioDerivacion({
  id,
  estudianteInicial,
  casosIniciales = [],
  casoInicial = "",
  inicial,
  volverA,
}: {
  id?: string;
  estudianteInicial?: EstudianteBreve;
  casosIniciales?: CasoBreve[];
  casoInicial?: string;
  inicial?: Omit<DatosDerivacion, "estudiante_id" | "caso_id">;
  volverA: string;
}) {
  const [estudiantes, setEstudiantes] = useState<EstudianteBreve[]>(estudianteInicial ? [estudianteInicial] : []);
  const [casos, setCasos] = useState<CasoBreve[]>(casosIniciales);
  const [casoId, setCasoId] = useState(casoInicial);
  const [datos, setDatos] = useState(inicial ?? { ...DERIVACION_VACIA, fecha_derivacion: hoyEcuador() });
  const [erroresCliente, setErroresCliente] = useState<Errores>({});
  const [estado, accion, enviando] = useActionState(guardarDerivacion, estadoInicial);
  const [cargandoCasos, iniciar] = useTransition();

  const errores = Object.keys(erroresCliente).length > 0 ? erroresCliente : (estado.errores ?? {});
  const invalido = (c: string) => ({ "aria-invalid": Boolean(errores[c]), "aria-describedby": errores[c] ? `${c}-error` : undefined });
  const cambiar = (campo: keyof typeof datos, valor: string) => setDatos((d) => ({ ...d, [campo]: valor }));

  // Al elegir otro estudiante, cargar sus casos activos
  function cambiarEstudiante(lista: EstudianteBreve[]) {
    setEstudiantes(lista);
    setCasoId("");
    setCasos([]);
    if (lista[0]) iniciar(async () => setCasos(await casosParaVincular(lista[0].id)));
  }

  function enviar(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const completos: DatosDerivacion = { ...datos, estudiante_id: estudiantes[0]?.id ?? "", caso_id: casoId };
    const { errores: nuevos } = validarDerivacion(completos);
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
        {id ? (
          <p className="text-sm text-slate-600">
            Estudiante: <strong className="text-slate-900">{estudianteInicial ? `${estudianteInicial.apellidos} ${estudianteInicial.nombres}` : "—"}</strong>
            {casoInicial && casosIniciales[0] && <> · Caso {casosIniciales[0].codigo}</>}
          </p>
        ) : (
          <>
            <Campo etiqueta="Estudiante" htmlFor="estudiantes" error={errores.estudiante_id}>
              <SelectorEstudiantes seleccionados={estudiantes} cambiar={cambiarEstudiante} maximo={1} error={errores.estudiante_id} />
            </Campo>
            {estudiantes[0] && (
              <Campo
                etiqueta="Caso relacionado (opcional)"
                htmlFor="caso_id"
                error={errores.caso_id}
                ayuda={casos.length === 0 && !cargandoCasos ? "El estudiante no tiene casos activos a su cargo." : "La derivación aparecerá en la línea de tiempo del caso."}
              >
                <Selector id="caso_id" value={casoId} onChange={(e) => setCasoId(e.target.value)} disabled={cargandoCasos || casos.length === 0}>
                  <option value="">{cargandoCasos ? "Cargando…" : "Sin caso vinculado"}</option>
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

        <Campo etiqueta="Institución a la que se derivó" htmlFor="institucion" error={errores.institucion}>
          <Selector id="institucion" value={datos.institucion} onChange={(e) => cambiar("institucion", e.target.value)} {...invalido("institucion")}>
            <option value="">Seleccione…</option>
            {Object.entries(INSTITUCIONES).map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </Selector>
        </Campo>
        {datos.institucion === "otro" && (
          <Campo etiqueta="Nombre de la institución" htmlFor="institucion_detalle" error={errores.institucion_detalle}>
            <Entrada id="institucion_detalle" value={datos.institucion_detalle} onChange={(e) => cambiar("institucion_detalle", e.target.value)} maxLength={200} {...invalido("institucion_detalle")} />
          </Campo>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Fecha de derivación" htmlFor="fecha_derivacion" error={errores.fecha_derivacion}>
            <Entrada
              id="fecha_derivacion"
              type="date"
              value={datos.fecha_derivacion}
              max={hoyEcuador()}
              min="2020-01-01"
              onChange={(e) => cambiar("fecha_derivacion", e.target.value)}
              {...invalido("fecha_derivacion")}
            />
          </Campo>
          <Campo etiqueta="Protocolo aplicado (opcional)" htmlFor="protocolo" error={errores.protocolo}>
            <Selector id="protocolo" value={datos.protocolo} onChange={(e) => cambiar("protocolo", e.target.value)}>
              <option value="">Ninguno / no aplica</option>
              {Object.entries(PROTOCOLOS).map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </Selector>
          </Campo>
          <Campo etiqueta="Medio" htmlFor="medio" error={errores.medio}>
            <Selector id="medio" value={datos.medio} onChange={(e) => cambiar("medio", e.target.value)} {...invalido("medio")}>
              {Object.entries(MEDIOS).map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </Selector>
          </Campo>
          <Campo etiqueta="N.º de oficio o referencia (opcional)" htmlFor="numero_oficio">
            <Entrada id="numero_oficio" value={datos.numero_oficio} onChange={(e) => cambiar("numero_oficio", e.target.value)} maxLength={100} placeholder="Ej.: UEJME-DECE-2026-015-OF" />
          </Campo>
        </div>

        <Campo etiqueta="Motivo de la derivación" htmlFor="motivo" error={errores.motivo} ayuda="Situación detectada y qué se solicita a la institución.">
          <AreaTexto id="motivo" value={datos.motivo} onChange={(e) => cambiar("motivo", e.target.value)} maxLength={5000} rows={5} {...invalido("motivo")} />
        </Campo>
      </div>

      <div className="sticky bottom-0 -mx-4 flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:flex-row sm:justify-end sm:border-0 sm:bg-transparent sm:p-0">
        <Link href={volverA} className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
          Cancelar
        </Link>
        <Boton type="submit" disabled={enviando}>
          {enviando ? "Guardando…" : id ? "Guardar cambios" : "Registrar derivación"}
        </Boton>
      </div>
    </form>
  );
}
