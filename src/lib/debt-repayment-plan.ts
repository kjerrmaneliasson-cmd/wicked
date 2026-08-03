import type { AppData, Priority, SupplierInvoice } from "@/types";
import { addDaysIso, formatSek, todayIso } from "@/lib/format";
import { creditUsed } from "@/lib/settings";
import { supplierOutflowByLimit } from "@/lib/supplier-outflow";

export type DebtRepaymentStep = {
  id: string;
  kind: "supplier" | "credit";
  label: string;
  payAmount: number;
  remainingAfter: number;
  reason: string;
  href: string;
  overdue: boolean;
};

export type DebtRepaymentPlan = {
  availableCash: number;
  allocated: number;
  leftover: number;
  openDebtTotal: number;
  /** Antal dagar planen täcker (null = bara nästa steg). */
  horizonDays: number | null;
  steps: DebtRepaymentStep[];
  summary: string;
};

export type DebtRepaymentOptions = {
  /**
   * Om satt: räkna alla delbetalningar / utflöden inom horisonten
   * (t.ex. 120 dagar i full-täckning-hypotesen).
   */
  horizonDays?: number;
};

function priorityRank(p: Priority): number {
  if (p === "kritisk") return 0;
  if (p === "hog") return 1;
  if (p === "normal") return 2;
  return 3;
}

function supplierName(data: AppData, id: string): string {
  return data.suppliers.find((s) => s.id === id)?.name ?? "Leverantör";
}

function isOverdue(inv: SupplierInvoice, today: string): boolean {
  return inv.status === "forfallen" || inv.dueDate < today;
}

function nextDue(inv: SupplierInvoice): string {
  return inv.nextPaymentDate || inv.dueDate;
}

/** Sortera: förfallen → prioritet → ränta → tidigast datum → mindre skuld. */
export function sortDebtsForRepayment(
  invoices: SupplierInvoice[],
  today = todayIso(),
): SupplierInvoice[] {
  return [...invoices].sort((a, b) => {
    const ao = isOverdue(a, today) ? 0 : 1;
    const bo = isOverdue(b, today) ? 0 : 1;
    if (ao !== bo) return ao - bo;

    const ap = priorityRank(a.priority);
    const bp = priorityRank(b.priority);
    if (ap !== bp) return ap - bp;

    if (b.interest !== a.interest) return b.interest - a.interest;

    const ad = nextDue(a).localeCompare(nextDue(b));
    if (ad !== 0) return ad;

    return a.remainingDebt - b.remainingDebt;
  });
}

function hasInstallmentPlan(inv: SupplierInvoice): boolean {
  return inv.installmentAmount > 0 && Boolean(inv.nextPaymentDate);
}

function suggestedPayAmount(
  inv: SupplierInvoice,
  today: string,
  horizonDays: number | null,
): number {
  const remaining = Math.max(0, inv.remainingDebt);
  if (remaining <= 0) return 0;

  // Horisont (t.ex. 120d): alla planerade betalningar i perioden.
  if (horizonDays != null && horizonDays > 0) {
    const limit = addDaysIso(today, horizonDays);
    return supplierOutflowByLimit(inv, today, limit);
  }

  // Avbetalningsplan: nästa del (även om förfallen).
  if (hasInstallmentPlan(inv)) {
    return Math.min(remaining, inv.installmentAmount);
  }

  // Förfallna utan plan: betala så mycket som möjligt
  if (isOverdue(inv, today)) return remaining;

  // Små skulder: föreslå att ta hela
  if (remaining <= 5000) return remaining;

  // Annars en rimlig klumpsumma (25 %) så det blir görbart
  return Math.min(remaining, Math.max(1000, Math.round(remaining * 0.25)));
}

function reasonFor(
  inv: SupplierInvoice,
  today: string,
  horizonDays: number | null,
  payAmount: number,
): string {
  const overdue = isOverdue(inv, today);

  if (horizonDays != null && horizonDays > 0 && hasInstallmentPlan(inv)) {
    const parts = Math.max(
      1,
      Math.round(payAmount / Math.max(1, inv.installmentAmount)),
    );
    const base = `${parts} ${parts === 1 ? "del" : "delar"} under ${horizonDays} dagar`;
    return overdue ? `Förfallen — ${base}` : base;
  }

  if (hasInstallmentPlan(inv)) {
    const part = inv.nextPaymentDate
      ? `Nästa del ${inv.nextPaymentDate}`
      : `Delbetalning ${formatSek(inv.installmentAmount)}`;
    return overdue ? `Förfallen — ${part.toLowerCase()}` : part;
  }
  if (overdue) return "Förfallen — betala först";
  if (inv.priority === "kritisk") return "Markerad som kritisk";
  if (inv.priority === "hog") return "Hög prioritet";
  if (inv.interest > 0) return `Ränta/avgift ${formatSek(inv.interest)}`;
  return `Förfaller ${inv.dueDate}`;
}

