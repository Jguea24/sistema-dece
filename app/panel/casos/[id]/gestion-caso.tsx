"use client";

import { useState, useTransition } from "react";
import { actualizarCaso, cambiarEstadoCaso } from "../acciones";
import { AreaTexto, Aviso, Boton, Campo, Selector } from "@/components/ui";
import { ESTADOS_CASO, PRIORIDADES, type EstadoCaso, type PersonaBreve, type Prioridad } from "@/lib/casos";

/** Cambio de estado, prioridad y (solo coordinadora) reasignación del responsable. */
export function GestionCaso({
  casoId,
  estado,
  prioridad,
  profesionalId,
  responsables,
}: {
  casoId: string;
  estado: EstadoCaso;
  prioridad: Prioridad;
  profesionalId: string;
  responsables?: PersonaBreve[];
}) {
  const [pendiente, iniciar] = useTransition();
  const [error, setError] = useState("");
  const [cerrando, setCerrando] = useState(false);
  const [motivo, setMotivo] = useState("");

  function ejecutar(fn: () => Promise<{ ok: boolean; mensaje?: string }>, alTerminar?: () => void) {
    setError("");
    iniciar(async () => {
      const r = await fn();
      if (!r.ok) setError(r.mensaje ?? "No se pudo completar la operación.");
      else alTerminar?.();
    });
  }

  function cambiarEstado(nuevo: EstadoCaso) {
    if (nuevo === "cerrado") {
      if (!motivo.trim()) {
        setError("Indique el motivo de cierre.");
        return;
      }
      ejecutar(() => cambiarEstadoCaso(casoId, "cerrado", motivo), () => {
        setCerrando(false);
        setMotivo("");
      });
      return;
    }
    if (estado === "cerrado" && !window.confirm("¿Reabrir este caso?")) return;
    ejecutar(() => cambiarEstadoCaso(casoId, nuevo, ""));
  }

  return (
    <div className="space-y-4" aria-busy={pendiente}>
      {error && <Aviso tipo="error">{error}</Aviso>}

      {/* Estado */}
      <div>
        <p className="mb-2 text-sm font-medium text-slate-700">Estado del caso</p>
        {estado === "cerrado" ? (
          <Boton variante="secundario" onClick={() => cambiarEstado("en_seguimiento")} disabled={pendiente} className="w-full">
            Reabrir caso
          </Boton>
        ) : cerrando ? (
          <div className="space-y-2">
            <Campo etiqueta="Motivo de cierre" htmlFor="motivo_cierre" ayuda="Ej.: situación superada, cambio de institución, derivado y atendido.">
              <AreaTexto id="motivo_cierre" value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={2000} rows={3} autoFocus />
            </Campo>
            <div className="flex gap-2">
              <Boton variante="secundario" onClick={() => setCerrando(false)} disabled={pendiente} className="flex-1">
                Cancelar
              </Boton>
              <Boton variante="peligro" onClick={() => cambiarEstado("cerrado")} disabled={pendiente} className="flex-1">
                {pendiente ? "Cerrando…" : "Cerrar caso"}
              </Boton>
            </div>
          </div>
        ) : (
          <div className="grid gap-2">
            {estado === "abierto" && (
              <Boton onClick={() => cambiarEstado("en_seguimiento")} disabled={pendiente}>
                Pasar a {ESTADOS_CASO.en_seguimiento.toLowerCase()}
              </Boton>
            )}
            <Boton variante="peligro" onClick={() => setCerrando(true)} disabled={pendiente}>
              Cerrar caso…
            </Boton>
          </div>
        )}
      </div>

      {estado !== "cerrado" && (
        <Campo etiqueta="Prioridad" htmlFor="prioridad">
          <Selector id="prioridad" value={prioridad} disabled={pendiente} onChange={(e) => ejecutar(() => actualizarCaso(casoId, { prioridad: e.target.value }))}>
            {Object.entries(PRIORIDADES).map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </Selector>
        </Campo>
      )}

      {responsables && (
        <Campo etiqueta="Profesional responsable" htmlFor="responsable" ayuda="Al reasignar, el cambio queda registrado en la línea de tiempo.">
          <Selector
            id="responsable"
            value={profesionalId}
            disabled={pendiente}
            onChange={(e) => {
              const elegido = responsables.find((p) => p.id === e.target.value);
              if (elegido && window.confirm(`¿Reasignar el caso a ${elegido.nombres} ${elegido.apellidos}?`)) {
                ejecutar(() => actualizarCaso(casoId, { profesional_id: elegido.id }));
              }
            }}
          >
            {!responsables.some((p) => p.id === profesionalId) && <option value={profesionalId}>(Cuenta desactivada)</option>}
            {responsables.map((p) => (
              <option key={p.id} value={p.id}>
                {p.apellidos} {p.nombres}
              </option>
            ))}
          </Selector>
        </Campo>
      )}
    </div>
  );
}
