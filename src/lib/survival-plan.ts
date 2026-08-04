import { calcFreeMoney } from "@/lib/free-money";
import { addDaysIso, formatSek, todayIso } from "@/lib/format";
import {
  recurringOutflowByDays,
  totalSupplierOutflowByLimit,
} from "@/lib/supplier-outflow";
import type { AppData } from "@/types";

export type SurvivalStatus = "critical" | "tight" | "stable";

export type SurvivalAction = {
  id: string;
  horizon: "nu" | 30 | 60 | 90;
  priority: "high" | "medium" | "low";
  title: string;
  body: string;
  href?: string;
  hrefLabel?: string;
  amount?: number;
};

export type SurvivalHorizon = {
  days: 30 | 60 | 90;
  label: string;
  inflow: number;
  outflow: number;
  net: number;
  forecastBalance: number;
  creditLeft: number;
};

export type SurvivalCallItem = {
  id: string;
  label: string;
  amount: number;
  dueDate: string;
  overdue: boolean;
};

export type SurvivalDebtItem = {
  id: string;
  label: string;
  amount: number;
  dueDate: string;
  overdue: boolean;
  nextInstallment: number;
  nextPaymentDate: string | null;
};

export type SurvivalPlan = {
  status: SurvivalStatus;
  headline: string;
  summary: string;
  bankBalance: number;
  creditAvailable: number;
  creditLimit: number;
  creditUsed: number;
  creditUsedShare: number;
  freeMoney: number;
  freeMoneyIfCustomersPay: number;
  roomToAct: number;
  cashToCollect: number;
  supplierDebtTotal: number;
  overdueSupplierDebt: number;
  vatToReserve: number;
  staffToReserve: number;
  /** Nettolön att betala ut. */
  wagesNetToPay: number;
  /** Bruttolön perioden. */
  wagesGross: number;
  /** Lön + AG + semester som måste täckas (glöm inte). */
  staffPayrollToCover: number;
  /** Ungefär hur mycket som behövs in för att komma under 75 % kreditutnyttjande. */
  cashToEaseCredit: number;
  /** Kr som behövs för fria pengar ≥ 0. */
  toPositiveFreeMoney: number;
  /** Kr som behövs för 30-dagarsprognos ≥ 0. */
  toPositiveForecast30: number;
  /** Kr som fortfarande saknas även om alla öppna kundfakturor betalas. */
  gapAfterCustomersPay: number;
  /** Ungefärliga fakturerbara timmar totalt för att täcka toPositiveFreeMoney. */
  breakEvenHours: number | null;
  /** Ungefärliga veckor med nuvarande personalkapacitet. */
  breakEvenWeeks: number | null;
  /** Fakturerbar kapacitet per vecka (personer × 40 tim heltid). */
  weeklyCapacityHours: number;
  /** Antal aktiva medarbetare som räknas i kapaciteten. */
  activeStaffCount: number;
  /** Snitt timpeng som används i break-even. */
  avgBillableRateExVat: number;
  unbilledHours: number;
  unbilledEstimateExVat: number;
  draftInvoiceCount: number;
  horizons: SurvivalHorizon[];
  actions: SurvivalAction[];
  callCustomers: SurvivalCallItem[];
  payDebts: SurvivalDebtItem[];
};

function customerName(data: AppData, customerId: string) {
  return data.customers.find((c) => c.id === customerId)?.name ?? "Kund";
}

function supplierName(data: AppData, supplierId: string) {
  return data.suppliers.find((s) => s.id === supplierId)?.name ?? "Leverantör";
}

function quoteTitle(q: { title: string; quoteNumber: string }) {
  return q.title?.trim() || q.quoteNumber || "Offert";
}

const HORIZON_ORDER: Record<SurvivalAction["horizon"], number> = {
  nu: 0,
  30: 1,
  60: 2,
  90: 3,
};

const PRIORITY_ORDER: Record<SurvivalAction["priority"], number> = {
  high: 0,
  medium: 1,
  low: 2,
};

