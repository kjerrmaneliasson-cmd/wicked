import {
  type AccountantPeriod,
  inPeriod,
} from "@/lib/accountant-period";
import { bankCategoryLabel } from "@/lib/bank/categorize";
import { invoiceStatusLabel, supplierStatusLabel } from "@/lib/copy";
import {
  calcRotEstimate,
  isPrivateDeductionMode,
  resolveTaxMode,
  rotStatusLabel,
} from "@/lib/customer-invoice-tax";
import type { AppData, BankCategory, BankTransaction } from "@/types";

/** Poster som rimligen ska kunna kopplas till faktura/skuld. */
const LINKABLE_BANK_CATEGORIES: BankCategory[] = [
  "kundinbetalning",
  "leverantor",
  "okant",
];

function isLinkableBankTx(t: BankTransaction): boolean {
  return LINKABLE_BANK_CATEGORIES.includes(t.category);
}

export type CompletenessItem = {
  id: string;
  label: string;
  ok: boolean;
  detail: string;
  href?: string;
};

export type MomRow = {
  id: string;
  date: string;
  kind: "utgaende" | "ingaende" | "omvand";
  description: string;
  counterparty: string;
  invoiceNumber: string;
  baseExVat: number;
  vatAmount: number;
  source: "vat_entry" | "customer_invoice";
};

export type InvoiceRow = {
  id: string;
  date: string;
  dueDate: string;
  number: string;
  counterparty: string;
  project: string;
  amountExVat: number;
  vatAmount: number;
  amountIncVat: number;
  reverseCharge: boolean;
  taxMode: "standard" | "reverse_charge" | "rot" | "rut";
  rotLabel: string | null;
  rotLaborExVat: number | null;
  rotEstimate: number | null;
  status: string;
  paid: number;
  remaining: number;
};

export type PaymentRow = {
  id: string;
  paidAt: string;
  invoiceNumber: string;
  counterparty: string;
  amount: number;
  bankLinked: boolean;
};

export type SupplierRow = {
  id: string;
  dueDate: string;
  number: string;
  supplier: string;
  original: number;
  remaining: number;
  status: string;
  priority: string;
};

export type BankRow = {
  id: string;
  date: string;
  label: string;
  category: string;
  categoryKey: BankCategory;
  amount: number;
  linked: boolean;
  linkLabel: string;
  ignored: boolean;
  /** True om posten rimligen bör kopplas till faktura/skuld. */
  needsLink: boolean;
};

export type TaxAccountRow = {
  id: string;
  date: string;
  kind: string;
  description: string;
  amount: number;
  cadence: string;
};

export type AccountantPack = {
  period: AccountantPeriod;
  organizationName: string;
  organizationNumber: string;
  generatedAt: string;
  completeness: {
    score: number;
    readyLabel: string;
    items: CompletenessItem[];
  };
  moms: {
    outgoing: number;
    incoming: number;
    netToPay: number;
    reverseChargeBase: number;
    reverseChargeCount: number;
    rotBase: number;
    rotCount: number;
    /** Summa arbetskostnad som ROT kan sökas på. */
    rotLaborExVat: number;
    /** Uppskattat ROT (30 % av arbete). */
    rotEstimate: number;
    rows: MomRow[];
  };
  customerInvoices: InvoiceRow[];
  customerPayments: PaymentRow[];
  supplierInvoices: SupplierRow[];
  supplierPayments: PaymentRow[];
  bank: {
    inflow: number;
    outflow: number;
    count: number;
    /** Kopplade bland fakturaliknande poster. */
    linkedCount: number;
    /** Okopplade bland fakturaliknande (kund/leverantör/okänt). */
    unlinkedCount: number;
    /** Övriga bankposter (lön, bränsle, skatt …) — behöver inte kopplas. */
    otherCount: number;
    rows: BankRow[];
  };
  taxAccount: {
    balanceInfo: number | null;
    rows: TaxAccountRow[];
  };
  reserves: {
    moms: number;
    arbetsgivaravgift: number;
    personalskatt: number;
    semester: number;
  };
  totals: {
    customerInvoicedExVat: number;
    customerInvoicedVat: number;
    customerPaidInPeriod: number;
    supplierPaidInPeriod: number;
    openCustomerRemaining: number;
    openSupplierRemaining: number;
  };
};

