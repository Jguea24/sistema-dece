// Piezas de interfaz reutilizables (sin estado), compatibles con Server y Client Components.
import type { ComponentProps, ReactNode } from "react";

export function Campo({
  etiqueta,
  error,
  ayuda,
  children,
  htmlFor,
}: {
  etiqueta: string;
  error?: string;
  ayuda?: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-slate-700">
        {etiqueta}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} className="text-sm text-red-700">
          {error}
        </p>
      ) : ayuda ? (
        <p className="text-xs text-slate-500">{ayuda}</p>
      ) : null}
    </div>
  );
}

const claseEntrada =
  "block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 sm:text-sm shadow-sm placeholder:text-slate-400 focus:border-marca-600 focus:outline-none focus:ring-2 focus:ring-marca-600/20 disabled:bg-slate-100 aria-[invalid=true]:border-red-500";

export function Entrada({ className = "", ...props }: ComponentProps<"input">) {
  return <input className={`${claseEntrada} ${className}`} {...props} />;
}

export function AreaTexto({ className = "", ...props }: ComponentProps<"textarea">) {
  return <textarea className={`${claseEntrada} min-h-20 resize-y ${className}`} {...props} />;
}

export function Selector({ className = "", ...props }: ComponentProps<"select">) {
  return <select className={`${claseEntrada} ${className}`} {...props} />;
}

type VarianteBoton = "primario" | "secundario" | "peligro";

const clasesBoton: Record<VarianteBoton, string> = {
  primario: "bg-marca-700 text-white hover:bg-marca-800 focus-visible:outline-marca-700",
  secundario:
    "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 focus-visible:outline-slate-400",
  peligro: "border border-red-200 bg-white text-red-700 hover:bg-red-50 focus-visible:outline-red-600",
};

export function Boton({
  variante = "primario",
  className = "",
  ...props
}: ComponentProps<"button"> & { variante?: VarianteBoton }) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${clasesBoton[variante]} ${className}`}
      {...props}
    />
  );
}

export function Aviso({
  tipo,
  children,
}: {
  tipo: "error" | "exito" | "info";
  children: ReactNode;
}) {
  const estilos = {
    error: "border-red-200 bg-red-50 text-red-800",
    exito: "border-emerald-200 bg-emerald-50 text-emerald-800",
    info: "border-amber-200 bg-amber-50 text-amber-900",
  }[tipo];
  return (
    <div role={tipo === "error" ? "alert" : "status"} className={`rounded-md border px-3 py-2.5 text-sm ${estilos}`}>
      {children}
    </div>
  );
}
