import type { AppData, CustomerInvoice, VatEntry } from "@/types";

function roundMoney(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Sätt omvänd moms och räkna om inkl/betalt/kvar utifrån exkl. moms. */
export function withReverseCharge(invoice: CustomerInvoice): CustomerInvoice {
  const amountExVat = invoice.amountExVat;
  const prevInc =
    invoice.amountIncVat > 0
      ? invoice.amountIncVat
      : amountExVat + invoice.vatAmount;
  const baseInc = prevInc > 0 ? prevInc : amountExVat;
  const paidRatio = baseInc > 0 ? invoice.paidAmount / baseInc : 0;
  const amountIncVat = amountExVat;

  if (invoice.status === "betald") {
    return {
      ...invoice,
      reverseCharge: true,
      vatAmount: 0,
      amountIncVat,
      paidAmount: amountIncVat,
      remainingAmount: 0,
    };
  }

  const paidAmount = roundMoney(
    Math.min(amountIncVat, Math.max(0, paidRatio * amountIncVat)),
  );
  return {
    ...invoice,
    reverseCharge: true,
    vatAmount: 0,
    amountIncVat,
    paidAmount,
    remainingAmount: roundMoney(Math.max(0, amountIncVat - paidAmount)),
  };
}

export function vatEntryMatchesInvoice(
  entry: VatEntry,
  invoiceNumber: string,
): boolean {
  const desc = entry.description.trim().toLowerCase();
  const num = invoiceNumber.trim().toLowerCase();
  if (!num) return false;
  return desc === `faktura ${num}` || desc.startsWith(`faktura ${num} `);
}

/** Konvertera valda (eller alla) kundfakturor till omvänd moms och rensa momsunderlag. */
export function applyReverseChargeToCustomerInvoices(
  data: AppData,
  invoiceIds?: string[],
): AppData {
  const idSet = invoiceIds ? new Set(invoiceIds) : null;
  const scaleByInvoiceId = new Map<string, { oldInc: number; newInc: number }>();

  const customerInvoices = data.customerInvoices.map((invoice) => {
    if (idSet && !idSet.has(invoice.id)) return invoice;
    if (
      invoice.reverseCharge &&
      invoice.vatAmount === 0 &&
      Math.abs(invoice.amountIncVat - invoice.amountExVat) < 0.01
    ) {
      return invoice;
    }
    const next = withReverseCharge(invoice);
    scaleByInvoiceId.set(invoice.id, {
      oldInc: invoice.amountIncVat,
      newInc: next.amountIncVat,
    });
    return next;
  });

  const customerInvoicePayments = data.customerInvoicePayments.map((p) => {
    const scale = scaleByInvoiceId.get(p.invoiceId);
    if (!scale || scale.oldInc <= 0 || Math.abs(scale.oldInc - scale.newInc) < 0.01) {
      return p;
    }
    return {
      ...p,
      amount: roundMoney(p.amount * (scale.newInc / scale.oldInc)),
    };
  });

  const reverseNumbers = new Set(
    customerInvoices
      .filter((i) => (!idSet || idSet.has(i.id)) && i.reverseCharge)
      .map((i) => i.invoiceNumber.trim().toLowerCase()),
  );

  const vatEntries = data.vatEntries.filter((entry) => {
    if (entry.archivedAt || entry.kind !== "utgaende") return true;
    for (const inv of customerInvoices) {
      if (!reverseNumbers.has(inv.invoiceNumber.trim().toLowerCase())) continue;
      if (vatEntryMatchesInvoice(entry, inv.invoiceNumber)) return false;
    }
    return true;
  });

  return {
    ...data,
    customerInvoices,
    customerInvoicePayments,
    vatEntries,
  };
}

/** En gång: alla befintliga kundfakturor → omvänd moms (bygg B2B-default). */
export function migrateAllInvoicesToReverseCharge(data: AppData): AppData {
  return applyReverseChargeToCustomerInvoices(data);
}
