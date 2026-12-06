"use client";

import Link from "next/link";
import { startTransition, useActionState, useState, type ReactNode } from "react";
import { guardarEstudiante, type EstadoFicha } from "./acciones";
import { AreaTexto, Aviso, Boton, Campo, Entrada, Selector } from "@/components/ui";
import {
  CONTACTO_VACIO,
  CURSOS,
  FICHA_VACIA,
  JORNADAS,
  MAX_CONTACTOS_ADICIONALES,
  PARALELOS,
  PARENTESCOS,
  TIPOS_DISCAPACIDAD,
  TIPOS_DOCUMENTO,
  VIVE_CON,
  validarFicha,
  type Contacto,
  type ErroresFicha,
  type FichaEstudiante,
} from "@/lib/estudiantes";

const estadoInicial: EstadoFicha = { ok: false };

// Tarjeta de sección del formulario
function Seccion({ titulo, descripcion, children }: { titulo: string; descripcion?: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
      <header className="border-b border-slate-100 px-4 py-3 sm:px-5">
        <h2 className="font-semibold text-slate-900">{titulo}</h2>
        {descripcion && <p className="mt-0.5 text-sm text-slate-500">{descripcion}</p>}
      </header>
      <div className="space-y-4 p-4 sm:p-5">{children}</div>
    </section>
  );
}

function Opciones({ opciones, vacia }: { opciones: Record<string, string>; vacia: string }) {
  return (
    <>
      <option value="">{vacia}</option>
      {Object.entries(opciones).map(([valor, etiqueta]) => (
        <option key={valor} value={valor}>
          {etiqueta}
        </option>
      ))}
    </>
  );
}

