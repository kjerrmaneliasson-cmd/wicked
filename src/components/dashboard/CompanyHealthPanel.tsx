"use client";

import type { CompanyHealthResult } from "@/modules/health";

export function CompanyHealthPanel({ health }: { health: CompanyHealthResult }) {
  const tone =
    health.band === "excellent" || health.band === "good"
      ? "text-ok"
      : health.band === "risk"
        ? "text-warn"
        : "text-danger";
  const followTone =
    health.followPlan.band === "excellent" || health.followPlan.band === "good"
      ? "text-ok"
      : health.followPlan.band === "risk"
        ? "text-warn"
        : "text-danger";

  return (
    <section className="rounded-[var(--radius)] border border-border bg-surface p-5 shadow-[var(--shadow)]">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="text-sm font-medium text-ink-muted">Företagshälsa idag</p>
          <p className={`display mt-1 text-5xl font-semibold tabular ${tone}`}>
            {health.score}
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            {health.bandLabel} · 0–100
          </p>
          <div className="mt-2 h-3 w-40 overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full rounded-full bg-accent transition-all"
              style={{ width: `${health.score}%` }}
            />
          </div>
        </div>
        <div className="rounded-[var(--radius)] border border-accent/30 bg-accent-soft/30 px-3 py-3">
          <p className="text-sm font-medium text-accent">
            Om du följer planen
          </p>
          <p
            className={`display mt-1 text-4xl font-semibold tabular ${followTone}`}
          >
            {health.followPlan.score}
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            {health.followPlan.bandLabel}
            {health.followPlan.delta !== 0
              ? ` · ${health.followPlan.delta > 0 ? "+" : ""}${health.followPlan.delta}`
              : ""}
          </p>
          <p className="mt-2 text-xs text-ink-muted">
            {health.followPlan.summary}
          </p>
        </div>
      </div>
      <p className="mt-4 max-w-3xl text-sm leading-relaxed text-ink">
        {health.explanation}
      </p>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {health.factors.map((f) => (
          <li
            key={f.id}
            className="rounded-[var(--radius)] border border-border bg-surface-muted/50 px-3 py-2"
          >
            <p className="text-xs text-ink-muted">{f.label}</p>
            <p className="tabular text-sm font-semibold text-ink">{f.score}</p>
            <p className="mt-0.5 text-xs text-ink-muted">{f.detail}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
