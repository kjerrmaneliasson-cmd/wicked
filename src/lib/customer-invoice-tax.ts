import type {
  AppData,
  CustomerInvoice,
  CustomerInvoiceTaxMode,
  RotApplicationStatus,
  VatEntry,
} from "@/types";
import {
  applyReverseChargeToCustomerInvoices,
  vatEntryMatchesInvoice,
  withReverseCharge,
} from "@/lib/customer-invoice-vat";
import { parseDiaryLaborExVatFromNotes } from "@/lib/diary-invoice";
import { createId } from "@/lib/format";

/** Standard ROT-avdrag på arbetskostnad (Skatteverket — kan ändras). */
export const ROT_DEDUCTION_RATE = 0.3;

function roundMoney(n: number): number {
  return Math.round(n * 100) / 100;
}

export type RotEstimate = {
  /** Underlag = arbetskostnad exkl. moms. */
  laborExVat: number;
  /** Material/övrigt exkl. moms (ej ROT). */
  materialsExVat: number;
  /** Andel av fakturan som är arbete. */
  laborShare: number;
  rate: number;
  /** Uppskattat ROT-belopp = 30 % av arbetskostnaden. */
  estimatedDeduction: number;
  /** Ungefär vad kunden betalar om ROT dras på fakturan (exkl. moms-logik). */
  customerPaysExVatApprox: number;
};

/** Uppskattning: ~30 % av arbetskraften kan sökas som ROT åt privatkund. */
export function calcRotEstimate(invoice: CustomerInvoice): RotEstimate {
  const total = Math.max(0, invoice.amountExVat);
  const laborRaw =
    invoice.rotLaborExVat == null || Number.isNaN(invoice.rotLaborExVat)
      ? total
      : invoice.rotLaborExVat;
  const laborExVat = roundMoney(Math.min(total, Math.max(0, laborRaw)));
  const materialsExVat = roundMoney(Math.max(0, total - laborExVat));
  const estimatedDeduction = roundMoney(laborExVat * ROT_DEDUCTION_RATE);
  return {
    laborExVat,
    materialsExVat,
    laborShare: total > 0 ? laborExVat / total : 0,
    rate: ROT_DEDUCTION_RATE,
    estimatedDeduction,
    customerPaysExVatApprox: roundMoney(total - estimatedDeduction),
  };
}

export function resolveTaxMode(invoice: CustomerInvoice): CustomerInvoiceTaxMode {
  if (invoice.taxMode === "standard" || invoice.taxMode === "reverse_charge" || invoice.taxMode === "rot") {
    return invoice.taxMode;
  }
  return invoice.reverseCharge ? "reverse_charge" : "standard";
}

export function taxModeLabel(mode: CustomerInvoiceTaxMode): string {
  if (mode === "reverse_charge") return "Omvänd moms";
  if (mode === "rot") return "ROT";
  return "Vanlig moms";
}

export function rotStatusLabel(status: RotApplicationStatus | null | undefined): string {
  if (status === "skickad") return "ROT-ansökan skickad";
  if (status === "beviljad") return "ROT beviljad";
  if (status === "avslagen") return "ROT avslagen";
  if (status === "ej_skickad") return "ROT ej skickad";
  return "ROT";
}

