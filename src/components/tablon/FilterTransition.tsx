"use client";
import { createContext, useContext, useTransition, type TransitionStartFunction } from "react";

/**
 * Comparte entre los filtros y la lista de anuncios si se está cargando un cambio de filtro,
 * para que la lista se atenúe y salga una barrita de carga en cuanto se pulsa algo
 * (en vez de quedarse quieta hasta que llega la respuesta).
 */
const Ctx = createContext<{ pending: boolean; start: TransitionStartFunction } | null>(null);

export function FilterTransition({ children }: { children: React.ReactNode }) {
  const [pending, start] = useTransition();
  return <Ctx.Provider value={{ pending, start }}>{children}</Ctx.Provider>;
}

/** La transición compartida; si no hay (fuera del tablón), una propia. */
export function useFilterTransition() {
  const own = useTransition();
  const shared = useContext(Ctx);
  return shared ? ([shared.pending, shared.start] as const) : own;
}

/** Envuelve los resultados: mientras carga, se atenúan y sale una barra que avanza. */
export function PendingResults({ children }: { children: React.ReactNode }) {
  const shared = useContext(Ctx);
  const pending = shared?.pending ?? false;
  return (
    <div aria-busy={pending} className="relative">
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-x-0 -top-2.5 h-1 overflow-hidden rounded-full transition-opacity duration-150 ${pending ? "opacity-100" : "opacity-0"}`}
      >
        <div className="barra-carga h-full w-1/3 rounded-full bg-ocre" />
      </div>
      <div className={`transition-opacity duration-200 ${pending ? "opacity-45" : "opacity-100"}`}>{children}</div>
    </div>
  );
}