/**
 * Fördela tillgängliga pengar till skulder i smidigaste ordning.
 * Eventuellt överskott kan läggas på byggkredit.
 */
export function suggestDebtRepaymentPlan(
  data: AppData,
  availableCash: number,
  options: DebtRepaymentOptions = {},
): DebtRepaymentPlan {
  const today = todayIso();
  const horizonDays =
    options.horizonDays != null && options.horizonDays > 0
      ? Math.floor(options.horizonDays)
      : null;
  const cashStart = Math.max(0, availableCash);
  const open = data.supplierInvoices.filter(
    (i) =>
      !i.archivedAt && !i.voidedAt && i.remainingDebt > 0 && i.status !== "betald",
  );
  const openDebtTotal = open.reduce((s, i) => s + i.remainingDebt, 0);
  const ordered = sortDebtsForRepayment(open, today);

  let cash = cashStart;
  const steps: DebtRepaymentStep[] = [];

  for (const inv of ordered) {
    if (cash < 1) break;
    const want = suggestedPayAmount(inv, today, horizonDays);
    const pay = Math.min(cash, want, inv.remainingDebt);
    if (pay < 1) continue;

    steps.push({
      id: inv.id,
      kind: "supplier",
      label: `${supplierName(data, inv.supplierId)} · ${inv.invoiceNumber}`,
      payAmount: Math.round(pay),
      remainingAfter: Math.max(0, Math.round(inv.remainingDebt - pay)),
      reason: reasonFor(inv, today, horizonDays, pay),
      href: `/skulder/${inv.id}`,
      overdue: isOverdue(inv, today),
    });
    cash -= pay;
  }

  const used = creditUsed(data.settings);
  if (cash >= 1 && data.settings.hasCreditFacility && used > 0) {
    const pay = Math.min(cash, used);
    steps.push({
      id: "credit-facility",
      kind: "credit",
      label: "Byggkredit / checkkredit",
      payAmount: Math.round(pay),
      remainingAfter: Math.max(0, Math.round(used - pay)),
      reason: "Amortera kredit när leverantörsskulder är hanterade",
      href: "/installningar",
      overdue: false,
    });
    cash -= pay;
  }

  const allocated = Math.round(cashStart - cash);
  const leftover = Math.round(Math.max(0, cash));

  let summary: string;
  if (openDebtTotal <= 0 && used <= 0) {
    summary = "Inga öppna skulder att planera just nu.";
  } else if (cashStart < 1) {
    summary =
      horizonDays != null
        ? `Inget överskott ännu — ordningen visar vad som ska betalas under ${horizonDays} dagar när pengar finns.`
        : "Inget överskott att fördela ännu — ordningen nedan visar vad du bör ta först när pengar finns.";
  } else if (steps.length === 0) {
    summary = "Kunde inte skapa en betalningsplan med nuvarande data.";
  } else if (leftover > 0) {
    summary =
      horizonDays != null
        ? `Med ${formatSek(cashStart)} täcks planerade skuldbetalningar under ${horizonDays} dagar — ${formatSek(leftover)} blir kvar.`
        : `Med ${formatSek(cashStart)} räcker det till förslagen nedan — ${formatSek(leftover)} blir kvar.`;
  } else if (allocated < openDebtTotal) {
    summary = `Med ${formatSek(cashStart)} tar du de viktigaste posterna först. Resterande skulder väntar till nästa överskott.`;
  } else {
    summary = `Med ${formatSek(cashStart)} kan du följa planen nedan i den ordningen.`;
  }

  // Om inga pengar: visa ändå ordningen med föreslaget belopp (utan att “allokera”)
  if (cashStart < 1 && ordered.length > 0 && steps.length === 0) {
    for (const inv of ordered.slice(0, 8)) {
      const pay = suggestedPayAmount(inv, today, horizonDays);
      if (pay < 1) continue;
      steps.push({
        id: inv.id,
        kind: "supplier",
        label: `${supplierName(data, inv.supplierId)} · ${inv.invoiceNumber}`,
        payAmount: Math.round(pay),
        remainingAfter: Math.max(0, Math.round(inv.remainingDebt - pay)),
        reason: reasonFor(inv, today, horizonDays, pay),
        href: `/skulder/${inv.id}`,
        overdue: isOverdue(inv, today),
      });
    }
  }

  return {
    availableCash: Math.round(cashStart),
    allocated,
    leftover,
    openDebtTotal: Math.round(openDebtTotal),
    horizonDays,
    steps,
    summary,
  };
}
