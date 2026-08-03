import { addDaysIso, todayIso } from "@/lib/format";
import { calcFreeMoney, calcVatSummary } from "@/lib/free-money";
import { totalSupplierOutflowByLimit } from "@/lib/supplier-outflow";
import type { AppData } from "@/types";

export type HealthBand = "excellent" | "good" | "risk" | "critical";

export interface HealthFactor {
  id: string;
  label: string;
  score: number;
  weight: number;
  detail: string;
}

export interface CompanyHealthResult {
  score: number;
  band: HealthBand;
  bandLabel: string;
  factors: HealthFactor[];
  explanation: string;
  todayActions: string[];
  risks: string[];
  improvements: string[];
  /**
   * Hypotetisk hälsa om öppna kundfakturor betalas och
   * skulder följs enligt plan i 90 dagar.
   */
  followPlan: {
    score: number;
    band: HealthBand;
    bandLabel: string;
    delta: number;
    summary: string;
  };
}

function clamp(n: number, min = 0, max = 100) {
  return Math.max(min, Math.min(max, n));
}

function bandOf(score: number): { band: HealthBand; bandLabel: string } {
  if (score >= 85) return { band: "excellent", bandLabel: "Mycket bra" };
  if (score >= 65) return { band: "good", bandLabel: "Bra" };
  if (score >= 40) return { band: "risk", bandLabel: "Risknivå" };
  return { band: "critical", bandLabel: "Kritisk nivå" };
}

type HealthMetrics = {
  freeMoney: number;
  bankBalance: number;
  forecast30: number;
  forecast60: number;
  supplierDebtTotal: number;
  /** Skuldbetalningar enligt plan inom 90 dagar. */
  supplierDebtNear: number;
  customerReceivables: number;
  creditAvailable: number;
  creditLimit: number;
  hasCreditFacility: boolean;
  stillToReserve: number;
  openInvoiceCount: number;
  overdueCount: number;
  overdueAmount: number;
};

function scoreFromMetrics(m: HealthMetrics): {
  score: number;
  band: HealthBand;
  bandLabel: string;
  factors: HealthFactor[];
} {
  const liquidityScore = clamp(
    50 + (m.freeMoney / 100000) * 25 + (m.bankBalance / 100000) * 15,
  );
  const cashflowScore = clamp(
    55 +
      (m.forecast30 >= 0 ? 20 : -25) +
      (m.forecast60 >= 0 ? 10 : -15),
  );
  const receivablesScore = clamp(
    80 -
      m.overdueCount * 12 -
      (m.overdueAmount > 50000 ? 20 : m.overdueAmount > 10000 ? 10 : 0),
  );

  // Skuldsättning: tyngd på nästa 90 dagars plan — inte hela skulden på en gång.
  const nearRatio =
    m.supplierDebtNear / Math.max(1, m.customerReceivables + 1);
  const totalRatio =
    m.supplierDebtTotal / Math.max(1, m.customerReceivables * 3 + 1);
  const debtScore = clamp(75 - nearRatio * 35 - totalRatio * 12);

  const vatScore = clamp(85 - (m.stillToReserve / 50000) * 30);
  const bufferScore = clamp(
    m.hasCreditFacility
      ? 40 + (m.creditAvailable / Math.max(1, m.creditLimit)) * 50
      : m.freeMoney > 0
        ? 70
        : 35,
  );

  const factors: HealthFactor[] = [
    {
      id: "liquidity",
      label: "Likviditet / fria pengar",
      score: Math.round(liquidityScore),
      weight: 0.22,
      detail: `Fria pengar ca ${Math.round(m.freeMoney).toLocaleString("sv-SE")} kr.`,
    },
    {
      id: "cashflow",
      label: "Kassaflöde (30–60 dagar)",
      score: Math.round(cashflowScore),
      weight: 0.2,
      detail: `Prognos 30 dagar: ${Math.round(m.forecast30).toLocaleString("sv-SE")} kr.`,
    },
    {
      id: "receivables",
      label: "Obetalda / förfallna fakturor",
      score: Math.round(receivablesScore),
      weight: 0.18,
      detail: `${m.overdueCount} förfallna av ${m.openInvoiceCount} öppna.`,
    },
    {
      id: "debt",
      label: "Skuldsättning",
      score: Math.round(debtScore),
      weight: 0.15,
      detail: `Nästa 90 dagar ca ${Math.round(m.supplierDebtNear).toLocaleString("sv-SE")} kr · totalt ${Math.round(m.supplierDebtTotal).toLocaleString("sv-SE")} kr.`,
    },
    {
      id: "vat",
      label: "Moms att lägga undan",
      score: Math.round(vatScore),
      weight: 0.12,
      detail: `${Math.round(m.stillToReserve).toLocaleString("sv-SE")} kr kvar att reservera.`,
    },
    {
      id: "buffer",
      label: "Buffert / kredit",
      score: Math.round(bufferScore),
      weight: 0.13,
      detail: m.hasCreditFacility
        ? `Kredit kvar ${Math.round(m.creditAvailable).toLocaleString("sv-SE")} kr.`
        : "Ingen kreditfacilitet registrerad.",
    },
  ];

  const score = Math.round(
    factors.reduce((s, f) => s + f.score * f.weight, 0),
  );
  const { band, bandLabel } = bandOf(score);
  return { score, band, bandLabel, factors };
}

