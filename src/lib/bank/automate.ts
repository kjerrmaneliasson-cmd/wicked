import { suggestCustomerMatches } from "@/lib/bank/match";
import { suggestRecurringFromBank } from "@/lib/bank/recurring";
import { createId } from "@/lib/format";
import type { AppData, RecurringCost } from "@/types";

export type BankAutomationResult = {
  data: AppData;
  recurringAdded: number;
  paymentsApplied: number;
};

/**
 * Automatisera efter bankimport:
 * - Lägg in nya återkommande kostnader i kassaflödesprognosen
 * - Bekräfta säkra kundfakturamatchningar (hög score)
 *
 * Manuell justering: ta bort återkommande under Kassaflöde, eller
 * registrera/ignorera övriga matchningar under Bank.
 */
export function applyBankAutomations(data: AppData): BankAutomationResult {
  let next = data;
  let recurringAdded = 0;
  let paymentsApplied = 0;

  const suggestions = suggestRecurringFromBank(next);
  if (suggestions.length > 0) {
    const fresh: RecurringCost[] = suggestions.map((s) => ({
      id: createId("rec"),
      organizationId: next.organization.id,
      name: s.name,
      amount: s.amount,
      dayOfMonth: s.dayOfMonth,
      active: true,
    }));
    recurringAdded = fresh.length;
    next = {
      ...next,
      recurringCosts: [...next.recurringCosts, ...fresh],
    };
  }

  // Säkra matchningar: exakt belopp + (fakturanr eller kundnamn) ≈ score >= 130
  // eller mycket hög score från exakt belopp kvar (100) + fakturanr (50) = 150+
  const matches = suggestCustomerMatches(next).filter((m) => m.score >= 130);
  for (const m of matches) {
    const inv = next.customerInvoices.find((i) => i.id === m.invoiceId);
    const tx = (next.bankTransactions ?? []).find((t) => t.id === m.txId);
    if (!inv || !tx || inv.remainingAmount <= 0) continue;
    if (tx.linkedEntityType) continue;

    const payAmount = Math.min(m.amount, inv.remainingAmount);
    if (payAmount <= 0) continue;

    const paidAmount = inv.paidAmount + payAmount;
    const remainingAmount = Math.max(0, inv.remainingAmount - payAmount);
    const status =
      remainingAmount <= 0.009 ? ("betald" as const) : ("delbetald" as const);

    const payment = {
      id: createId("cip"),
      organizationId: next.organization.id,
      invoiceId: inv.id,
      amount: payAmount,
      paidAt: m.bookedDate,
      notes: `Auto från bank: ${m.txLabel}`,
    };

    next = {
      ...next,
      customerInvoices: next.customerInvoices.map((i) =>
        i.id === inv.id ? { ...i, paidAmount, remainingAmount, status } : i,
      ),
      customerInvoicePayments: [payment, ...next.customerInvoicePayments],
      bankTransactions: (next.bankTransactions ?? []).map((t) =>
        t.id === tx.id
          ? {
              ...t,
              linkedEntityType: "customer_invoice" as const,
              linkedEntityId: inv.id,
              matchIgnored: false,
            }
          : t,
      ),
    };
    paymentsApplied += 1;
  }

  return { data: next, recurringAdded, paymentsApplied };
}
