"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Boton, Entrada } from "@/components/ui";
import { hoyEcuador } from "@/lib/atenciones";
import { PERIODOS, type Periodo } from "@/lib/reportes";

/** Periodos rápidos y rango personalizado (en la URL). */
export function SelectorPeriodo({ periodo, desde, hasta }: { periodo: Periodo | ""; desde: string; hasta: string }) {
  const router = useRouter();
  const ruta = usePathname();
  const [cargando, iniciar] = useTransition();
  const [rango, setRango] = useState({ desde, hasta });
  const [error, setError] = useState("");

  const ir = (q: string) => iniciar(() => router.replace(`${ruta}?${q}`, { scroll: false }));

  function aplicarRango(ev: React.FormEvent) {
    ev.preventDefault();
    if (!rango.desde || !rango.hasta || rango.desde > rango.hasta) return setError("Revise las fechas: «desde» debe ser anterior a «hasta».");
    if (rango.hasta > hoyEcuador()) return setError("La fecha final no puede ser futura.");
    setError("");
    ir(new URLSearchParams(rango).toString());
  }

  return (
    <div className="space-y-2 print:hidden" aria-busy={cargando}>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Periodo">
        {(Object.keys(PERIODOS) as Periodo[]).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => ir(`periodo=${p}`)}
            aria-pressed={periodo === p}
            className={`rounded-full px-3 py-1.5 text-sm font-medium ring-1 transition-colors ${
              periodo === p ? "bg-marca-700 text-white ring-marca-700" : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"
            }`}
          >
            {PERIODOS[p]}
          </button>
        ))}
      </div>
      <form onSubmit={aplicarRango} className="flex flex-wrap items-end gap-2">
        <label className="block">
          <span className="mb-1 block text-xs text-slate-500">Desde</span>
          <Entrada type="date" value={rango.desde} min="2020-01-01" max={hoyEcuador()} onChange={(e) => setRango((r) => ({ ...r, desde: e.target.value }))} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-500">Hasta</span>
          <Entrada type="date" value={rango.hasta} min="2020-01-01" max={hoyEcuador()} onChange={(e) => setRango((r) => ({ ...r, hasta: e.target.value }))} />
        </label>
        <Boton type="submit" variante="secundario" disabled={cargando}>
          Aplicar
        </Boton>
      </form>
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
