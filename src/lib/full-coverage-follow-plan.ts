import type { AppData } from "@/types";
import {
  suggestDebtRepaymentPlan,
  type DebtRepaymentPlan,
} from "@/lib/debt-repayment-plan";
import {
  calcFreeMoney,
  calcFullCoverageScenario,
  type FullCoverageInput,
  type FullCoverageScenario,
} from "@/lib/free-money";

export type FullCoverageFollowPlan = {
  coverage: FullCoverageScenario;
  plan: DebtRepaymentPlan;
  /** Summa leverantörssteg i rekommenderad plan. */
  supplierPaid: number;
  /** Summa kreditsteg i rekommenderad plan. */
  creditPaid: number;
  /**
   * Planerade skuldbetalningar i horisonten som inte får plats i potten
   * (följer du planen blir detta kvar).
   */
  unpaidDebtInHorizon: number;
  /**
   * true om leverantörsbetalningar i planen ≈ skulder i perioden
   * (eller så långt potten räcker).
   */
  debtsAligned: boolean;
  /** true om kredit efter hypotes = kreditsteget i planen (ingen separat dragning). */
  creditAligned: boolean;
};

/**
 * Full täckning + rekommenderad återbetalning för en horisont.
 * Kredit "efter" synkas med planen: amortera om planen säger så — aldrig dra mer.
 */
export function calcFullCoverageFollowPlan(
  data: AppData,
  input: FullCoverageInput,
): FullCoverageFollowPlan | null {
  const base = calcFreeMoney(data);
  const raw = calcFullCoverageScenario(data, input, base);
  if (!raw) return null;

  const pot = Math.max(0, raw.netOperating);
  const plan = suggestDebtRepaymentPlan(data, pot, {
    horizonDays: input.calendarDays,
  });

  const supplierPaid = plan.steps
    .filter((s) => s.kind === "supplier")
    .reduce((sum, s) => sum + s.payAmount, 0);
  const creditPaid = plan.steps
    .filter((s) => s.kind === "credit")
    .reduce((sum, s) => sum + s.payAmount, 0);

  const unpaidDebtInHorizon = Math.max(0, Math.round(raw.debtsInPeriod - supplierPaid));

  // Kredit enligt planen (inga rekommenderade dragningar).
  let creditAvailableAfter = raw.creditAvailableNow;
  let creditUsedAfter = raw.creditUsedNow;
  if (raw.hasCreditFacility && raw.creditLimit > 0 && creditPaid > 0) {
    creditUsedAfter = Math.max(0, raw.creditUsedNow - creditPaid);
    creditAvailableAfter = Math.min(
      raw.creditLimit,
      raw.creditAvailableNow + creditPaid,
    );
  }
  const creditChange = creditAvailableAfter - raw.creditAvailableNow;
  const creditSurplusAfter =
    raw.hasCreditFacility && creditUsedAfter <= 0 ? Math.max(0, plan.leftover) : 0;

  // Saknas till planerade skulder / periodnetto — utan att röra kreditbuffert.
  const creditBufferProtectedShortfall =
    unpaidDebtInHorizon > 0
      ? unpaidDebtInHorizon
      : raw.netAfterCosts < 0
        ? Math.round(-raw.netAfterCosts)
        : 0;

  const expectedSupplier =
    pot >= raw.debtsInPeriod
      ? Math.round(raw.debtsInPeriod)
      : Math.round(Math.min(pot, raw.debtsInPeriod));
  const debtsAligned = Math.abs(supplierPaid - expectedSupplier) <= 1;

  const expectedCredit =
    pot > raw.debtsInPeriod
      ? Math.round(Math.min(raw.creditUsedNow, pot - raw.debtsInPeriod))
      : 0;
  const creditAligned = Math.abs(creditPaid - expectedCredit) <= 1;

  const coverage: FullCoverageScenario = {
    ...raw,
    creditAvailableAfter,
    creditUsedAfter,
    creditChange,
    creditSurplusAfter,
    creditBufferProtectedShortfall,
  };

  return {
    coverage,
    plan,
    supplierPaid,
    creditPaid,
    unpaidDebtInHorizon,
    debtsAligned,
    creditAligned,
  };
}

/** Snabbkontroll: längre horisont får aldrig lägre skulder-i-perioden. */
export function assertHorizonDebtMonotonic(
  data: AppData,
  baseInput: Omit<FullCoverageInput, "calendarDays">,
  horizons: number[] = [30, 60, 90, 120],
): { ok: boolean; debts: number[]; issues: string[] } {
  const debts: number[] = [];
  const issues: string[] = [];
  for (const days of horizons) {
    const follow = calcFullCoverageFollowPlan(data, {
      ...baseInput,
      calendarDays: days,
    });
    const d = follow?.coverage.debtsInPeriod ?? 0;
    debts.push(d);
    if (follow && !follow.debtsAligned) {
      issues.push(
        `${days}d: leverantörssteg (${follow.supplierPaid}) matchar inte skulder i perioden (förväntat ≈ ${Math.min(follow.coverage.netOperating, follow.coverage.debtsInPeriod)}).`,
      );
    }
    if (follow && !follow.creditAligned) {
      issues.push(
        `${days}d: kreditsteg (${follow.creditPaid}) matchar inte förväntad amortering efter skulder.`,
      );
    }
  }
  for (let i = 1; i < debts.length; i++) {
    if (debts[i]! + 0.01 < debts[i - 1]!) {
      issues.push(
        `Skulder i perioden minskar från ${horizons[i - 1]}d (${debts[i - 1]}) till ${horizons[i]}d (${debts[i]}).`,
      );
    }
  }
  return { ok: issues.length === 0, debts, issues };
}