/** Företagshälsa 0–100 från verklig data. */
export function calcCompanyHealth(data: AppData): CompanyHealthResult {
  const fm = calcFreeMoney(data);
  const vat = calcVatSummary(data);
  const today = todayIso();
  const limit90 = addDaysIso(today, 90);

  const openInvoices = data.customerInvoices.filter(
    (i) =>
      !i.archivedAt &&
      !i.voidedAt &&
      i.status !== "betald" &&
      i.status !== "utkast" &&
      i.remainingAmount > 0,
  );
  const overdue = openInvoices.filter((i) => i.dueDate < today);
  const overdueAmount = overdue.reduce((s, i) => s + i.remainingAmount, 0);
  const openInvoiceCash = openInvoices.reduce(
    (s, i) => s + i.remainingAmount,
    0,
  );

  const suppliers = data.supplierInvoices.filter(
    (i) => !i.archivedAt && !i.voidedAt && i.remainingDebt > 0,
  );
  const supplierDebtNear = totalSupplierOutflowByLimit(
    suppliers,
    today,
    limit90,
  );

  const current = scoreFromMetrics({
    freeMoney: fm.freeMoney,
    bankBalance: fm.bankBalance,
    forecast30: fm.forecast30,
    forecast60: fm.forecast60,
    supplierDebtTotal: fm.supplierDebtTotal,
    supplierDebtNear,
    customerReceivables: fm.customerReceivables,
    creditAvailable: fm.creditAvailable,
    creditLimit: fm.creditLimit,
    hasCreditFacility: fm.hasCreditFacility,
    stillToReserve: vat.stillToReserve,
    openInvoiceCount: openInvoices.length,
    overdueCount: overdue.length,
    overdueAmount,
  });

  // Om planen följs: kunderna betalar öppna fakturor + skulder enligt 90-dagarsplan.
  const bankFollow =
    fm.bankBalance + openInvoiceCash - supplierDebtNear;
  const debtFollow = Math.max(0, fm.supplierDebtTotal - supplierDebtNear);
  const freeFollow = fm.freeMoneyIfCustomersPay;
  // Prognos: räkna in även fakturor som förfaller efter 30/60 dagar (betalda i planen).
  const receivablesAfter30 = openInvoices
    .filter((i) => i.dueDate > addDaysIso(today, 30))
    .reduce((s, i) => s + i.remainingAmount, 0);
  const receivablesAfter60 = openInvoices
    .filter((i) => i.dueDate > addDaysIso(today, 60))
    .reduce((s, i) => s + i.remainingAmount, 0);
  const forecast30Follow = fm.forecast30 + receivablesAfter30;
  const forecast60Follow = fm.forecast60 + receivablesAfter60;

  // Kredit: eventuellt överskott efter skuldplanen amorterar (utan att kräva det).
  const potAfterDebts = Math.max(0, openInvoiceCash - supplierDebtNear);
  const creditPay = Math.min(fm.creditUsed, potAfterDebts);
  const creditAvailableFollow = Math.min(
    fm.creditLimit,
    fm.creditAvailable + creditPay,
  );

  const follow = scoreFromMetrics({
    freeMoney: freeFollow,
    bankBalance: bankFollow,
    forecast30: forecast30Follow,
    forecast60: forecast60Follow,
    supplierDebtTotal: debtFollow,
    supplierDebtNear: 0,
    customerReceivables: 0,
    creditAvailable: creditAvailableFollow,
    creditLimit: fm.creditLimit,
    hasCreditFacility: fm.hasCreditFacility,
    stillToReserve: vat.stillToReserve,
    openInvoiceCount: 0,
    overdueCount: 0,
    overdueAmount: 0,
  });

  const top = [...current.factors].sort((a, b) => a.score - b.score).slice(0, 2);
  const explanation = [
    `Din företagshälsa är ${current.score} (${current.bandLabel}).`,
    `${overdue.length} förfallna av ${openInvoices.length} öppna. ${Math.round(vat.stillToReserve).toLocaleString("sv-SE")} kr kvar att reservera.`,
    top.length
      ? `Störst drag: ${top.map((f) => f.label.toLowerCase()).join(" och ")}.`
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  const todayActions: string[] = [];
  if (overdue.length)
    todayActions.push(`Följ upp ${overdue.length} förfallna kundfakturor.`);
  if (vat.stillToReserve > 0)
    todayActions.push("Lägg undan moms — den är inte fria pengar.");
  if (fm.freeMoney < 0)
    todayActions.push("Prioritera inbetalningar innan nya utgifter.");
  if (openInvoiceCash > 0)
    todayActions.push(
      `Samla in ${Math.round(openInvoiceCash).toLocaleString("sv-SE")} kr i öppna fakturor.`,
    );
  if (supplierDebtNear > 0)
    todayActions.push(
      `Följ skuldplanen — ca ${Math.round(supplierDebtNear).toLocaleString("sv-SE")} kr under 90 dagar.`,
    );
  if (!todayActions.length)
    todayActions.push("Uppdatera banksaldo och granska dagens projekt.");

  const risks: string[] = [];
  if (fm.forecast30 < 0) risks.push("Negativ kassaflödesprognos inom 30 dagar.");
  if (overdue.length) risks.push("Förfallna kundfordringar pressar likviditeten.");
  if (current.band === "critical" || current.band === "risk")
    risks.push("Företagshälsan ligger under trygg nivå.");

  const improvements: string[] = [];
  if (openInvoices.length)
    improvements.push(
      "Fakturera och påminn — snabbare inbetalningar lyfter hälsan.",
    );
  if (fm.supplierDebtTotal > fm.customerReceivables)
    improvements.push("Följ avbetalningsplanen med leverantörer (inte allt på en gång).");
  if (fm.hasCreditFacility && fm.creditAvailable < fm.creditLimit * 0.2)
    improvements.push("Skydda kreditbufferten — undvik att tömma byggkrediten.");
  improvements.push("Använd full täckning / simulering innan större inköp.");

  const delta = follow.score - current.score;
  const followSummary =
    delta > 0
      ? `Om kunderna betalar öppna fakturor och du följer skuldplanen 90 dagar: ca ${follow.score} (${follow.bandLabel}), +${delta} mot idag.`
      : `Även med planen landar hälsan runt ${follow.score} (${follow.bandLabel}) — mer intäkt behövs.`;

  return {
    score: current.score,
    band: current.band,
    bandLabel: current.bandLabel,
    factors: current.factors,
    explanation,
    todayActions,
    risks,
    improvements,
    followPlan: {
      score: follow.score,
      band: follow.band,
      bandLabel: follow.bandLabel,
      delta,
      summary: followSummary,
    },
  };
}
