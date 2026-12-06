"use client";

import { useActionState, useState, type ReactNode } from "react";
import { iniciarSesion } from "./acciones";
import type { EstadoFormulario } from "@/lib/tipos";

const estadoInicial: EstadoFormulario = { ok: false };
const REGEX_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Iconos de trazo (estilo Lucide), decorativos
function Icono({ children, className = "h-[18px] w-[18px]" }: { children: ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {children}
    </svg>
  );
}

// Contenedor de campo con icono a la izquierda y control opcional a la derecha
function CajaCampo({ icono, error, children }: { icono: ReactNode; error?: boolean; children: ReactNode }) {
  return (
    <div
      className={`flex h-11 items-center rounded-lg border bg-white transition-[border-color,box-shadow] duration-200 focus-within:shadow-[0_0_0_3px_rgb(74_119_174/0.14)] ${
        error ? "border-red-400 focus-within:border-red-500" : "border-slate-300 focus-within:border-marca-500"
      }`}
    >
      <span className="grid w-10 shrink-0 place-items-center text-slate-500">{icono}</span>
      {children}
    </div>
  );
}

const claseEntrada =
  "h-full min-w-0 flex-1 bg-transparent pr-3 text-base text-tinta placeholder:text-slate-400 focus:outline-none md:text-sm";

export function FormularioLogin() {
  const [estado, accion, enviando] = useActionState(iniciarSesion, estadoInicial);
  const [erroresCliente, setErroresCliente] = useState<Record<string, string>>({});
  const [verContrasena, setVerContrasena] = useState(false);

  // Validación en el cliente antes de enviar
  function validar(evento: React.FormEvent<HTMLFormElement>) {
    const datos = new FormData(evento.currentTarget);
    const errores: Record<string, string> = {};
    if (!REGEX_CORREO.test(String(datos.get("correo") ?? "").trim())) errores.correo = "Ingrese un correo electrónico válido.";
    if (!datos.get("contrasena")) errores.contrasena = "Ingrese su contraseña.";
    setErroresCliente(errores);
    if (Object.keys(errores).length > 0) evento.preventDefault();
  }

  const errores = { ...estado.errores, ...erroresCliente };

  return (
    <form action={accion} onSubmit={validar} noValidate className="min-w-0 space-y-3 bajo:space-y-2.5">
      {estado.mensaje && (
        <div role="alert" className="flex gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] leading-snug text-red-800">
          <Icono className="mt-0.5 h-4 w-4 shrink-0">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8v4.5M12 16h.01" />
          </Icono>
          <span>{estado.mensaje}</span>
        </div>
      )}

      {/* Correo */}
      <div className="space-y-1">
        <label htmlFor="correo" className="block text-[13px] font-semibold text-tinta">
          Correo institucional
        </label>
        <CajaCampo
          error={Boolean(errores.correo)}
          icono={
            <Icono>
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </Icono>
          }
        >
          <input
            id="correo"
            name="correo"
            type="email"
            inputMode="email"
            autoComplete="username"
            placeholder="nombre@institucion.edu.ec"
            defaultValue={estado.valores?.correo}
            required
            aria-invalid={Boolean(errores.correo)}
            aria-describedby={errores.correo ? "correo-error" : undefined}
            className={claseEntrada}
          />
        </CajaCampo>
        {errores.correo && (
          <p id="correo-error" className="text-xs text-red-700">
            {errores.correo}
          </p>
        )}
      </div>

      {/* Contraseña con mostrar/ocultar */}
      <div className="space-y-1">
        <label htmlFor="contrasena" className="block text-[13px] font-semibold text-tinta">
          Contraseña
        </label>
        <CajaCampo
          error={Boolean(errores.contrasena)}
          icono={
            <Icono>
              <rect x="4" y="10" width="16" height="11" rx="2" />
              <path d="M8 10V7a4 4 0 1 1 8 0v3" />
            </Icono>
          }
        >
          <input
            id="contrasena"
            name="contrasena"
            type={verContrasena ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Contraseña"
            required
            aria-invalid={Boolean(errores.contrasena)}
            aria-describedby={errores.contrasena ? "contrasena-error" : undefined}
            className={claseEntrada}
          />
          <button
            type="button"
            onClick={() => setVerContrasena((v) => !v)}
            aria-label={verContrasena ? "Ocultar contraseña" : "Mostrar contraseña"}
            aria-pressed={verContrasena}
            className="grid h-full w-11 shrink-0 cursor-pointer place-items-center rounded-r-lg text-slate-500 transition-colors hover:text-marca-700 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-marca-500"
          >
            {verContrasena ? (
              <Icono>
                <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A10 10 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-3 3.9M6.6 6.6C3.9 8.4 2.5 12 2.5 12s3.5 7 9.5 7a9.6 9.6 0 0 0 5.4-1.6" />
              </Icono>
            ) : (
              <Icono>
                <path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z" />
                <circle cx="12" cy="12" r="3" />
              </Icono>
            )}
          </button>
        </CajaCampo>
        {errores.contrasena && (
          <p id="contrasena-error" className="text-xs text-red-700">
            {errores.contrasena}
          </p>
        )}
      </div>

      {/* Institución (informativa: no se envía) */}
      <div className="space-y-1">
        <label htmlFor="institucion" className="block text-[13px] font-semibold text-tinta">
          Institución educativa
        </label>
        <CajaCampo
          icono={
            <Icono>
              <path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-5h6v5M9 9h.01M15 9h.01M9 12h.01M15 12h.01" />
            </Icono>
          }
        >
          <select
            id="institucion"
            aria-describedby="institucion-nota"
            className={`${claseEntrada} w-full cursor-pointer appearance-none truncate`}
            defaultValue="jme"
          >
            <option value="jme">U. E. Julio Moreno Espinosa</option>
          </select>
          <span className="pointer-events-none grid w-8 shrink-0 place-items-center text-slate-500">
            <Icono className="h-4 w-4">
              <path d="m7 10 5 5 5-5" />
            </Icono>
          </span>
        </CajaCampo>
        <p id="institucion-nota" className="text-[11px] leading-snug text-slate-500">
          La selección es informativa; el acceso depende de su cuenta y sus permisos.
        </p>
      </div>

      <button
        type="submit"
        disabled={enviando}
        className="mt-1 flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-marca-700 px-4 text-white shadow-[0_7px_14px_rgb(13_44_85/0.17)] transition-[background-color,box-shadow,transform] duration-200 hover:bg-marca-600 hover:shadow-[0_10px_18px_rgb(13_44_85/0.22)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-500 disabled:cursor-wait disabled:opacity-80 motion-safe:hover:-translate-y-px"
      >
        {enviando ? (
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] motion-safe:animate-spin" aria-hidden>
            <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2.5" opacity="0.25" />
            <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        ) : (
          <Icono>
            <path d="M10 17l5-5-5-5M15 12H3M13 3h5a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3h-5" />
          </Icono>
        )}
        <span className="text-xs font-bold tracking-[0.09em] uppercase">
          {enviando ? "Ingresando…" : "Iniciar sesión"}
        </span>
      </button>
    </form>
  );
}
