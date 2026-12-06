"use client";

import { useState, useTransition } from "react";
import { cambiarEstadoEstudiante } from "../acciones";
import { Aviso, Boton } from "@/components/ui";

/** Marcar como inactivo (retirado) o reactivar. Pide confirmación. */
export function BotonEstado({ id, activo, nombre }: { id: string; activo: boolean; nombre: string }) {
  const [pendiente, iniciar] = useTransition();
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);

  function alternar() {
    const confirmado = window.confirm(
      activo
        ? `¿Marcar a ${nombre} como inactivo (retirado)? Su ficha se conserva y puede reactivarse.`
        : `¿Reactivar a ${nombre}?`,
    );
    if (!confirmado) return;
    iniciar(async () => {
      const r = await cambiarEstadoEstudiante(id, !activo);
      setMensaje({ ok: r.ok, texto: r.mensaje ?? "" });
    });
  }

  return (
    <div className="space-y-2">
      <Boton variante={activo ? "peligro" : "secundario"} onClick={alternar} disabled={pendiente} className="w-full sm:w-auto">
        {pendiente ? "Procesando…" : activo ? "Marcar como inactivo" : "Reactivar estudiante"}
      </Boton>
      {mensaje && !mensaje.ok && <Aviso tipo="error">{mensaje.texto}</Aviso>}
    </div>
  );
}
