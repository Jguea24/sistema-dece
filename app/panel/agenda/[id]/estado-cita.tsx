"use client";

import { useState, useTransition } from "react";
import { cambiarEstadoCita } from "../acciones";
import { AreaTexto, Aviso, Boton, Campo } from "@/components/ui";
import type { EstadoCita } from "@/lib/citas";

/** Botones para marcar la cita como atendida, no asistió, cancelada o volver a pendiente. */
export function EstadoCitaBotones({ id, estado, esFutura }: { id: string; estado: EstadoCita; esFutura: boolean }) {
  const [pendiente, iniciar] = useTransition();
  const [error, setError] = useState("");
  const [eligiendo, setEligiendo] = useState<EstadoCita | null>(null);
  const [observacion, setObservacion] = useState("");

  function confirmar(nuevo: EstadoCita) {
    setError("");
    iniciar(async () => {
      const r = await cambiarEstadoCita(id, nuevo, observacion);
      if (!r.ok) setError(r.mensaje ?? "No se pudo cambiar el estado.");
      else {
        setEligiendo(null);
        setObservacion("");
      }
    });
  }

  if (eligiendo) {
    const textos: Partial<Record<EstadoCita, { etiqueta: string; ayuda: string; boton: string }>> = {
      atendida: { etiqueta: "Observación (opcional)", ayuda: "Si corresponde, registre luego la atención completa.", boton: "Marcar como atendida" },
      no_asistio: { etiqueta: "Observación (opcional)", ayuda: "Ej.: no se presentó; se llamó al representante sin respuesta.", boton: "Marcar como no asistió" },
      cancelada: { etiqueta: "Motivo de la cancelación", ayuda: "Ej.: el representante pidió cambiar la fecha.", boton: "Cancelar cita" },
    };
    const t = textos[eligiendo]!;
    return (
      <div className="space-y-3">
        {error && <Aviso tipo="error">{error}</Aviso>}
        <Campo etiqueta={t.etiqueta} htmlFor="observacion_estado" ayuda={t.ayuda}>
          <AreaTexto id="observacion_estado" value={observacion} onChange={(e) => setObservacion(e.target.value)} maxLength={1000} rows={3} autoFocus />
        </Campo>
        <div className="flex gap-2">
          <Boton variante="secundario" onClick={() => setEligiendo(null)} disabled={pendiente} className="flex-1">
            Volver
          </Boton>
          <Boton variante={eligiendo === "cancelada" ? "peligro" : "primario"} onClick={() => confirmar(eligiendo)} disabled={pendiente} className="flex-1">
            {pendiente ? "Guardando…" : t.boton}
          </Boton>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {error && <Aviso tipo="error">{error}</Aviso>}
      {estado === "pendiente" ? (
        <>
          {!esFutura && (
            <div className="grid grid-cols-2 gap-2">
              <Boton onClick={() => setEligiendo("atendida")} disabled={pendiente}>
                Atendida
              </Boton>
              <Boton variante="secundario" onClick={() => setEligiendo("no_asistio")} disabled={pendiente}>
                No asistió
              </Boton>
            </div>
          )}
          <Boton variante="peligro" onClick={() => setEligiendo("cancelada")} disabled={pendiente} className="w-full">
            Cancelar cita
          </Boton>
          {esFutura && <p className="text-xs text-slate-500">Podrá marcarla como atendida o no asistida desde el día de la cita.</p>}
        </>
      ) : (
        <Boton
          variante="secundario"
          onClick={() => window.confirm("¿Volver a marcar la cita como pendiente?") && confirmar("pendiente")}
          disabled={pendiente}
          className="w-full"
        >
          {pendiente ? "Guardando…" : "Volver a pendiente"}
        </Boton>
      )}
    </div>
  );
}