const TAX_KIND: Record<string, string> = {
  preliminarskatt: "Preliminärskatt",
  forseningsavgift: "Förseningsavgift",
  kostnadsranta: "Kostnadsränta",
  intaktsranta: "Intäktsränta",
  momsbetalning: "Momsbetalning",
  arbetsgivaravgift: "Arbetsgivaravgift",
  ovrigt: "Övrigt",
};

function customerName(data: AppData, id: string): string {
  return data.customers.find((c) => c.id === id)?.name ?? "Okänd kund";
}

function supplierName(data: AppData, id: string): string {
  return data.suppliers.find((s) => s.id === id)?.name ?? "Okänd leverantör";
}

function projectName(data: AppData, id?: string | null): string {
  if (!id) return "—";
  return data.projects.find((p) => p.id === id)?.name ?? "—";
}

function bankLinkLabel(data: AppData, tx: AppData["bankTransactions"][number]): string {
  if (!tx.linkedEntityType || !tx.linkedEntityId) return "—";
  if (tx.linkedEntityType === "customer_invoice") {
    const inv = data.customerInvoices.find((i) => i.id === tx.linkedEntityId);
    return inv ? `Kundfaktura ${inv.invoiceNumber}` : "Kundfaktura";
  }
  if (tx.linkedEntityType === "supplier_invoice") {
    const inv = data.supplierInvoices.find((i) => i.id === tx.linkedEntityId);
    return inv ? `Skuld ${inv.invoiceNumber}` : "Leverantörsskuld";
  }
  const rec = data.recurringCosts.find((r) => r.id === tx.linkedEntityId);
  return rec ? `Återkommande: ${rec.name}` : "Återkommande";
}

function paymentBankLinked(
  data: AppData,
  entityType: "customer_invoice" | "supplier_invoice",
  invoiceId: string,
): boolean {
  return (data.bankTransactions ?? []).some(
    (t) => t.linkedEntityType === entityType && t.linkedEntityId === invoiceId,
  );
}

