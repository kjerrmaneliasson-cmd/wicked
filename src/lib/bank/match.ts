import type {
  AppData,
  BankTransaction,
  CustomerInvoice,
  SupplierInvoice,
} from "@/types";

export type CustomerMatchSuggestion = {
  txId: string;
  invoiceId: string;
  score: number;
  reason: string;
  amount: number;
  bookedDate: string;
  txLabel: string;
  invoiceLabel: string;
  remainingAmount: number;
};

export type SupplierMatchSuggestion = {
  txId: string;
  invoiceId: string;
  score: number;
  reason: string;
  amount: number;
  bookedDate: string;
  txLabel: string;
  invoiceLabel: string;
  remainingDebt: number;
};

function almostEqual(a: number, b: number): boolean {
  const tol = Math.max(1, Math.abs(b) * 0.01);
  return Math.abs(a - b) <= tol;
}

function openCustomerInvoices(data: AppData): CustomerInvoice[] {
  return data.customerInvoices.filter(
    (i) =>
      !i.archivedAt &&
      !i.voidedAt &&
      i.remainingAmount > 0 &&
      i.status !== "utkast" &&
      i.status !== "betald",
  );
}

function openSupplierInvoices(data: AppData): SupplierInvoice[] {
  return data.supplierInvoices.filter(
    (i) => !i.archivedAt && !i.voidedAt && i.remainingDebt > 0,
  );
}

function txLabel(tx: BankTransaction): string {
  return tx.reference.trim() || tx.text.trim() || "Bankpost";
}

function unusedInflows(data: AppData): BankTransaction[] {
  return (data.bankTransactions ?? []).filter(
    (t) =>
      t.amount > 0 &&
      !t.linkedEntityType &&
      !t.matchIgnored &&
      (t.category === "kundinbetalning" || t.category === "okant"),
  );
}

function unusedOutflows(data: AppData): BankTransaction[] {
  return (data.bankTransactions ?? []).filter(
    (t) =>
      t.amount < 0 &&
      !t.linkedEntityType &&
      !t.matchIgnored &&
      (t.category === "leverantor" ||
        t.category === "finansiering" ||
        t.category === "okant"),
  );
}

/**
 * Föreslå matchning bank-in → kundfaktura (belopp + ev. fakturanr i referens).
 */
export function suggestCustomerMatches(
  data: AppData,
): CustomerMatchSuggestion[] {
  const invoices = openCustomerInvoices(data);
  const txs = unusedInflows(data);
  const usedInvoices = new Set<string>();
  const usedTx = new Set<string>();
  const suggestions: CustomerMatchSuggestion[] = [];

  type Cand = {
    tx: BankTransaction;
    inv: CustomerInvoice;
    score: number;
    reason: string;
  };
  const cands: Cand[] = [];

  for (const tx of txs) {
    const pay = tx.amount;
    const hay = `${tx.reference} ${tx.text}`.toLowerCase();
    for (const inv of invoices) {
      let score = 0;
      const reasons: string[] = [];

      if (almostEqual(pay, inv.remainingAmount)) {
        score += 100;
        reasons.push("exakt belopp kvar");
      } else if (almostEqual(pay, inv.amountIncVat)) {
        score += 80;
        reasons.push("hela fakturabeloppet");
      } else if (pay <= inv.remainingAmount + 1 && pay >= inv.remainingAmount * 0.25) {
        // delbetalning — lägre score
        const closeness =
          1 - Math.abs(pay - inv.remainingAmount) / Math.max(inv.remainingAmount, 1);
        if (closeness > 0.5) {
          score += 40 * closeness;
          reasons.push("möjlig delbetalning");
        } else {
          continue;
        }
      } else {
        continue;
      }

      if (hay.includes(inv.invoiceNumber.toLowerCase()) && inv.invoiceNumber.length >= 2) {
        score += 50;
        reasons.push("fakturanummer i referens");
      }

      const customer = data.customers.find((c) => c.id === inv.customerId);
      if (customer && hay.includes(customer.name.trim().toLowerCase()) && customer.name.length > 3) {
        score += 30;
        reasons.push("kundnamn i referens");
      }

      // Närmare förfallodatum = lite högre
      const days = Math.abs(
        new Date(`${tx.bookedDate}T12:00:00`).getTime() -
          new Date(`${inv.dueDate}T12:00:00`).getTime(),
      ) / (24 * 3600 * 1000);
      if (days <= 14) score += 10;

      if (score >= 80) {
        cands.push({ tx, inv, score, reason: reasons.join(", ") });
      }
    }
  }

  cands.sort((a, b) => b.score - a.score);
  for (const c of cands) {
    if (usedTx.has(c.tx.id) || usedInvoices.has(c.inv.id)) continue;
    usedTx.add(c.tx.id);
    usedInvoices.add(c.inv.id);
    const customer =
      data.customers.find((x) => x.id === c.inv.customerId)?.name ?? "Kund";
    suggestions.push({
      txId: c.tx.id,
      invoiceId: c.inv.id,
      score: c.score,
      reason: c.reason,
      amount: c.tx.amount,
      bookedDate: c.tx.bookedDate,
      txLabel: txLabel(c.tx),
      invoiceLabel: `${customer} · ${c.inv.invoiceNumber}`,
      remainingAmount: c.inv.remainingAmount,
    });
  }

  return suggestions;
}

