import { addDaysIso } from "@/lib/format";
import type { RecurringCost, SupplierInvoice } from "@/types";

/**
 * Planerat kassa-utflöde för en leverantörsskuld inom [today, limit].
 *
 * Regler (kumulativt):
 * - Finns avbetalningsplan → delbelopp som faller inom horisonten
 *   (även om fakturan är förfallen — planen gäller).
 * - Annars, om förfallodatum ≤ limit (inkl. redan förfallet): hela skulden.
 * - Annars: 0.
 *
 * Längre horisont ger aldrig lägre belopp än kortare (per skuld).
 */
export function supplierOutflowByLimit(
  invoice: Pick<
    SupplierInvoice,
    | "remainingDebt"
    | "dueDate"
    | "installmentAmount"
    | "nextPaymentDate"
    | "installmentPlanCount"
    | "installmentsPaid"
  >,
  today: string,
  limit: string,
): number {
  const remaining = Math.max(0, invoice.remainingDebt);
  if (remaining <= 0) return 0;

  const installment = invoice.installmentAmount;
  const start = invoice.nextPaymentDate;

  // Avbetalningsplan har företräde framför "hela skulden vid förfall".
  if (installment > 0 && start) {
    const paidCount = invoice.installmentsPaid ?? 0;
    const planCount = invoice.installmentPlanCount;
    const maxPayments =
      planCount != null && planCount > 0
        ? Math.max(0, planCount - paidCount)
        : Math.ceil(remaining / installment) + 2;

    let total = 0;
    let payDate = start;
    let n = 0;
    while (payDate <= limit && total < remaining && n < maxPayments && n < 36) {
      // Missad delbetalning (payDate < today) räknas fortfarande — den ska betalas.
      total += installment;
      payDate = addDaysIso(payDate, 30);
      n += 1;
    }

    return Math.min(remaining, total);
  }

  // Utan plan: förfallet eller förfaller inom horisonten → hela skulden.
  if (invoice.dueDate <= limit) {
    return remaining;
  }

  return 0;
}

/** Antal månadsdragningar i en 30/60/90/120-horisont. */
export function recurringMonthsInHorizon(days: number): number {
  if (days <= 0) return 0;
  // 30→1, 60→2, 90→3, 120→4 (tidigare saknades 120 och stannade på 3).
  return Math.max(1, Math.ceil(days / 30));
}

export function recurringOutflowByDays(
  costs: Pick<RecurringCost, "active" | "amount">[],
  days: number,
): number {
  const months = recurringMonthsInHorizon(days);
  return costs
    .filter((c) => c.active)
    .reduce((sum, c) => sum + c.amount * months, 0);
}

export function totalSupplierOutflowByLimit(
  invoices: SupplierInvoice[],
  today: string,
  limit: string,
): number {
  return invoices
    .filter((i) => !i.archivedAt && !i.voidedAt && i.remainingDebt > 0)
    .reduce(
      (sum, i) => sum + supplierOutflowByLimit(i, today, limit),
      0,
    );
}
