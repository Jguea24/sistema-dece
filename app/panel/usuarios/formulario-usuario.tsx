"use client";

import { useActionState, useEffect, useState } from "react";
import { crearUsuario, editarUsuario } from "./acciones";
import { Aviso, Boton, Campo, Entrada, Selector } from "@/components/ui";
import { NOMBRE_ROL, ROLES, type EstadoFormulario, type UsuarioConCorreo } from "@/lib/tipos";
import { validarDatosUsuario } from "@/lib/validacion";

const estadoInicial: EstadoFormulario = { ok: false };

/** Formulario de creación (sin `usuario`) o edición (con `usuario`). */
export function FormularioUsuario({
  usuario,
  esUsuarioActual,
  alTerminar,
  alCancelar,
}: {
  usuario?: UsuarioConCorreo;
  esUsuarioActual: boolean;
  alTerminar: (mensaje: string) => void;
  alCancelar: () => void;
}) {
  const esEdicion = Boolean(usuario);
  const [estado, accion, enviando] = useActionState(esEdicion ? editarUsuario : crearUsuario, estadoInicial);
  const [erroresCliente, setErroresCliente] = useState<Record<string, string | undefined>>({});

  // Al guardar con éxito, cerrar y avisar
  useEffect(() => {
    if (estado.ok) alTerminar(estado.mensaje ?? "Guardado.");
  }, [estado, alTerminar]);

  // Validación en el cliente (la misma lógica que en el servidor)
  function validar(evento: React.FormEvent<HTMLFormElement>) {
    const { errores } = validarDatosUsuario(Object.fromEntries(new FormData(evento.currentTarget)), !esEdicion);
    setErroresCliente(errores);
    if (Object.keys(errores).length > 0) evento.preventDefault();
  }

  // Los errores del cliente tienen prioridad; luego los del servidor
  const errores = { ...estado.errores, ...erroresCliente };
  // Valor inicial de cada campo: lo último enviado (si hubo error) o el dato guardado
  const valor = (campo: "nombres" | "apellidos" | "cedula" | "correo" | "rol") => estado.valores?.[campo] ?? usuario?.[campo];
  const propsError = (campo: string) => ({
    "aria-invalid": Boolean(errores[campo]),
    "aria-describedby": errores[campo] ? `${campo}-error` : undefined,
  });

  return (
    <form action={accion} onSubmit={validar} noValidate className="space-y-4">
      {usuario && <input type="hidden" name="id" value={usuario.id} />}
      {estado.mensaje && !estado.ok && <Aviso tipo="error">{estado.mensaje}</Aviso>}

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Nombres" htmlFor="nombres" error={errores.nombres}>
          <Entrada id="nombres" name="nombres" defaultValue={valor("nombres")} maxLength={100} autoComplete="off" {...propsError("nombres")} />
        </Campo>
        <Campo etiqueta="Apellidos" htmlFor="apellidos" error={errores.apellidos}>
          <Entrada id="apellidos" name="apellidos" defaultValue={valor("apellidos")} maxLength={100} autoComplete="off" {...propsError("apellidos")} />
        </Campo>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Cédula" htmlFor="cedula" error={errores.cedula} ayuda="10 dígitos, sin guion.">
          <Entrada
            id="cedula"
            name="cedula"
            inputMode="numeric"
            pattern="\d{10}"
            maxLength={10}
            defaultValue={valor("cedula")}
            autoComplete="off"
            {...propsError("cedula")}
          />
        </Campo>
        <Campo
          etiqueta="Rol"
          htmlFor="rol"
          error={errores.rol}
          ayuda={esUsuarioActual ? "No puede cambiar su propio rol." : undefined}
        >
          {esUsuarioActual && <input type="hidden" name="rol" value={usuario?.rol} />}
          <Selector
            id="rol"
            name={esUsuarioActual ? undefined : "rol"}
            defaultValue={valor("rol") ?? "docente"}
            disabled={esUsuarioActual}
            {...propsError("rol")}
          >
            {ROLES.map((rol) => (
              <option key={rol} value={rol}>
                {NOMBRE_ROL[rol]}
              </option>
            ))}
          </Selector>
        </Campo>
      </div>

      <Campo etiqueta="Correo electrónico" htmlFor="correo" error={errores.correo}>
        <Entrada id="correo" name="correo" type="email" defaultValue={valor("correo")} autoComplete="off" {...propsError("correo")} />
      </Campo>

      {!esEdicion && (
        <Campo
          etiqueta="Contraseña temporal"
          htmlFor="contrasena"
          error={errores.contrasena}
          ayuda="Mínimo 10 caracteres, con mayúscula, minúscula y número. Entréguela de forma segura."
        >
          <Entrada id="contrasena" name="contrasena" type="password" autoComplete="new-password" maxLength={72} {...propsError("contrasena")} />
        </Campo>
      )}

      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Boton type="button" variante="secundario" onClick={alCancelar} disabled={enviando}>
          Cancelar
        </Boton>
        <Boton type="submit" disabled={enviando}>
          {enviando ? "Guardando…" : esEdicion ? "Guardar cambios" : "Crear usuario"}
        </Boton>
      </div>
    </form>
  );
}
