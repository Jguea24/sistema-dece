"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { Selector } from "@/components/ui";
import type { PersonaBreve } from "@/lib/casos";

/** Filtro de agenda por profesional (solo coordinadora). */
export function SelectorProfesional({ responsables, actual, usuarioId }: { responsables: PersonaBreve[]; actual: string; usuarioId: string }) {
  const router = useRouter();
  const ruta = usePathname();
  const params = useSearchParams();
  const [cargando, iniciar] = useTransition();

  function cambiar(valor: string) {
    const nuevos = new URLSearchParams(params);
    if (valor) nuevos.set("profesional", valor);
    else nuevos.delete("profesional");
    iniciar(() => router.replace(`${ruta}?${nuevos}`, { scroll: false }));
  }

  return (
    <Selector aria-label="Agenda de" value={actual} onChange={(e) => cambiar(e.target.value)} aria-busy={cargando} className="sm:w-64">
      <option value="">Todas las agendas</option>
      {responsables.map((p) => (
        <option key={p.id} value={p.id}>
          {p.id === usuarioId ? "Mi agenda" : `${p.apellidos} ${p.nombres}`}
        </option>
      ))}
    </Selector>
  );
}
