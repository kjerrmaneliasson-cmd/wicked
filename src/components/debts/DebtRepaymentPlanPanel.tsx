"use client";

import Link from "next/link";
import { Money } from "@/components/ui/Money";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { DebtRepaymentPlan } from "@/lib/debt-repayment-plan";
import { formatSek } from "@/lib/format";

export function DebtRepaymentPlanPanel({
  plan,
  title = "Smidigaste återbetalningen",
  compact = false,
}: {
  plan: DebtRepaymentPlan;
  title?: string;
  compact?: boolean;
}) {
  if (plan.steps.length === 0 && plan.openDebtTotal <= 0) {
    return null;
  }

  return (
    <section
      className={`rounded-[var(--radius)] border border-border bg-surface ${compact ? "p-4" : "p-5"}`}
    >
      <h2 className="display text-xl font-semibold text-ink">{title}</h2>
      <p className="mt-1 text-sm text-ink-muted">{plan.summary}</p>
      <p className="mt-2 text-xs text-ink-muted">
        {plan.horizonDays != null
          ? `Under ${plan.horizonDays} dagar: avbetalningsplaner räknas med alla delar i perioden. Ordning: förfallna → kritiska → ränta → datum. Därefter byggkredit.`
          : "Ordning: förfallna → kritiska → ränta/avgift → tidigast datum → mindre skulder. Därefter byggkredit om något blir över."}
      </p>

      {plan.steps.length === 0 ? (
        <p className="mt-4 text-sm text-ink-muted">Inga konkreta steg just nu.</p>
      ) : (
        <ol className="mt-4 divide-y divide-border rounded-[var(--radius)] border border-border">
          {plan.steps.map((step, idx) => (
            <li
              key={`${step.kind}-${step.id}`}
              className="flex flex-col gap-2 px-3 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-ink-muted tabular">
                    {idx + 1}.
                  </span>
                  <Link
                    href={step.href}
                    className="font-medium text-ink hover:text-gold hover:underline"
                  >
                    {step.label}
                  </Link>
                  {step.overdue ? (
                    <StatusBadge label="Förfallen" tone="danger" />
                  ) : null}
                  {step.kind === "credit" ? (
                    <StatusBadge label="Kredit" tone="neutral" />
                  ) : null}
                </div>
                <p className="mt-1 text-xs text-ink-muted">{step.reason}</p>
                {step.remainingAfter > 0 ? (
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Kvar efter steget: {formatSek(step.remainingAfter)}
                  </p>
                ) : (
                  <p className="mt-0.5 text-xs text-ok">Blir betald i det här steget</p>
                )}
              </div>
              <div className="shrink-0 sm:text-right">
                <p className="text-xs text-ink-muted">Betala</p>
                <Money amount={step.payAmount} size="sm" tone="warn" />
              </div>
            </li>
          ))}
        </ol>
      )}

      {plan.availableCash > 0 ? (
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
          <span>Att fördela: {formatSek(plan.availableCash)}</span>
          <span>Föreslaget: {formatSek(plan.allocated)}</span>
          {plan.leftover > 0 ? (
            <span>Kvar efter planen: {formatSek(plan.leftover)}</span>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
