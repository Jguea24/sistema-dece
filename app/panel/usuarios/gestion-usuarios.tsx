"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { cambiarEstadoUsuario } from "./acciones";
import { FormularioUsuario } from "./formulario-usuario";
import { Aviso, Boton, Entrada } from "@/components/ui";
import { NOMBRE_ROL, type UsuarioConCorreo } from "@/lib/tipos";

type Modal = { tipo: "crear" } | { tipo: "editar"; usuario: UsuarioConCorreo } | null;

// Quita tildes y pasa a minúsculas para comparar
function normalizar(texto: string) {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function GestionUsuarios({ usuarios, idActual }: { usuarios: UsuarioConCorreo[]; idActual: string }) {
  const [busqueda, setBusqueda] = useState("");
  const busquedaDiferida = useDeferredValue(busqueda);
  const [modal, setModal] = useState<Modal>(null);
  const [aviso, setAviso] = useState<{ tipo: "exito" | "error"; texto: string } | null>(null);
  const [pendiente, iniciarTransicion] = useTransition();
  const [idProcesando, setIdProcesando] = useState<string | null>(null);

  // Filtrar por nombre, apellido o cédula
  const filtrados = useMemo(() => {
    const termino = normalizar(busquedaDiferida.trim());
    if (!termino) return usuarios;
    return usuarios.filter((u) =>
      normalizar(`${u.nombres} ${u.apellidos} ${u.apellidos} ${u.nombres} ${u.cedula}`).includes(termino),
    );
  }, [usuarios, busquedaDiferida]);

  const cerrarModal = useCallback(() => setModal(null), []);
  const alTerminar = useCallback((mensaje: string) => {
    setModal(null);
    setAviso({ tipo: "exito", texto: mensaje });
  }, []);

  function alternarEstado(usuario: UsuarioConCorreo) {
    const activar = !usuario.activo;
    const nombre = `${usuario.nombres} ${usuario.apellidos}`;
    const confirmado = window.confirm(
      activar
        ? `¿Activar la cuenta de ${nombre}? Podrá volver a iniciar sesión.`
        : `¿Desactivar la cuenta de ${nombre}? Su sesión se cerrará y no podrá ingresar.`,
    );
    if (!confirmado) return;

    setIdProcesando(usuario.id);
    iniciarTransicion(async () => {
      const resultado = await cambiarEstadoUsuario(usuario.id, activar);
      setAviso({ tipo: resultado.ok ? "exito" : "error", texto: resultado.mensaje ?? "" });
      setIdProcesando(null);
    });
  }

  return (
    <div className="space-y-4">
      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:w-80">
          <label htmlFor="buscar" className="sr-only">
            Buscar por nombre o cédula
          </label>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden>
            <path strokeLinecap="round" d="m21 21-4.3-4.3M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14Z" />
          </svg>
          <Entrada
            id="buscar"
            type="search"
            placeholder="Buscar por nombre o cédula"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="pl-9"
          />
        </div>
        <Boton
          onClick={() => {
            setAviso(null);
            setModal({ tipo: "crear" });
          }}
        >
          <span aria-hidden>+</span> Nuevo usuario
        </Boton>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        {filtrados.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-slate-500">
            {usuarios.length === 0 ? "Aún no hay usuarios registrados." : "No se encontraron usuarios con esa búsqueda."}
          </p>
        ) : (
          <>
            {/* Tabla (escritorio) */}
            <table className="hidden w-full text-left text-sm md:table">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <tr>
                  <th scope="col" className="px-4 py-3">Nombre</th>
                  <th scope="col" className="px-4 py-3">Cédula</th>
                  <th scope="col" className="px-4 py-3">Rol</th>
                  <th scope="col" className="px-4 py-3">Estado</th>
                  <th scope="col" className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtrados.map((u) => (
                  <tr key={u.id} className={u.activo ? "" : "bg-slate-50/70"}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">
                        {u.apellidos} {u.nombres}
                        {u.id === idActual && <span className="ml-2 text-xs font-normal text-slate-500">(usted)</span>}
                      </p>
                      <p className="text-xs text-slate-500">{u.correo}</p>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-700">{u.cedula}</td>
                    <td className="px-4 py-3 text-slate-700">{NOMBRE_ROL[u.rol]}</td>
                    <td className="px-4 py-3">
                      <EtiquetaEstado activo={u.activo} />
                    </td>
                    <td className="px-4 py-3">
                      <AccionesFila
                        usuario={u}
                        esActual={u.id === idActual}
                        procesando={pendiente && idProcesando === u.id}
                        alEditar={() => {
                          setAviso(null);
                          setModal({ tipo: "editar", usuario: u });
                        }}
                        alAlternar={() => alternarEstado(u)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Tarjetas (celular) */}
            <ul className="divide-y divide-slate-100 md:hidden">
              {filtrados.map((u) => (
                <li key={u.id} className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900">
                        {u.apellidos} {u.nombres}
                        {u.id === idActual && <span className="ml-1 text-xs font-normal text-slate-500">(usted)</span>}
                      </p>
                      <p className="truncate text-xs text-slate-500">{u.correo}</p>
                    </div>
                    <EtiquetaEstado activo={u.activo} />
                  </div>
                  <p className="text-sm text-slate-600">
                    <span className="tabular-nums">{u.cedula}</span> · {NOMBRE_ROL[u.rol]}
                  </p>
                  <AccionesFila
                    usuario={u}
                    esActual={u.id === idActual}
                    procesando={pendiente && idProcesando === u.id}
                    alEditar={() => {
                      setAviso(null);
                      setModal({ tipo: "editar", usuario: u });
                    }}
                    alAlternar={() => alternarEstado(u)}
                  />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <p className="text-xs text-slate-500">
        {filtrados.length} de {usuarios.length} usuario{usuarios.length === 1 ? "" : "s"}
      </p>

      {modal && (
        <Dialogo titulo={modal.tipo === "crear" ? "Nuevo usuario" : "Editar usuario"} alCerrar={cerrarModal}>
          <FormularioUsuario
            key={modal.tipo === "editar" ? modal.usuario.id : "nuevo"}
            usuario={modal.tipo === "editar" ? modal.usuario : undefined}
            esUsuarioActual={modal.tipo === "editar" && modal.usuario.id === idActual}
            alTerminar={alTerminar}
            alCancelar={cerrarModal}
          />
        </Dialogo>
      )}
    </div>
  );
}

function EtiquetaEstado({ activo }: { activo: boolean }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium ${
        activo ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-slate-100 text-slate-600 ring-1 ring-slate-200"
      }`}
    >
      {activo ? "Activo" : "Inactivo"}
    </span>
  );
}

function AccionesFila({
  usuario,
  esActual,
  procesando,
  alEditar,
  alAlternar,
}: {
  usuario: UsuarioConCorreo;
  esActual: boolean;
  procesando: boolean;
  alEditar: () => void;
  alAlternar: () => void;
}) {
  return (
    <div className="flex gap-2 md:justify-end">
      <Boton variante="secundario" className="px-3 py-1.5" onClick={alEditar}>
        Editar
      </Boton>
      {!esActual && (
        <Boton
          variante={usuario.activo ? "peligro" : "secundario"}
          className="px-3 py-1.5"
          onClick={alAlternar}
          disabled={procesando}
        >
          {procesando ? "Procesando…" : usuario.activo ? "Desactivar" : "Activar"}
        </Boton>
      )}
    </div>
  );
}

/** Ventana modal accesible basada en <dialog>. */
function Dialogo({ titulo, alCerrar, children }: { titulo: string; alCerrar: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialogo = ref.current;
    dialogo?.showModal();
    return () => dialogo?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        alCerrar();
      }}
      aria-labelledby="titulo-dialogo"
      className="m-auto w-[calc(100%-2rem)] max-w-xl rounded-lg bg-white p-0 shadow-xl backdrop:bg-slate-900/50"
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
        <h2 id="titulo-dialogo" className="text-lg font-semibold text-slate-900">
          {titulo}
        </h2>
        <button type="button" onClick={alCerrar} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Cerrar">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5" aria-hidden>
            <path strokeLinecap="round" d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      <div className="max-h-[75vh] overflow-y-auto px-5 py-5">{children}</div>
    </dialog>
  );
}