/** Stabil ordning inom horisont — kassa först. */
const ACTION_SEQUENCE: Record<string, number> = {
  "send-drafts": 10,
  "invoice-approved-quote": 20,
  "invoice-unbilled": 30,
  "collect-now": 40,
  "monday-collect": 45,
  "stop-leak": 50,
  "overdue-debts": 60,
  "vat-buffer": 70,
  "staff-payroll": 75,
  "friday-bank": 80,
  "cut-recurring": 90,
  "plan-debts": 100,
  "ease-credit": 110,
  "staff-reserve": 120,
  "buffer-90": 130,
};

export function buildSurvivalPlan(data: AppData): SurvivalPlan {
  const today = todayIso();
  const base = calcFreeMoney(data);
  const inDays = (days: number) => addDaysIso(today, days);
  const diaryCutoff = addDaysIso(today, -60);

  const openInvoices = data.customerInvoices.filter(
    (i) =>
      !i.archivedAt &&
      !i.voidedAt &&
      i.remainingAmount > 0 &&
      i.status !== "utkast" &&
      i.status !== "betald",
  );

  const draftInvoices = data.customerInvoices.filter(
    (i) => !i.archivedAt && !i.voidedAt && i.status === "utkast",
  );

  const suppliers = data.supplierInvoices.filter(
    (i) => !i.archivedAt && !i.voidedAt && i.remainingDebt > 0,
  );

  const cashToCollect = openInvoices.reduce((s, i) => s + i.remainingAmount, 0);

  const creditUsedShare =
    base.creditLimit > 0 ? base.creditUsed / base.creditLimit : 0;

  const targetUsed = base.creditLimit * 0.75;
  const cashToEaseCredit = Math.max(0, base.creditUsed - targetUsed);

  const toPositiveFreeMoney = Math.max(0, -base.freeMoney);
  const toPositiveForecast30 = Math.max(0, -base.forecast30);
  const gapAfterCustomersPay = Math.max(0, -base.freeMoneyIfCustomersPay);

  const activeEmployees = data.employees.filter((e) => !e.archivedAt);
  const activeStaffCount = activeEmployees.length;
  const rates = activeEmployees
    .map((e) => e.billableRateExVat)
    .filter((r) => r > 0);
  const avgBillableRateExVat =
    rates.length > 0
      ? rates.reduce((s, r) => s + r, 0) / rates.length
      : 0;

  // Heltid = 40 tim/person och vecka. Utan personal i registret: ingen kapacitet.
  const FULL_TIME_WEEK_HOURS = 40;
  const weeklyCapacityHours = activeStaffCount * FULL_TIME_WEEK_HOURS;

  const weeklyRecurring = recurringOutflowByDays(
    data.recurringCosts ?? [],
    30,
  ) / 4;
  const criticalInstallments = suppliers
    .filter(
      (s) =>
        s.dueDate < today ||
        (s.nextPaymentDate != null && s.nextPaymentDate <= inDays(7)),
    )
    .reduce(
      (s, inv) =>
        s +
        (inv.installmentAmount > 0
          ? Math.min(inv.installmentAmount, inv.remainingDebt)
          : inv.remainingDebt),
      0,
    );
  // Break-even: totalt gap till fria pengar (inte "denna vecka").
  const breakEvenTarget =
    toPositiveFreeMoney > 0
      ? toPositiveFreeMoney
      : weeklyRecurring + criticalInstallments;
  const breakEvenHours =
    avgBillableRateExVat > 0 && breakEvenTarget > 0
      ? Math.ceil((breakEvenTarget / avgBillableRateExVat) * 10) / 10
      : null;
  const breakEvenWeeks =
    breakEvenHours != null && weeklyCapacityHours > 0
      ? Math.ceil((breakEvenHours / weeklyCapacityHours) * 10) / 10
      : null;

  const recentWorkLogs = (data.workLogs ?? []).filter(
    (w) => !w.archivedAt && w.billableHours > 0 && w.date >= diaryCutoff,
  );
  const unbilledHours = recentWorkLogs.reduce(
    (s, w) => s + (w.billableHours || 0),
    0,
  );
  const unbilledEstimateExVat = recentWorkLogs.reduce((s, w) => {
    const rate =
      w.hourlyRateExVat > 0 ? w.hourlyRateExVat : avgBillableRateExVat;
    return s + w.billableHours * rate + (w.materialsCostExVat || 0);
  }, 0);

  const approvedQuotes = (data.quotes ?? []).filter(
    (q) => !q.archivedAt && q.status === "godkand",
  );
  const quotesNeedingInvoice = approvedQuotes.filter((q) => {
    const hasOpenOrPaid = data.customerInvoices.some(
      (inv) =>
        !inv.archivedAt &&
        !inv.voidedAt &&
        inv.customerId === q.customerId &&
        (q.projectId ? inv.projectId === q.projectId : true) &&
        inv.status !== "utkast",
    );
    return !hasOpenOrPaid;
  });

  let status: SurvivalStatus = "stable";
  if (
    base.creditAvailable < 15000 ||
    creditUsedShare >= 0.85 ||
    base.freeMoney < -100000
  ) {
    status = "critical";
  } else if (
    creditUsedShare >= 0.6 ||
    base.freeMoney < 0 ||
    base.roomToAct < 30000
  ) {
    status = "tight";
  }

  const headline =
    status === "critical"
      ? "Läget är akut — fokusera på cash de närmaste dagarna"
      : status === "tight"
        ? "Läget är ansträngt — ni kan vända det med disciplin"
        : "Läget är hanterbart — håll rutinen och bygg buffert";

  const summary =
    status === "critical"
      ? `Kontot ligger på ${formatSek(base.bankBalance)} och ${Math.round(creditUsedShare * 100)} % av krediten är utnyttjad. Samla in innan ni betalar det som kan vänta. Prioritet: kundpengar in, förhandla skulder, rör inte krediten i onödan.`
      : status === "tight"
        ? `Fria pengar ${formatSek(base.freeMoney)}. Om kunderna betalar öppna fakturor landar ni på ca ${formatSek(base.freeMoneyIfCustomersPay)}. Samla in innan ni betalar det som kan vänta.`
        : `Fria pengar ${formatSek(base.freeMoney)}. Fortsätt fakturera snabbt, lägg undan moms och håll kreditutnyttjandet lågt.`;

  const receivablesByDays = (days: number) =>
    openInvoices
      .filter((i) => i.dueDate <= inDays(days))
      .reduce((s, i) => s + i.remainingAmount, 0);

  const outflowByDays = (days: number) =>
    totalSupplierOutflowByLimit(suppliers, today, inDays(days)) +
    recurringOutflowByDays(data.recurringCosts ?? [], days);

  const horizons: SurvivalHorizon[] = ([30, 60, 90] as const).map((days) => {
    const inflow = receivablesByDays(days);
    const outflow = outflowByDays(days);
    const forecastBalance =
      days === 30
        ? base.forecast30
        : days === 60
          ? base.forecast60
          : base.forecast90;
    const creditLeft =
      days === 30
        ? base.forecastCreditLeft30
        : days === 60
          ? base.forecastCreditLeft60
          : base.forecastCreditLeft90;
    return {
      days,
      label: `${days} dagar`,
      inflow,
      outflow,
      net: inflow - outflow,
      forecastBalance,
      creditLeft,
    };
  });

  const callCustomers: SurvivalCallItem[] = [...openInvoices]
    .sort((a, b) => {
      const ao = a.dueDate < today ? 0 : 1;
      const bo = b.dueDate < today ? 0 : 1;
      if (ao !== bo) return ao - bo;
      return b.remainingAmount - a.remainingAmount;
    })
    .slice(0, 8)
    .map((i) => ({
      id: i.id,
      label: `${customerName(data, i.customerId)} · ${i.invoiceNumber}`,
      amount: i.remainingAmount,
      dueDate: i.dueDate,
      overdue: i.dueDate < today,
    }));

  const payDebts: SurvivalDebtItem[] = [...suppliers]
    .sort((a, b) => {
      const ao = a.dueDate < today ? 0 : 1;
      const bo = b.dueDate < today ? 0 : 1;
      if (ao !== bo) return ao - bo;
      const ap = a.priority === "kritisk" ? 0 : a.priority === "hog" ? 1 : 2;
      const bp = b.priority === "kritisk" ? 0 : b.priority === "hog" ? 1 : 2;
      if (ap !== bp) return ap - bp;
      return a.dueDate.localeCompare(b.dueDate);
    })
    .slice(0, 8)
    .map((i) => ({
      id: i.id,
      label: `${supplierName(data, i.supplierId)} · ${i.invoiceNumber}`,
      amount: i.remainingDebt,
      dueDate: i.dueDate,
      overdue: i.dueDate < today,
      nextInstallment: i.installmentAmount,
      nextPaymentDate: i.nextPaymentDate ?? null,
    }));

  const actions: SurvivalAction[] = [];

  // 1) Skicka utkast
  if (draftInvoices.length > 0) {
    const draftSum = draftInvoices.reduce(
      (s, i) => s + (i.amountIncVat || i.remainingAmount || 0),
      0,
    );
    actions.push({
      id: "send-drafts",
      horizon: "nu",
      priority: "high",
      title: `Skicka ${draftInvoices.length} fakturautkast`,
      body: `Utkast syns inte hos kunden. Skicka dem nu — ca ${formatSek(draftSum)} kan börja ticka in. Samla in innan ni betalar det som kan vänta.`,
      href: "/fakturor",
      hrefLabel: "Skicka utkast",
      amount: draftSum,
    });
  }

  // 2) Godkänd offert utan faktura
  if (quotesNeedingInvoice.length > 0) {
    const top = quotesNeedingInvoice
      .slice()
      .sort((a, b) => b.amountExVat - a.amountExVat)[0];
    const more =
      quotesNeedingInvoice.length > 1
        ? ` (+${quotesNeedingInvoice.length - 1} till)`
        : "";
    actions.push({
      id: "invoice-approved-quote",
      horizon: "nu",
      priority: "high",
      title: "Fakturera godkänd offert",
      body: `“${quoteTitle(top)}” till ${customerName(data, top.customerId)} (${formatSek(top.amountExVat)} exkl. moms) saknar faktura${more}. Gör om till faktura i dag.`,
      href: "/fakturor/ny",
      hrefLabel: "Ny faktura",
      amount: top.amountExVat,
    });
  }

  // 3) Ofakturerat arbete
  if (unbilledHours > 0) {
    actions.push({
      id: "invoice-unbilled",
      horizon: "nu",
      priority: "high",
      title: "Fakturera utfört arbete i dagboken",
      body: `Ca ${unbilledHours.toLocaleString("sv-SE")} tim senaste 60 dagarna — ungefär ${formatSek(unbilledEstimateExVat)} exkl. moms om ni fakturerar. Ogjorda fakturor syns inte hos kunden.`,
      href: unbilledEstimateExVat > 0 ? "/fakturor/ny" : "/byggdagbok",
      hrefLabel: unbilledEstimateExVat > 0 ? "Skapa faktura" : "Öppna dagboken",
      amount: unbilledEstimateExVat || undefined,
    });
  }

  // 4) Inkasso med namn
  if (cashToCollect > 0) {
    const topCalls = callCustomers.slice(0, 3);
    const who = topCalls
      .map(
        (c) =>
          `${c.label.split(" · ")[0]} (${formatSek(c.amount)}${c.overdue ? " förfallen" : ""})`,
      )
      .join(", sedan ");
    actions.push({
      id: "collect-now",
      horizon: "nu",
      priority: "high",
      title: "Ring / påminn kunder med öppna fakturor",
      body: `${formatSek(cashToCollect)} ligger ute. Börja med: ${who}. Be om delbetalning om helbeloppet dröjer. Samla in innan ni betalar det som kan vänta.`,
      href: "/fakturor",
      hrefLabel: "Öppna fakturor",
      amount: cashToCollect,
    });
  }

  // 5) Stoppa läckage
  if (status === "critical" || status === "tight" || base.freeMoney < 0) {
    actions.push({
      id: "stop-leak",
      horizon: "nu",
      priority: "high",
      title: "Stoppa icke-nödvändiga uttag från företagskontot",
      body: "Inga privata kortköp, inga nya abonnemang, ingen dyr finansiering. Varje krona kredit kvar är syre. Granska senaste bankraderna.",
      href: "/bank",
      hrefLabel: "Granska banken",
    });
  }

  // 6) Förfallna skulder — förhandla
  if (base.overdueSupplierDebt > 0) {
    const topDebt = payDebts.find((d) => d.overdue) ?? payDebts[0];
    const tip = topDebt
      ? topDebt.nextInstallment > 0
        ? `Störst nu: ${topDebt.label} (${formatSek(topDebt.amount)}) — håll er till delbetalning ${formatSek(topDebt.nextInstallment)}.`
        : `Störst nu: ${topDebt.label} (${formatSek(topDebt.amount)}) — lägg en delbetalning i Skulder (använd avbetalningsförslaget) i stället för att tömma krediten.`
      : "Be om avbetalningsplan hellre än att tömma sista krediten.";
    actions.push({
      id: "overdue-debts",
      horizon: "nu",
      priority: "high",
      title: "Förhandla förfallna leverantörsskulder",
      body: `${formatSek(base.overdueSupplierDebt)} är förfallet. ${tip} Betala inte allt som kan vänta innan kundpengar kommit in.`,
      href: "/skulder",
      hrefLabel: "Öppna skulder",
      amount: base.overdueSupplierDebt,
    });
  }

  // 7) Moms
  if (base.vatToReserve > 0) {
    actions.push({
      id: "vat-buffer",
      horizon: 30,
      priority: "high",
      title: "Lägg undan moms — rör den inte",
      body: `${formatSek(base.vatToReserve)} ska inte användas till leverantörer. Nästa momsbetalning knäcker annars krediten igen.`,
      href: "/moms",
      hrefLabel: "Öppna moms",
      amount: base.vatToReserve,
    });
  }

  // 8) Fredagsritual bank
  actions.push({
    id: "friday-bank",
    horizon: 30,
    priority: "medium",
    title: "Fredag: ladda upp bank-CSV",
    body: "Utan färsk bankfil gissar ni. Fredagsrutinen håller saldo, kredit och råd sanna inför helgen.",
    href: "/bank",
    hrefLabel: "Till bank",
  });

  // 9) Måndagsritual inkasso
  if (cashToCollect > 0) {
    actions.push({
      id: "monday-collect",
      horizon: 30,
      priority: "medium",
      title: "Måndag: inkasso-runda 20 minuter",
      body: `Ring eller mejla de ${Math.min(3, callCustomers.length)} högst prioriterade fakturorna i listan nedan. Upprepa varje måndag tills ${formatSek(cashToCollect)} är inne.`,
      href: "/fakturor",
      hrefLabel: "Öppna fakturor",
      amount: cashToCollect,
    });
  }

  // 10) Återkommande kostnader
  const topRecurring = [...(data.recurringCosts ?? [])]
    .filter((c) => c.active && c.amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 3);
  if (topRecurring.length > 0 && (status === "critical" || status === "tight")) {
    const list = topRecurring
      .map((c) => `${c.name} (${formatSek(c.amount)}/mån)`)
      .join(", ");
    const sum = topRecurring.reduce((s, c) => s + c.amount, 0);
    actions.push({
      id: "cut-recurring",
      horizon: 30,
      priority: "medium",
      title: "Granska största återkommande kostnaderna",
      body: `Störst nu: ${list}. Pausa det som inte är syre. Summa i listan: ${formatSek(sum)}/mån.`,
      href: "/kassaflode",
      hrefLabel: "Öppna kassaflöde",
      amount: sum,
    });
  }

  // 11) Skuldplan
  if (base.supplierDebtTotal > 0) {
    actions.push({
      id: "plan-debts",
      horizon: 60,
      priority: "medium",
      title: "Lägg om skulder till tydliga delbetalningar",
      body: `Totalt ${formatSek(base.supplierDebtTotal)} i leverantörsskulder. Använd avbetalningsförslaget under Skulder så prognosen stämmer — betala inte allt på en gång med kredit.`,
      href: "/skulder",
      hrefLabel: "Planera skulder",
      amount: base.supplierDebtTotal,
    });
  }

  // 12) Ease credit — bara om ≥ 75 %
  if (cashToEaseCredit > 0 && creditUsedShare >= 0.75) {
    actions.push({
      id: "ease-credit",
      horizon: 60,
      priority: "medium",
      title: "Sikta under 75 % kreditutnyttjande",
      body: `Ni behöver ungefär ${formatSek(cashToEaseCredit)} mer in (eller mindre ut) för att komma under 75 % av limit ${formatSek(base.creditLimit)}.`,
      href: "/bank",
      hrefLabel: "Uppdatera bankfil",
      amount: cashToEaseCredit,
    });
  }

  // 13) Personal — lön + AG + semester (ska inte glömmas i kris)
  if (base.staffPayrollToCover > 0) {
    const isCritical = status === "critical" || status === "tight";
    actions.push({
      id: "staff-payroll",
      horizon: isCritical ? "nu" : 30,
      priority: isCritical ? "high" : "medium",
      title: "Täck personallön (glöm inte)",
      body: `${formatSek(base.staffPayrollToCover)} för perioden: nettolön ${formatSek(base.wagesNetToPay)}, AG/skatt ${formatSek(base.employerAndTaxToReserve)}, semester ${formatSek(base.vacationProvision)}. Brutto ${formatSek(base.wagesGross)}. Det är inte fria pengar.`,
      href: "/anstallda",
      hrefLabel: "Se personal",
      amount: base.staffPayrollToCover,
    });
  } else if (base.employerAndTaxToReserve + base.vacationProvision > 0) {
    actions.push({
      id: "staff-reserve",
      horizon: 90,
      priority: "medium",
      title: "Håll personalavgifter utanför “fria pengar”",
      body: `${formatSek(base.employerAndTaxToReserve + base.vacationProvision)} i arbetsgivaravgift, skatt och semester. Det är inte spenderbara pengar.`,
      href: "/anstallda",
      hrefLabel: "Se personal",
      amount: base.employerAndTaxToReserve + base.vacationProvision,
    });
  }

  // 14) Buffert
  actions.push({
    id: "buffer-90",
    horizon: 90,
    priority: "low",
    title: "Bygg en liten buffert ovanpå noll",
    body: "Mål efter akuten: positivt fria pengar och kreditutnyttjande under 50 %. Då tål ni nästa moms/lön utan panik.",
    href: "/kassaflode",
    hrefLabel: "Se kassaflöde",
  });

  // Om inget inkasso/fakturering fanns — behåll ett fakturera-steg
  if (
    !actions.some((a) =>
      ["send-drafts", "invoice-approved-quote", "invoice-unbilled"].includes(
        a.id,
      ),
    )
  ) {
    actions.push({
      id: "invoice-unbilled",
      horizon: 30,
      priority: "high",
      title: "Fakturera utfört arbete inom 7 dagar",
      body: "Ogjorda fakturor syns inte hos kunden. Använd byggdagboken och skicka faktura samma vecka.",
      href: "/byggdagbok",
      hrefLabel: "Öppna dagboken",
    });
  }

  actions.sort((a, b) => {
    const h = HORIZON_ORDER[a.horizon] - HORIZON_ORDER[b.horizon];
    if (h !== 0) return h;
    const p = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
    if (p !== 0) return p;
    return (ACTION_SEQUENCE[a.id] ?? 999) - (ACTION_SEQUENCE[b.id] ?? 999);
  });

  return {
    status,
    headline,
    summary,
    bankBalance: base.bankBalance,
    creditAvailable: base.creditAvailable,
    creditLimit: base.creditLimit,
    creditUsed: base.creditUsed,
    creditUsedShare,
    freeMoney: base.freeMoney,
    freeMoneyIfCustomersPay: base.freeMoneyIfCustomersPay,
    roomToAct: base.roomToAct,
    cashToCollect,
    supplierDebtTotal: base.supplierDebtTotal,
    overdueSupplierDebt: base.overdueSupplierDebt,
    vatToReserve: base.vatToReserve,
    staffToReserve: base.staffPayrollToCover,
    wagesNetToPay: base.wagesNetToPay,
    wagesGross: base.wagesGross,
    staffPayrollToCover: base.staffPayrollToCover,
    cashToEaseCredit,
    toPositiveFreeMoney,
    toPositiveForecast30,
    gapAfterCustomersPay,
    breakEvenHours,
    breakEvenWeeks,
    weeklyCapacityHours,
    activeStaffCount,
    avgBillableRateExVat,
    unbilledHours,
    unbilledEstimateExVat,
    draftInvoiceCount: draftInvoices.length,
    horizons,
    actions,
    callCustomers,
    payDebts,
  };
}
