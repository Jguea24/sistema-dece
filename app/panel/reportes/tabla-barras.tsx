// Tabla con una columna de barras horizontales (una sola serie, un solo color).
// Cada barra va junto a su número, así la tabla ya es la vista accesible del gráfico.
import type { ReactNode } from "react";

interface Columna<T> {
  titulo: string;
  valor: (fila: T) => number;
}

export function TablaBarras<T>({
  titulo,
  descripcion,
  filas,
  etiqueta,
  barra,
  extras = [],
  vacio = "Sin datos en el periodo.",
}: {
  titulo: string;
  descripcion?: ReactNode;
  filas: T[];
  etiqueta: (fila: T) => string;
  barra: Columna<T>;
  extras?: Columna<T>[];
  vacio?: string;
}) {
  const maximo = Math.max(1, ...filas.map(barra.valor));
  const total = filas.reduce((s, f) => s + barra.valor(f), 0);

  return (
    <section className="break-inside-avoid rounded-lg border border-slate-200 bg-white shadow-sm print:shadow-none">
      <header className="border-b border-slate-100 px-4 py-3 sm:px-5">
        <h2 className="font-semibold text-slate-900">{titulo}</h2>
        {descripcion && <p className="mt-0.5 text-xs text-slate-500">{descripcion}</p>}
      </header>
      {filas.length === 0 ? (
        <p className="px-4 py-6 text-sm text-slate-500 sm:px-5">{vacio}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-500">
                <th scope="col" className="px-4 py-2 font-medium sm:pl-5">
                  &nbsp;
                </th>
                <th scope="col" className="w-full px-2 py-2 font-medium">
                  {barra.titulo}
                </th>
                {extras.map((c) => (
                  <th key={c.titulo} scope="col" className="px-3 py-2 text-right font-medium whitespace-nowrap last:pr-4 sm:last:pr-5">
                    {c.titulo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filas.map((f, i) => {
                const v = barra.valor(f);
                return (
                  <tr key={i} className="border-t border-slate-100 hover:bg-slate-50">
                    <th scope="row" className="px-4 py-1.5 text-left font-normal whitespace-nowrap text-slate-700 sm:pl-5">
                      {etiqueta(f)}
                    </th>
                    <td className="min-w-40 px-2 py-1.5" title={`${etiqueta(f)}: ${v} (${total ? Math.round((v / total) * 100) : 0} %)`}>
                      <div className="flex items-center gap-2">
                        <div className="h-3.5 flex-1">
                          {v > 0 && (
                            <div
                              className="h-full rounded-r bg-marca-700 [print-color-adjust:exact]"
                              style={{ width: `${Math.max(2, (v / maximo) * 100)}%` }}
                              aria-hidden
                            />
                          )}
                        </div>
                        <span className="w-10 text-right font-semibold text-slate-900 tabular-nums">{v}</span>
                      </div>
                    </td>
                    {extras.map((c) => (
                      <td key={c.titulo} className="px-3 py-1.5 text-right text-slate-700 tabular-nums last:pr-4 sm:last:pr-5">
                        {c.valor(f)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
            {filas.length > 1 && (
              <tfoot>
                <tr className="border-t border-slate-200 font-semibold text-slate-900">
                  <th scope="row" className="px-4 py-2 text-left sm:pl-5">
                    Total
                  </th>
                  <td className="px-2 py-2 text-right tabular-nums">{total}</td>
                  {extras.map((c) => (
                    <td key={c.titulo} className="px-3 py-2 text-right tabular-nums last:pr-4 sm:last:pr-5">
                      {filas.reduce((s, f) => s + c.valor(f), 0)}
                    </td>
                  ))}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
    </section>
  );
}