/**
 * Föreslå matchning bank-ut → leverantörsskuld.
 */
export function suggestSupplierMatches(
  data: AppData,
): SupplierMatchSuggestion[] {
  const invoices = openSupplierInvoices(data);
  const txs = unusedOutflows(data);
  const usedInvoices = new Set<string>();
  const usedTx = new Set<string>();
  const suggestions: SupplierMatchSuggestion[] = [];

  type Cand = {
    tx: BankTransaction;
    inv: SupplierInvoice;
    score: number;
    reason: string;
  };
  const cands: Cand[] = [];

  for (const tx of txs) {
    const pay = Math.abs(tx.amount);
    const hay = `${tx.reference} ${tx.text}`.toLowerCase();
    for (const inv of invoices) {
      let score = 0;
      const reasons: string[] = [];
      const supplier =
        data.suppliers.find((s) => s.id === inv.supplierId)?.name ?? "";

      if (supplier && hay.includes(supplier.trim().toLowerCase()) && supplier.length > 2) {
        score += 60;
        reasons.push("leverantörsnamn");
      }

      if (hay.includes(inv.invoiceNumber.toLowerCase()) && inv.invoiceNumber.length >= 2) {
        score += 50;
        reasons.push("fakturanummer");
      }

      if (almostEqual(pay, inv.remainingDebt)) {
        score += 100;
        reasons.push("hela kvarvarande skulden");
      } else if (inv.installmentAmount > 0 && almostEqual(pay, inv.installmentAmount)) {
        score += 90;
        reasons.push("avbetalningsbelopp");
      } else if (pay <= inv.remainingDebt + 1 && pay >= Math.min(500, inv.remainingDebt * 0.1)) {
        score += 35;
        reasons.push("del av skulden");
      } else if (score < 60) {
        continue;
      }

      if (score >= 80) {
        cands.push({ tx, inv, score, reason: reasons.join(", ") || "belopp" });
      }
    }
  }

  cands.sort((a, b) => b.score - a.score);
  for (const c of cands) {
    if (usedTx.has(c.tx.id) || usedInvoices.has(c.inv.id)) continue;
    usedTx.add(c.tx.id);
    usedInvoices.add(c.inv.id);
    const supplier =
      data.suppliers.find((s) => s.id === c.inv.supplierId)?.name ?? "Leverantör";
    suggestions.push({
      txId: c.tx.id,
      invoiceId: c.inv.id,
      score: c.score,
      reason: c.reason,
      amount: Math.abs(c.tx.amount),
      bookedDate: c.tx.bookedDate,
      txLabel: txLabel(c.tx),
      invoiceLabel: `${supplier} · ${c.inv.invoiceNumber}`,
      remainingDebt: c.inv.remainingDebt,
    });
  }

  return suggestions;
}