export function FormularioEstudiante({ id, inicial }: { id?: string; inicial?: FichaEstudiante }) {
  const [ficha, setFicha] = useState<FichaEstudiante>(inicial ?? FICHA_VACIA);
  const [erroresCliente, setErroresCliente] = useState<ErroresFicha>({});
  const [estado, accion, enviando] = useActionState(guardarEstudiante, estadoInicial);

  // Errores del cliente primero; si no hay, los del servidor
  const errores = Object.keys(erroresCliente).length > 0 ? erroresCliente : (estado.errores ?? {});
  const error = (ruta: string) => errores[ruta];
  const invalido = (ruta: string) => ({
    "aria-invalid": Boolean(errores[ruta]),
    "aria-describedby": errores[ruta] ? `${ruta}-error` : undefined,
  });

  // Actualizadores de cada sección
  const setEstudiante = (campo: keyof FichaEstudiante["estudiante"], valor: string) =>
    setFicha((f) => ({ ...f, estudiante: { ...f.estudiante, [campo]: valor } }));
  const setRelevantes = <K extends keyof FichaEstudiante["relevantes"]>(campo: K, valor: FichaEstudiante["relevantes"][K]) =>
    setFicha((f) => ({ ...f, relevantes: { ...f.relevantes, [campo]: valor } }));
  const setRepresentante = (campo: keyof Contacto, valor: string) =>
    setFicha((f) => ({ ...f, representante: { ...f.representante, [campo]: valor } }));
  const setContacto = (indice: number, campo: keyof Contacto, valor: string) =>
    setFicha((f) => ({ ...f, contactos: f.contactos.map((c, i) => (i === indice ? { ...c, [campo]: valor } : c)) }));

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const { errores: nuevos } = validarFicha(ficha);
    setErroresCliente(nuevos);
    if (Object.keys(nuevos).length > 0) {
      // Llevar al primer campo con error
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    startTransition(() => accion({ id, ficha }));
  }

  // Campos de un contacto (se reutiliza para el representante y los adicionales)
  function CamposContacto({ prefijo, contacto, cambiar }: { prefijo: string; contacto: Contacto; cambiar: (campo: keyof Contacto, valor: string) => void }) {
    const idCampo = (c: string) => `${prefijo}.${c}`;
    return (
      <>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombres completos" htmlFor={idCampo("nombres_completos")} error={error(idCampo("nombres_completos"))}>
            <Entrada id={idCampo("nombres_completos")} value={contacto.nombres_completos} onChange={(e) => cambiar("nombres_completos", e.target.value)} maxLength={150} autoComplete="off" {...invalido(idCampo("nombres_completos"))} />
          </Campo>
          <Campo etiqueta="Parentesco" htmlFor={idCampo("parentesco")} error={error(idCampo("parentesco"))}>
            <Selector id={idCampo("parentesco")} value={contacto.parentesco} onChange={(e) => cambiar("parentesco", e.target.value)} {...invalido(idCampo("parentesco"))}>
              <Opciones opciones={PARENTESCOS} vacia="Seleccione…" />
            </Selector>
          </Campo>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Campo etiqueta="Teléfono" htmlFor={idCampo("telefono")} error={error(idCampo("telefono"))} ayuda="Ej.: 0991234567">
            <Entrada id={idCampo("telefono")} type="tel" inputMode="tel" value={contacto.telefono} onChange={(e) => cambiar("telefono", e.target.value)} maxLength={20} autoComplete="off" {...invalido(idCampo("telefono"))} />
          </Campo>
          <Campo etiqueta="Teléfono alterno (opcional)" htmlFor={idCampo("telefono_alterno")} error={error(idCampo("telefono_alterno"))}>
            <Entrada id={idCampo("telefono_alterno")} type="tel" inputMode="tel" value={contacto.telefono_alterno} onChange={(e) => cambiar("telefono_alterno", e.target.value)} maxLength={20} autoComplete="off" {...invalido(idCampo("telefono_alterno"))} />
          </Campo>
          <Campo etiqueta="Cédula o documento (opcional)" htmlFor={idCampo("numero_documento")} error={error(idCampo("numero_documento"))}>
            <Entrada id={idCampo("numero_documento")} value={contacto.numero_documento} onChange={(e) => cambiar("numero_documento", e.target.value)} maxLength={20} autoComplete="off" {...invalido(idCampo("numero_documento"))} />
          </Campo>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Correo (opcional)" htmlFor={idCampo("correo")} error={error(idCampo("correo"))}>
            <Entrada id={idCampo("correo")} type="email" value={contacto.correo} onChange={(e) => cambiar("correo", e.target.value)} maxLength={254} autoComplete="off" {...invalido(idCampo("correo"))} />
          </Campo>
          <Campo etiqueta="Dirección (opcional)" htmlFor={idCampo("direccion")} error={error(idCampo("direccion"))}>
            <Entrada id={idCampo("direccion")} value={contacto.direccion} onChange={(e) => cambiar("direccion", e.target.value)} maxLength={300} autoComplete="off" {...invalido(idCampo("direccion"))} />
          </Campo>
        </div>
      </>
    );
  }

  const { estudiante: est, relevantes: rel } = ficha;

  return (
    <form onSubmit={enviar} noValidate className="space-y-5">
      {estado.mensaje && !estado.ok && <Aviso tipo="error">{estado.mensaje}</Aviso>}
      {Object.keys(erroresCliente).length > 0 && <Aviso tipo="error">Revise los campos marcados en rojo.</Aviso>}

      {/* 1. Datos del estudiante */}
      <Seccion titulo="Datos del estudiante">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombres" htmlFor="estudiante.nombres" error={error("estudiante.nombres")}>
            <Entrada id="estudiante.nombres" value={est.nombres} onChange={(e) => setEstudiante("nombres", e.target.value)} maxLength={100} autoComplete="off" {...invalido("estudiante.nombres")} />
          </Campo>
          <Campo etiqueta="Apellidos" htmlFor="estudiante.apellidos" error={error("estudiante.apellidos")}>
            <Entrada id="estudiante.apellidos" value={est.apellidos} onChange={(e) => setEstudiante("apellidos", e.target.value)} maxLength={100} autoComplete="off" {...invalido("estudiante.apellidos")} />
          </Campo>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Campo etiqueta="Tipo de documento" htmlFor="estudiante.tipo_documento" error={error("estudiante.tipo_documento")}>
            <Selector id="estudiante.tipo_documento" value={est.tipo_documento} onChange={(e) => setEstudiante("tipo_documento", e.target.value)} {...invalido("estudiante.tipo_documento")}>
              {Object.entries(TIPOS_DOCUMENTO).map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </Selector>
          </Campo>
          <Campo
            etiqueta={est.tipo_documento === "cedula" ? "Número de cédula" : "Número de documento"}
            htmlFor="estudiante.numero_documento"
            error={error("estudiante.numero_documento")}
            ayuda={est.tipo_documento === "cedula" ? "10 dígitos, sin guion." : "Para estudiantes sin cédula ecuatoriana."}
          >
            <Entrada
              id="estudiante.numero_documento"
              value={est.numero_documento}
              onChange={(e) => setEstudiante("numero_documento", e.target.value)}
              inputMode={est.tipo_documento === "cedula" ? "numeric" : "text"}
              maxLength={est.tipo_documento === "cedula" ? 10 : 20}
              autoComplete="off"
              {...invalido("estudiante.numero_documento")}
            />
          </Campo>
          <Campo etiqueta="Fecha de nacimiento (opcional)" htmlFor="estudiante.fecha_nacimiento" error={error("estudiante.fecha_nacimiento")}>
            <Entrada id="estudiante.fecha_nacimiento" type="date" value={est.fecha_nacimiento} onChange={(e) => setEstudiante("fecha_nacimiento", e.target.value)} min="1990-01-01" {...invalido("estudiante.fecha_nacimiento")} />
          </Campo>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <Campo etiqueta="Curso" htmlFor="estudiante.curso" error={error("estudiante.curso")}>
            <Selector id="estudiante.curso" value={est.curso} onChange={(e) => setEstudiante("curso", e.target.value)} {...invalido("estudiante.curso")}>
              <Opciones opciones={CURSOS} vacia="Seleccione…" />
            </Selector>
          </Campo>
          <Campo etiqueta="Paralelo" htmlFor="estudiante.paralelo" error={error("estudiante.paralelo")}>
            <Selector id="estudiante.paralelo" value={est.paralelo} onChange={(e) => setEstudiante("paralelo", e.target.value)} {...invalido("estudiante.paralelo")}>
              <option value="">Seleccione…</option>
              {PARALELOS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Selector>
          </Campo>
          <div className="col-span-2 sm:col-span-1">
            <Campo etiqueta="Jornada" htmlFor="estudiante.jornada" error={error("estudiante.jornada")}>
              <Selector id="estudiante.jornada" value={est.jornada} onChange={(e) => setEstudiante("jornada", e.target.value)} {...invalido("estudiante.jornada")}>
                <Opciones opciones={JORNADAS} vacia="Seleccione…" />
              </Selector>
            </Campo>
          </div>
        </div>
      </Seccion>

      {/* 2. Representante legal */}
      <Seccion titulo="Representante legal" descripcion="Persona responsable legalmente del estudiante.">
        {CamposContacto({ prefijo: "representante", contacto: ficha.representante, cambiar: setRepresentante })}
      </Seccion>

      {/* 3. Otros contactos */}
      <Seccion titulo="Otros contactos" descripcion={`Opcional. Hasta ${MAX_CONTACTOS_ADICIONALES} personas a quienes llamar en caso necesario.`}>
        {ficha.contactos.length === 0 && <p className="text-sm text-slate-500">No hay contactos adicionales.</p>}
        {ficha.contactos.map((contacto, i) => (
          <fieldset key={i} className="space-y-4 rounded-md border border-slate-200 p-3 sm:p-4">
            <div className="flex items-center justify-between">
              <legend className="text-sm font-semibold text-slate-700">Contacto {i + 1}</legend>
              <button
                type="button"
                onClick={() => setFicha((f) => ({ ...f, contactos: f.contactos.filter((_, j) => j !== i) }))}
                className="rounded-md px-2 py-1 text-sm font-medium text-red-700 hover:bg-red-50"
              >
                Quitar
              </button>
            </div>
            {CamposContacto({ prefijo: `contactos.${i}`, contacto, cambiar: (campo, valor) => setContacto(i, campo, valor) })}
          </fieldset>
        ))}
        {ficha.contactos.length < MAX_CONTACTOS_ADICIONALES && (
          <Boton type="button" variante="secundario" onClick={() => setFicha((f) => ({ ...f, contactos: [...f.contactos, { ...CONTACTO_VACIO }] }))}>
            <span aria-hidden>+</span> Agregar contacto
          </Boton>
        )}
      </Seccion>

      {/* 4. Datos relevantes */}
      <Seccion titulo="Datos relevantes" descripcion="Información confidencial: solo la coordinación del DECE puede verla.">
        <label className="flex cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            checked={rel.tiene_discapacidad}
            onChange={(e) => setRelevantes("tiene_discapacidad", e.target.checked)}
            className="h-5 w-5 rounded border-slate-300 accent-marca-700"
          />
          <span className="text-sm font-medium text-slate-700">Tiene alguna discapacidad</span>
        </label>
        {rel.tiene_discapacidad && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Tipo de discapacidad" htmlFor="relevantes.tipo_discapacidad" error={error("relevantes.tipo_discapacidad")}>
              <Selector id="relevantes.tipo_discapacidad" value={rel.tipo_discapacidad} onChange={(e) => setRelevantes("tipo_discapacidad", e.target.value)} {...invalido("relevantes.tipo_discapacidad")}>
                <Opciones opciones={TIPOS_DISCAPACIDAD} vacia="Seleccione…" />
              </Selector>
            </Campo>
            <Campo etiqueta="Porcentaje (carné, opcional)" htmlFor="relevantes.porcentaje_discapacidad" error={error("relevantes.porcentaje_discapacidad")}>
              <Entrada id="relevantes.porcentaje_discapacidad" inputMode="numeric" value={rel.porcentaje_discapacidad} onChange={(e) => setRelevantes("porcentaje_discapacidad", e.target.value.replace(/\D/g, ""))} maxLength={3} {...invalido("relevantes.porcentaje_discapacidad")} />
            </Campo>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Enfermedades o condiciones de salud" htmlFor="relevantes.enfermedades" error={error("relevantes.enfermedades")}>
            <AreaTexto id="relevantes.enfermedades" value={rel.enfermedades} onChange={(e) => setRelevantes("enfermedades", e.target.value)} maxLength={1000} rows={3} />
          </Campo>
          <Campo etiqueta="Medicación" htmlFor="relevantes.medicacion" error={error("relevantes.medicacion")}>
            <AreaTexto id="relevantes.medicacion" value={rel.medicacion} onChange={(e) => setRelevantes("medicacion", e.target.value)} maxLength={1000} rows={3} />
          </Campo>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="¿Con quién vive?" htmlFor="relevantes.vive_con" error={error("relevantes.vive_con")}>
            <Selector id="relevantes.vive_con" value={rel.vive_con} onChange={(e) => setRelevantes("vive_con", e.target.value)} {...invalido("relevantes.vive_con")}>
              <Opciones opciones={VIVE_CON} vacia="Sin especificar" />
            </Selector>
          </Campo>
          <Campo
            etiqueta={rel.vive_con === "otro" ? "Detalle (obligatorio)" : "Detalle (opcional)"}
            htmlFor="relevantes.vive_con_detalle"
            error={error("relevantes.vive_con_detalle")}
          >
            <Entrada id="relevantes.vive_con_detalle" value={rel.vive_con_detalle} onChange={(e) => setRelevantes("vive_con_detalle", e.target.value)} maxLength={300} placeholder="Ej.: vive con su tía materna" {...invalido("relevantes.vive_con_detalle")} />
          </Campo>
        </div>
        <Campo etiqueta="Observaciones" htmlFor="relevantes.observaciones" error={error("relevantes.observaciones")}>
          <AreaTexto id="relevantes.observaciones" value={rel.observaciones} onChange={(e) => setRelevantes("observaciones", e.target.value)} maxLength={2000} rows={3} />
        </Campo>
      </Seccion>

      {/* Acciones (fijas abajo en celular) */}
      <div className="sticky bottom-0 -mx-4 flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:flex-row sm:justify-end sm:border-0 sm:bg-transparent sm:p-0">
        <Link
          href={id ? `/panel/estudiantes/${id}` : "/panel/estudiantes"}
          className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Cancelar
        </Link>
        <Boton type="submit" disabled={enviando}>
          {enviando ? "Guardando…" : id ? "Guardar cambios" : "Registrar estudiante"}
        </Boton>
      </div>
    </form>
  );
}
