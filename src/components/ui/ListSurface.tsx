import type { ReactNode } from "react";

/** Standardyta för formulär/block på list-sidor. */
export function ModuleCard({
  children,
  className = "",
  title,
}: {
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <div
      className={`rounded-[var(--radius)] border border-border bg-surface p-5 ${className}`}
    >
      {title ? (
        <h2 className="display mb-3 text-xl font-semibold text-ink">{title}</h2>
      ) : null}
      {children}
    </div>
  );
}

/** Enhetlig divide-y-lista (samma mönster som kundfakturor). */
export function DivideList({ children }: { children: ReactNode }) {
  return (
    <ul className="divide-y divide-border rounded-[var(--radius)] border border-border bg-surface">
      {children}
    </ul>
  );
}

/** Kort sammanfattningsrad ovanför listor. */
export function SummaryStrip({ children }: { children: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap gap-x-6 gap-y-2 rounded-[var(--radius)] border border-border bg-surface-muted/40 px-4 py-3 text-sm text-ink-muted">
      {children}
    </div>
  );
}