export function buildAccountantPack(
  data: AppData,
  period: AccountantPeriod,
): AccountantPack {
  const generatedAt = new Date().toISOString();

  const vatEntryRows: MomRow[] = data.vatEntries
    .filter((e) => !e.archivedAt && inPeriod(e.date, period))
    .map((e) => ({
      id: e.id,
      date: e.date,
      kind: e.kind,
      description: e.description,
      counterparty: "—",
      invoiceNumber: "—",
      baseExVat: e.baseAmount,
      vatAmount: e.vatAmount,
      source: "vat_entry" as const,
    }));

  const reverseInvoices = data.customerInvoices.filter(
    (i) =>
      !i.archivedAt &&
      !i.voidedAt &&
      i.status !== "utkast" &&
      resolveTaxMode(i) === "reverse_charge" &&
      inPeriod(i.invoiceDate, period),
  );

  const reverseRows: MomRow[] = reverseInvoices.map((i) => ({
    id: `rc_${i.id}`,
    date: i.invoiceDate,
    kind: "omvand" as const,
    description: `Omvänd skattskyldighet · ${i.invoiceNumber}`,
    counterparty: customerName(data, i.customerId),
    invoiceNumber: i.invoiceNumber,
    baseExVat: i.amountExVat,
    vatAmount: 0,
    source: "customer_invoice" as const,
  }));

  const rotInvoices = data.customerInvoices.filter(
    (i) =>
      !i.archivedAt &&
      !i.voidedAt &&
      i.status !== "utkast" &&
      resolveTaxMode(i) === "rot" &&
      inPeriod(i.invoiceDate, period),
  );
  const rotBase = rotInvoices.reduce((s, i) => s + i.amountExVat, 0);
  const rotLaborExVat = rotInvoices.reduce(
    (s, i) => s + calcRotEstimate(i).laborExVat,
    0,
  );
  const rotEstimate = rotInvoices.reduce(
    (s, i) => s + calcRotEstimate(i).estimatedDeduction,
    0,
  );

  // Undvik dubbelräkning: omvand-fakturor har ofta ingen vatEntry; vanliga har.
  const momsRows = [...vatEntryRows, ...reverseRows].sort((a, b) =>
    a.date.localeCompare(b.date),
  );

  const outgoing = momsRows
    .filter((r) => r.kind === "utgaende")
    .reduce((s, r) => s + r.vatAmount, 0);
  const incoming = momsRows
    .filter((r) => r.kind === "ingaende")
    .reduce((s, r) => s + r.vatAmount, 0);
  const reverseChargeBase = reverseRows.reduce((s, r) => s + r.baseExVat, 0);

  const customerInvoices: InvoiceRow[] = data.customerInvoices
    .filter(
      (i) =>
        !i.archivedAt &&
        !i.voidedAt &&
        i.status !== "utkast" &&
        inPeriod(i.invoiceDate, period),
    )
    .map((i) => ({
      id: i.id,
      date: i.invoiceDate,
      dueDate: i.dueDate,
      number: i.invoiceNumber,
      counterparty: customerName(data, i.customerId),
      project: projectName(data, i.projectId),
      amountExVat: i.amountExVat,
      vatAmount: i.vatAmount,
      amountIncVat: i.amountIncVat,
      reverseCharge: resolveTaxMode(i) === "reverse_charge",
      taxMode: resolveTaxMode(i),
      rotLabel: (() => {
        const mode = resolveTaxMode(i);
        return isPrivateDeductionMode(mode)
          ? rotStatusLabel(i.rotApplicationStatus, mode)
          : null;
      })(),
      rotLaborExVat: (() => {
        const mode = resolveTaxMode(i);
        return isPrivateDeductionMode(mode)
          ? calcRotEstimate(i, mode).laborExVat
          : null;
      })(),
      rotEstimate: (() => {
        const mode = resolveTaxMode(i);
        return isPrivateDeductionMode(mode)
          ? calcRotEstimate(i, mode).estimatedDeduction
          : null;
      })(),
      status: invoiceStatusLabel[i.status] ?? i.status,
      paid: i.paidAmount,
      remaining: i.remainingAmount,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const customerPayments: PaymentRow[] = data.customerInvoicePayments
    .filter((p) => inPeriod(p.paidAt, period))
    .map((p) => {
      const inv = data.customerInvoices.find((i) => i.id === p.invoiceId);
      return {
        id: p.id,
        paidAt: p.paidAt,
        invoiceNumber: inv?.invoiceNumber ?? "—",
        counterparty: inv ? customerName(data, inv.customerId) : "—",
        amount: p.amount,
        bankLinked: paymentBankLinked(data, "customer_invoice", p.invoiceId),
      };
    })
    .sort((a, b) => a.paidAt.localeCompare(b.paidAt));

  const supplierInvoices: SupplierRow[] = data.supplierInvoices
    .filter(
      (i) =>
        !i.archivedAt &&
        !i.voidedAt &&
        (inPeriod(i.dueDate, period) || i.remainingDebt > 0),
    )
    .filter(
      (i) =>
        inPeriod(i.dueDate, period) ||
        data.supplierInvoicePayments.some(
          (p) => p.invoiceId === i.id && inPeriod(p.paidAt, period),
        ),
    )
    .map((i) => ({
      id: i.id,
      dueDate: i.dueDate,
      number: i.invoiceNumber,
      supplier: supplierName(data, i.supplierId),
      original: i.originalAmount,
      remaining: i.remainingDebt,
      status: supplierStatusLabel[i.status] ?? i.status,
      priority: i.priority,
    }))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const supplierPayments: PaymentRow[] = data.supplierInvoicePayments
    .filter((p) => inPeriod(p.paidAt, period))
    .map((p) => {
      const inv = data.supplierInvoices.find((i) => i.id === p.invoiceId);
      return {
        id: p.id,
        paidAt: p.paidAt,
        invoiceNumber: inv?.invoiceNumber ?? "—",
        counterparty: inv ? supplierName(data, inv.supplierId) : "—",
        amount: p.amount,
        bankLinked: paymentBankLinked(data, "supplier_invoice", p.invoiceId),
      };
    })
    .sort((a, b) => a.paidAt.localeCompare(b.paidAt));

  const bankInPeriod = (data.bankTransactions ?? []).filter((t) =>
    inPeriod(t.bookedDate, period),
  );
  const bankRows: BankRow[] = bankInPeriod
    .map((t) => {
      const linked = Boolean(t.linkedEntityType && t.linkedEntityId);
      const ignored = Boolean(t.matchIgnored);
      const linkable = isLinkableBankTx(t);
      return {
        id: t.id,
        date: t.bookedDate,
        label: t.reference.trim() || t.text.trim() || "Bankpost",
        category: bankCategoryLabel(t.category),
        categoryKey: t.category,
        amount: t.amount,
        linked,
        linkLabel: bankLinkLabel(data, t),
        ignored,
        needsLink: linkable && !linked && !ignored,
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  // Bara kundinbetalning / leverantör / okänt "behöver" kopplas.
  // Lön, bränsle, skatt, abonnemang m.m. ska inte räknas som okopplade fakturor.
  const linkableTx = bankInPeriod.filter(isLinkableBankTx);
  const linkedCount = linkableTx.filter(
    (t) => t.linkedEntityType && t.linkedEntityId,
  ).length;
  const unlinkedCount = linkableTx.filter(
    (t) => !t.linkedEntityType && !t.matchIgnored,
  ).length;
  const otherCount = bankInPeriod.length - linkableTx.length;

  const taxRows: TaxAccountRow[] = (data.taxAccountEntries ?? [])
    .filter((e) => !e.archivedAt && inPeriod(e.date, period))
    .map((e) => ({
      id: e.id,
      date: e.date,
      kind: TAX_KIND[e.kind] ?? e.kind,
      description: e.description,
      amount: e.amount,
      cadence: e.cadence === "monthly" ? "Månadsvis" : "Engång",
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const reserves = {
    moms: data.taxReserves
      .filter((r) => r.kind === "moms")
      .reduce((s, r) => s + r.amount, 0),
    arbetsgivaravgift: data.taxReserves
      .filter((r) => r.kind === "arbetsgivaravgift")
      .reduce((s, r) => s + r.amount, 0),
    personalskatt: data.taxReserves
      .filter((r) => r.kind === "personalskatt")
      .reduce((s, r) => s + r.amount, 0),
    semester: data.taxReserves
      .filter((r) => r.kind === "semester")
      .reduce((s, r) => s + r.amount, 0),
  };

  const openCustomerRemaining = data.customerInvoices
    .filter(
      (i) =>
        !i.archivedAt &&
        !i.voidedAt &&
        i.remainingAmount > 0 &&
        i.status !== "utkast",
    )
    .reduce((s, i) => s + i.remainingAmount, 0);

  const openSupplierRemaining = data.supplierInvoices
    .filter((i) => !i.archivedAt && !i.voidedAt && i.remainingDebt > 0)
    .reduce((s, i) => s + i.remainingDebt, 0);

  const hasOrgNr = Boolean(
    data.organization.organizationNumber?.replace(/\D/g, "").length === 10,
  );
  const hasMomsData = momsRows.length > 0;
  const hasInvoices = customerInvoices.length > 0;
  const hasBank = bankRows.length > 0;
  const linkableTotal = linkableTx.length;
  const bankCoverageOk =
    !hasBank ||
    linkableTotal === 0 ||
    unlinkedCount === 0 ||
    linkedCount / linkableTotal >= 0.7;
  const hasTaxAccount =
    taxRows.length > 0 || data.settings.taxAccountBalance != null;

  const items: CompletenessItem[] = [
    {
      id: "orgnr",
      label: "Organisationsnummer",
      ok: hasOrgNr,
      detail: hasOrgNr
        ? data.organization.organizationNumber!
        : "Saknas — fyll i under Inställningar",
      href: "/installningar",
    },
    {
      id: "moms",
      label: "Momsunderlag i perioden",
      ok: hasMomsData,
      detail: hasMomsData
        ? `${momsRows.length} rader (inkl. omvänd)`
        : "Inga momsposter eller omvända fakturor i perioden",
      href: "/moms",
    },
    {
      id: "fakturor",
      label: "Kundfakturor i perioden",
      ok: hasInvoices,
      detail: hasInvoices
        ? `${customerInvoices.length} fakturor`
        : "Inga kundfakturor med fakturadatum i perioden",
      href: "/fakturor",
    },
    {
      id: "bank",
      label: "Bankunderlag i perioden",
      ok: hasBank,
      detail: hasBank
        ? `${bankRows.length} transaktioner`
        : "Importera bank-CSV för perioden",
      href: "/bank",
    },
    {
      id: "match",
      label: "Bank kopplad till fakturor",
      ok: hasBank ? bankCoverageOk : false,
      detail: hasBank
        ? linkableTotal === 0
          ? `${bankRows.length} bankposter — inga fakturaliknande att koppla`
          : `${linkedCount} kopplade · ${unlinkedCount} fakturaliknande okopplade` +
            (otherCount > 0
              ? ` · ${otherCount} övriga (lön/bränsle/skatt m.m.)`
              : "")
        : "Kräver bankimport först",
      href: "/bank",
    },
    {
      id: "skattekonto",
      label: "Skattekonto / SKV-poster",
      ok: hasTaxAccount,
      detail: hasTaxAccount
        ? taxRows.length
          ? `${taxRows.length} poster i perioden`
          : "Saldo angivet (inga poster i perioden)"
        : "Lägg in saldo eller poster under Moms",
      href: "/moms",
    },
  ];

  const okCount = items.filter((i) => i.ok).length;
  const score = Math.round((okCount / items.length) * 100);
  const readyLabel =
    score >= 85
      ? "Stark underlagskvalitet"
      : score >= 60
        ? "Användbart — komplettera gärna"
        : "Tunt underlag — fyll luckorna";

  return {
    period,
    organizationName: data.organization.name || "Företag utan namn",
    organizationNumber: data.organization.organizationNumber ?? "",
    generatedAt,
    completeness: { score, readyLabel, items },
    moms: {
      outgoing,
      incoming,
      netToPay: Math.max(0, outgoing - incoming),
      reverseChargeBase,
      reverseChargeCount: reverseRows.length,
      rotBase,
      rotCount: rotInvoices.length,
      rotLaborExVat,
      rotEstimate,
      rows: momsRows,
    },
    customerInvoices,
    customerPayments,
    supplierInvoices,
    supplierPayments,
    bank: {
      inflow: bankRows.filter((r) => r.amount > 0).reduce((s, r) => s + r.amount, 0),
      outflow: bankRows
        .filter((r) => r.amount < 0)
        .reduce((s, r) => s + Math.abs(r.amount), 0),
      count: bankRows.length,
      linkedCount,
      unlinkedCount,
      otherCount,
      rows: bankRows,
    },
    taxAccount: {
      balanceInfo:
        data.settings.taxAccountBalance == null
          ? null
          : data.settings.taxAccountBalance,
      rows: taxRows,
    },
    reserves,
    totals: {
      customerInvoicedExVat: customerInvoices.reduce(
        (s, i) => s + i.amountExVat,
        0,
      ),
      customerInvoicedVat: customerInvoices.reduce((s, i) => s + i.vatAmount, 0),
      customerPaidInPeriod: customerPayments.reduce((s, p) => s + p.amount, 0),
      supplierPaidInPeriod: supplierPayments.reduce((s, p) => s + p.amount, 0),
      openCustomerRemaining,
      openSupplierRemaining,
    },
  };
}
