import type {
  AppData,
  CashflowScenario,
  CustomerInvoice,
  SupplierInvoice,
} from "@/types";
import { addDaysIso, todayIso } from "@/lib/format";
import { normalizeSettings } from "@/lib/settings";

const UPCOMING_JOB_PREFIX = "Kommande jobb:";

export interface DayForecast {
  date: string;
  inflow: number;
  outflow: number;
  net: number;
  balance: number;
}

/** Automatiska poster som visas i listan (utöver manuella kassaflödeshändelser). */
export type AutoCashflowItem = {
  id: string;
  date: string;
  description: string;
  amount: number;
  source: "kundfaktura" | "leverantorsskuld" | "aterkommande";
};

/** Vikt på automatiska kundinbetalningar per scenario. */
export const RECEIVABLE_SCENARIO_WEIGHT: Record<CashflowScenario, number> = {
  forsiktigt: 0.5,
  forvantat: 0.85,
  optimistiskt: 1,
};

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
  // Samma öppna-skuld-regel som free-money / supplier-outflow.
  return data.supplierInvoices.filter(
    (i) => !i.archivedAt && !i.voidedAt && i.remainingDebt > 0,
  );
}

/** Förfallen kundfaktura räknas in idag; annars på förfallodatum. */
export function receivablePayDate(dueDate: string, today: string): string {
  return dueDate < today ? today : dueDate;
}

/**
 * Planerade leverantörsbetalningar som datum → belopp inom [today, limit].
 * Samma regler som supplier-outflow, men uppdelat per dag.
 */
export function supplierPaymentSchedule(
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
): { date: string; amount: number }[] {
  const remaining = Math.max(0, invoice.remainingDebt);
  if (remaining <= 0) return [];

  const installment = invoice.installmentAmount;
  const start = invoice.nextPaymentDate;
  const out: { date: string; amount: number }[] = [];

  if (installment > 0 && start) {
    const paidCount = invoice.installmentsPaid ?? 0;
    const planCount = invoice.installmentPlanCount;
    const maxPayments =
      planCount != null && planCount > 0
        ? Math.max(0, planCount - paidCount)
        : Math.ceil(remaining / installment) + 2;

    let left = remaining;
    let payDate = start;
    let n = 0;
    while (payDate <= limit && left > 0 && n < maxPayments && n < 36) {
      const amount = Math.min(left, installment);
      // Missad del: lägg på idag så den syns i prognosen.
      const date = payDate < today ? today : payDate;
      if (date <= limit) {
        out.push({ date, amount });
        left -= amount;
      }
      payDate = addDaysIso(payDate, 30);
      n += 1;
    }
    return out;
  }

  if (invoice.dueDate <= limit) {
    const date = invoice.dueDate < today ? today : invoice.dueDate;
    out.push({ date, amount: remaining });
  }
  return out;
}

function customerName(data: AppData, customerId: string): string {
  return data.customers.find((c) => c.id === customerId)?.name ?? "Kund";
}

function supplierName(data: AppData, supplierId: string): string {
  return data.suppliers.find((s) => s.id === supplierId)?.name ?? "Leverantör";
}

/** Lista automatiska in/ut för UI (kommande händelser). */
export function listAutoCashflowItems(
  data: AppData,
  days = 90,
  scenario: CashflowScenario = "forvantat",
): AutoCashflowItem[] {
  const today = todayIso();
  const limit = addDaysIso(today, days);
  const weight = RECEIVABLE_SCENARIO_WEIGHT[scenario];
  const items: AutoCashflowItem[] = [];

  for (const inv of openCustomerInvoices(data)) {
    const date = receivablePayDate(inv.dueDate, today);
    if (date > limit) continue;
    const amount = Math.round(inv.remainingAmount * weight);
    if (amount < 1) continue;
    items.push({
      id: `auto-ar-${inv.id}`,
      date,
      description: `Kundfaktura ${inv.invoiceNumber} · ${customerName(data, inv.customerId)}`,
      amount,
      source: "kundfaktura",
    });
  }

  for (const inv of openSupplierInvoices(data)) {
    for (const pay of supplierPaymentSchedule(inv, today, limit)) {
      items.push({
        id: `auto-ap-${inv.id}-${pay.date}`,
        date: pay.date,
        description: `Skuld ${inv.invoiceNumber} · ${supplierName(data, inv.supplierId)}`,
        amount: -Math.round(pay.amount),
        source: "leverantorsskuld",
      });
    }
  }

  return items.sort((a, b) => a.date.localeCompare(b.date));
}

export function buildDailyForecast(
  data: AppData,
  scenario: CashflowScenario,
  days = 90,
): DayForecast[] {
  const settings = normalizeSettings(data.settings);
  const start = todayIso();
  const limit = addDaysIso(start, days);
  let balance =
    settings.bankBalance +
    (settings.hasCreditFacility ? settings.creditAvailable : 0);
  const result: DayForecast[] = [];

  const receivableWeight = RECEIVABLE_SCENARIO_WEIGHT[scenario];

  // Förbered automatiska flöden per dag.
  const autoIn = new Map<string, number>();
  const autoOut = new Map<string, number>();

  for (const inv of openCustomerInvoices(data)) {
    const date = receivablePayDate(inv.dueDate, start);
    if (date > limit) continue;
    const amount = inv.remainingAmount * receivableWeight;
    autoIn.set(date, (autoIn.get(date) ?? 0) + amount);
  }

  for (const inv of openSupplierInvoices(data)) {
    for (const pay of supplierPaymentSchedule(inv, start, limit)) {
      autoOut.set(pay.date, (autoOut.get(pay.date) ?? 0) + pay.amount);
    }
  }

  for (let i = 0; i <= days; i += 1) {
    const date = addDaysIso(start, i);
    // Kommande jobb hålls utanför (samma som huvudprognosen i free-money).
    const events = data.cashflowEvents.filter(
      (e) =>
        !e.archivedAt &&
        e.date === date &&
        !e.description.startsWith(UPCOMING_JOB_PREFIX),
    );

    let inflow = autoIn.get(date) ?? 0;
    let outflow = autoOut.get(date) ?? 0;

    for (const event of events) {
      const weighted = event.amount * event.scenarioWeights[scenario];
      if (weighted >= 0) inflow += weighted;
      else outflow += Math.abs(weighted);
    }

    for (const cost of data.recurringCosts.filter((c) => c.active)) {
      const day = Number(date.slice(8, 10));
      if (day === cost.dayOfMonth) {
        outflow += cost.amount;
      }
    }

    const net = inflow - outflow;
    balance += net;
    result.push({
      date,
      inflow: Math.round(inflow),
      outflow: Math.round(outflow),
      net: Math.round(net),
      balance: Math.round(balance),
    });
  }

  return result;
}
