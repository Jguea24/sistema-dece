"use client";

import { useActionState, useState } from "react";
import { iniciarSesion } from "./acciones";
import { Aviso, Boton, Campo, Entrada } from "@/components/ui";
import type { EstadoFormulario } from "@/lib/tipos";

const estadoInicial: EstadoFormulario = { ok: false };

export function FormularioLogin() {
  const [estado, accion, enviando] = useActionState(iniciarSesion, estadoInicial);
  const [erroresCliente, setErroresCliente] = useState<Record<string, string>>({});

  // Validación en el cliente antes de enviar
  function validar(evento: React.FormEvent<HTMLFormElement>) {
    const datos = new FormData(evento.currentTarget);
    const errores: Record<string, string> = {};
    const correo = String(datos.get("correo") ?? "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) errores.correo = "Ingrese un correo electrónico válido.";
    if (!datos.get("contrasena")) errores.contrasena = "Ingrese su contraseña.";
    setErroresCliente(errores);
    if (Object.keys(errores).length > 0) evento.preventDefault();
  }

  const errores = { ...estado.errores, ...erroresCliente };

  return (
    <form action={accion} onSubmit={validar} noValidate className="space-y-5">
      {estado.mensaje && <Aviso tipo="error">{estado.mensaje}</Aviso>}

      <Campo etiqueta="Correo electrónico" htmlFor="correo" error={errores.correo}>
        <Entrada
          id="correo"
          name="correo"
          type="email"
          autoComplete="username"
          required
          aria-invalid={Boolean(errores.correo)}
          aria-describedby={errores.correo ? "correo-error" : undefined}
        />
      </Campo>

      <Campo etiqueta="Contraseña" htmlFor="contrasena" error={errores.contrasena}>
        <Entrada
          id="contrasena"
          name="contrasena"
          type="password"
          autoComplete="current-password"
          required
          aria-invalid={Boolean(errores.contrasena)}
          aria-describedby={errores.contrasena ? "contrasena-error" : undefined}
        />
      </Campo>

      <Boton type="submit" disabled={enviando} className="w-full">
        {enviando ? "Ingresando…" : "Ingresar"}
      </Boton>
    </form>
  );
}