/** Lägg tillbaka vanlig moms på en faktura som varit omvänd. */
export function withStandardVat(
  invoice: CustomerInvoice,
  vatRatePercent: number,
): CustomerInvoice {
  const amountExVat = invoice.amountExVat;
  const vatAmount = roundMoney(amountExVat * (vatRatePercent / 100));
  const amountIncVat = roundMoney(amountExVat + vatAmount);
  const prevInc =
    invoice.amountIncVat > 0
      ? invoice.amountIncVat
      : amountExVat + invoice.vatAmount;
  const baseInc = prevInc > 0 ? prevInc : amountExVat;
  const paidRatio = baseInc > 0 ? invoice.paidAmount / baseInc : 0;

  if (invoice.status === "betald") {
    return {
      ...invoice,
      reverseCharge: false,
      taxMode: invoice.taxMode === "rot" ? "rot" : "standard",
      vatAmount,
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
    reverseCharge: false,
    taxMode: invoice.taxMode === "rot" ? "rot" : "standard",
    vatAmount,
    amountIncVat,
    paidAmount,
    remainingAmount: roundMoney(Math.max(0, amountIncVat - paidAmount)),
  };
}

function ensureOutgoingVatEntry(
  data: AppData,
  invoice: CustomerInvoice,
): VatEntry[] {
  const exists = data.vatEntries.some(
    (e) =>
      !e.archivedAt &&
      e.kind === "utgaende" &&
      vatEntryMatchesInvoice(e, invoice.invoiceNumber),
  );
  if (exists || invoice.vatAmount <= 0.009) return data.vatEntries;
  return [
    {
      id: createId("vat"),
      organizationId: data.organization.id,
      kind: "utgaende",
      date: invoice.invoiceDate,
      description: `Faktura ${invoice.invoiceNumber}`,
      baseAmount: invoice.amountExVat,
      vatAmount: invoice.vatAmount,
    },
    ...data.vatEntries,
  ];
}

function scalePayments(
  data: AppData,
  invoiceId: string,
  oldInc: number,
  newInc: number,
): AppData["customerInvoicePayments"] {
  if (oldInc <= 0 || Math.abs(oldInc - newInc) < 0.01) {
    return data.customerInvoicePayments;
  }
  const factor = newInc / oldInc;
  return data.customerInvoicePayments.map((p) =>
    p.invoiceId === invoiceId
      ? { ...p, amount: roundMoney(p.amount * factor) }
      : p,
  );
}

/**
 * Sätt moms/ROT-läge på en kundfaktura.
 * ROT ≠ omvänd moms: ROT har vanlig moms; ansökan till Skatteverket är separat.
 */
export function applyCustomerInvoiceTaxMode(
  data: AppData,
  invoiceId: string,
  mode: CustomerInvoiceTaxMode,
  rotStatus?: RotApplicationStatus | null,
  rotLaborExVat?: number | null,
): AppData {
  const invoice = data.customerInvoices.find((i) => i.id === invoiceId);
  if (!invoice) return data;

  if (mode === "reverse_charge") {
    let next = applyReverseChargeToCustomerInvoices(data, [invoiceId]);
    next = {
      ...next,
      customerInvoices: next.customerInvoices.map((i) =>
        i.id === invoiceId
          ? {
              ...i,
              taxMode: "reverse_charge",
              reverseCharge: true,
              rotApplicationStatus: null,
              rotLaborExVat: null,
            }
          : i,
      ),
    };
    return next;
  }

  const fromNotes = parseDiaryLaborExVatFromNotes(invoice.notes);
  const labor =
    mode === "rot"
      ? rotLaborExVat !== undefined
        ? rotLaborExVat
        : fromNotes != null
          ? fromNotes
          : (invoice.rotLaborExVat ?? invoice.amountExVat)
      : null;

  // standard eller rot → vanlig moms på fakturan
  const oldInc = invoice.amountIncVat;
  const updated = withStandardVat(
    {
      ...invoice,
      taxMode: mode,
      rotApplicationStatus:
        mode === "rot"
          ? (rotStatus ?? invoice.rotApplicationStatus ?? "skickad")
          : null,
      rotLaborExVat: mode === "rot" ? labor : null,
    },
    data.settings.vatRatePercent || 25,
  );

  let next: AppData = {
    ...data,
    customerInvoices: data.customerInvoices.map((i) =>
      i.id === invoiceId ? updated : i,
    ),
    customerInvoicePayments: scalePayments(data, invoiceId, oldInc, updated.amountIncVat),
  };
  next = { ...next, vatEntries: ensureOutgoingVatEntry(next, updated) };
  return next;
}

/** Uppdatera bara ROT-arbetskostnad (underlag för 30 %-beräkning). */
export function applyCustomerInvoiceRotLabor(
  data: AppData,
  invoiceId: string,
  rotLaborExVat: number | null,
): AppData {
  const invoice = data.customerInvoices.find((i) => i.id === invoiceId);
  if (!invoice || resolveTaxMode(invoice) !== "rot") return data;
  const capped =
    rotLaborExVat == null
      ? null
      : roundMoney(
          Math.min(invoice.amountExVat, Math.max(0, rotLaborExVat)),
        );
  return {
    ...data,
    customerInvoices: data.customerInvoices.map((i) =>
      i.id === invoiceId
        ? {
            ...i,
            taxMode: "rot",
            reverseCharge: false,
            rotLaborExVat: capped,
          }
        : i,
    ),
  };
}

/** Normalisera taxMode vid load från localStorage. */
export function normalizeInvoiceTaxFields(invoice: CustomerInvoice): CustomerInvoice {
  const taxMode = resolveTaxMode(invoice);
  return {
    ...invoice,
    taxMode,
    reverseCharge: taxMode === "reverse_charge",
    rotApplicationStatus:
      taxMode === "rot" ? (invoice.rotApplicationStatus ?? "skickad") : null,
    rotLaborExVat:
      taxMode === "rot"
        ? invoice.rotLaborExVat == null
          ? invoice.amountExVat
          : invoice.rotLaborExVat
        : null,
  };
}

/** Hjälp: med reverseCharge-flaggan i sync med taxMode. */
export function withReverseChargeAndMode(invoice: CustomerInvoice): CustomerInvoice {
  const next = withReverseCharge(invoice);
  return {
    ...next,
    taxMode: "reverse_charge",
    rotApplicationStatus: null,
  };
}
