import { getBankCsvReminderForImport } from "@/lib/bank/reminder";
import type { FreeMoneyBreakdown } from "@/lib/free-money";
import { formatSek } from "@/lib/format";

export type TipPriority = "high" | "medium" | "low";

export type CashTip = {
  id: string;
  priority: TipPriority;
  title: string;
  body: string;
  href?: string;
  hrefLabel?: string;
};

export type CashAdvicePayload = {
  summary: FreeMoneyBreakdown;
  openInvoiceCount: number;
  draftInvoiceCount: number;
  unpaidDiaryHint: boolean;
  /** ISO-tid för senaste bank-CSV-import, om någon. */
  lastBankImportAt?: string | null;
  bankTransactionCount?: number;
};

const priorityRank: Record<TipPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function buildLocalCashTips(input: CashAdvicePayload): CashTip[] {
  const { summary: s, openInvoiceCount, draftInvoiceCount, unpaidDiaryHint } =
    input;
  const tips: CashTip[] = [];

  const lastBankRaw = input.lastBankImportAt;
  const lastBank =
    lastBankRaw != null && lastBankRaw !== ""
      ? new Date(lastBankRaw)
      : null;
  const bankRemind = getBankCsvReminderForImport(
    lastBank && !Number.isNaN(lastBank.getTime()) ? lastBank : null,
  );
  if (bankRemind.show) {
    tips.push({
      id: "bank-csv-friday",
      priority: bankRemind.priority,
      title: bankRemind.title,
      body: bankRemind.body,
      href: "/bank",
      hrefLabel: "Ladda upp CSV",
    });
  }

  if (s.freeMoney < 0) {
    const ifPaid = s.freeMoneyIfCustomersPay ?? s.freeMoney;
    tips.push({
      id: "free-money-negative",
      priority: "high",
      title: "Fria pengar är minus — börja med det som ger cash snabbast",
      body:
        ifPaid > s.freeMoney
          ? `Du saknar ungefär ${formatSek(Math.abs(s.freeMoney))} när hela leverantörsskulden, moms och personal räknas med. Om kunderna betalar öppna fakturor landar ni på ca ${formatSek(ifPaid)} — jaga inbetalningar först.`
          : `Du saknar ungefär ${formatSek(Math.abs(s.freeMoney))} när hela leverantörsskulden, moms och personal räknas med. Prioritera inbetalningar och skjut på det som inte är akut.`,
      href: "/overlevnad",
      hrefLabel: "Öppna överlevnadsplanen",
    });
  }

  if (s.bankBalance <= 0 && s.creditAvailable > 0) {
    tips.push({
      id: "zero-bank-using-credit",
      priority: "high",
      title: "Kontot är tomt — kredit är inte fria pengar",
      body: `Du har ${formatSek(s.creditAvailable)} kvar på byggkrediten. Använd den bara till det som måste betalas nu. Varje krona du drar blir mer skuld.`,
      href: "/bank",
      hrefLabel: "Importera bankfil",
    });
  } else if (s.bankBalance <= 0) {
    tips.push({
      id: "zero-bank",
      priority: "high",
      title: "Uppdatera kontosaldot eller få in pengar idag",
      body: "På kontot står 0 kr. Om det stämmer behöver du antingen en snabb kundbetalning eller en tillfällig kreditlösning. Om det inte stämmer — ladda upp en bank-CSV under Bank.",
      href: "/bank",
      hrefLabel: "Uppdatera via bankfil",
    });
  }

  if (s.overdueCustomerInvoices > 0) {
    tips.push({
      id: "overdue-customers",
      priority: "high",
      title: "Ring förfallna kundfakturor först",
      body: `${formatSek(s.overdueCustomerInvoices)} exkl. moms är förfallet. Ett kort samtal eller påminnelse idag ger oftast mer än att jaga nya jobb.`,
      href: "/fakturor",
      hrefLabel: "Öppna fakturor",
    });
  } else if (s.customerReceivables > 0) {
    tips.push({
      id: "collect-receivables",
      priority: "high",
      title: "Få in det kunderna redan är skyldiga dig",
      body: `${formatSek(s.customerReceivables)} exkl. moms ligger ute hos kunder (${openInvoiceCount} öppna fakturor). Be om delbetalning om helbeloppet dröjer — det förbättrar fria pengar direkt.`,
      href: "/fakturor",
      hrefLabel: "Se kundfakturor",
    });
  }

  if (draftInvoiceCount > 0 || unpaidDiaryHint) {
    tips.push({
      id: "invoice-work",
      priority: "high",
      title: "Fakturera utfört arbete snabbare",
      body:
        draftInvoiceCount > 0
          ? `Du har ${draftInvoiceCount} utkast. Skicka dem så snart du kan — ogjorda fakturor syns inte i kundernas plånbok.`
          : "Kolla byggdagboken: timmar och material som inte fakturerats är pengar du redan jobbat ihop men inte krävt in.",
      href: draftInvoiceCount > 0 ? "/fakturor" : "/byggdagbok",
      hrefLabel: draftInvoiceCount > 0 ? "Skicka utkast" : "Öppna dagboken",
    });
  }

  if (s.supplierDebtTotal > 0 && s.customerReceivables > 0) {
    const gap = s.supplierDebtTotal - s.customerReceivables * 1.25;
    if (gap > 0) {
      tips.push({
        id: "debt-vs-receivables",
        priority: "medium",
        title: "Skulderna är större än det du har ute hos kunder",
        body: `Leverantörsskulder ${formatSek(s.supplierDebtTotal)} mot kundfordringar ca ${formatSek(s.customerReceivables)} exkl. moms. Förhandla avbetalning med leverantörer samtidigt som du jagar kundbetalningar — betala inte allt på en gång om det knäcker kontot.`,
        href: "/skulder",
        hrefLabel: "Planera skulder",
      });
    } else {
      tips.push({
        id: "match-payments",
        priority: "medium",
        title: "Matcha leverantörsbetalningar mot inkommande kundpengar",
        body: "Du har kundfordringar som kan täcka delar av skulderna. Lägg betalningar efter förväntade inbetalningar i kassaflödet så du inte betalar för tidigt.",
        href: "/kassaflode",
        hrefLabel: "Se kassaflöde",
      });
    }
  } else if (s.supplierDebtTotal > s.paymentsNext30Days * 0.5 && s.supplierDebtTotal > 0) {
    tips.push({
      id: "plan-supplier-payments",
      priority: "medium",
      title: "Lägg om leverantörsbetalningarna",
      body: `${formatSek(s.supplierDebtTotal)} i skulder. Prioritera kritiska leverantörer, be om längre tid på resten, och undvik att tömma kontot i onödan.`,
      href: "/skulder",
      hrefLabel: "Öppna skulder",
    });
  }

  if (s.hasCreditFacility && s.creditLimit > 0) {
    const usedShare = s.creditUsed / s.creditLimit;
    if (usedShare >= 0.75) {
      tips.push({
        id: "credit-high",
        priority: "high",
        title: "Byggkrediten är tungt belastad",
        body: `${Math.round(usedShare * 100)} % är utnyttjat (${formatSek(s.creditUsed)} av ${formatSek(s.creditLimit)}). Sikta på att få in kundpengar innan du drar mer — ränta och amortering äter annars handlingsutrymmet.`,
        href: "/installningar",
        hrefLabel: "Se kredit",
      });
    }
  }

  if (s.vatToReserve > 0) {
    tips.push({
      id: "vat-reserve",
      priority: "medium",
      title: "Lägg undan momsen — den är inte dina pengar",
      body: `${formatSek(s.vatToReserve)} bör reserveras. Om du använder dem till leverantörer blir nästa momsperiod ännu tuffare.`,
      href: "/moms",
      hrefLabel: "Öppna moms",
    });
  }

  if (s.staffPayrollToCover > 0) {
    tips.push({
      id: "staff-payroll",
      priority: s.freeMoney < 0 ? "high" : "medium",
      title: "Glöm inte personallönen",
      body: `${formatSek(s.staffPayrollToCover)} ska täckas för perioden (nettolön ${formatSek(s.wagesNetToPay)}, AG/skatt ${formatSek(s.employerAndTaxToReserve)}, semester ${formatSek(s.vacationProvision)}). Det är inte fria pengar.`,
      href: "/anstallda",
      hrefLabel: "Se personal",
    });
  } else if (s.employerAndTaxToReserve + s.vacationProvision > 0) {
    tips.push({
      id: "staff-reserves",
      priority: "medium",
      title: "Personalavgifter och semester syns inte på kontot — men de finns",
      body: `${formatSek(s.employerAndTaxToReserve + s.vacationProvision)} är reserverat i kalkylen. Håll det utanför “pengar jag kan spendera”.`,
      href: "/anstallda",
      hrefLabel: "Se personal",
    });
  }

  if (s.paymentsNext30Days > 0 && s.roomToAct < s.paymentsNext30Days) {
    tips.push({
      id: "30-day-gap",
      priority: "high",
      title: "Kommande 30 dagar täcks inte av handlingsutrymmet",
      body: `Utbetalningar ca ${formatSek(s.paymentsNext30Days)} mot handlingsutrymme ${formatSek(s.roomToAct)}. Flytta eller dela upp betalningar, och få in minst en kundfaktura den här veckan.`,
      href: "/kassaflode",
      hrefLabel: "Justera kassaflöde",
    });
  }

  if (s.freeMoney >= 0 && s.customerReceivables === 0 && s.supplierDebtTotal === 0) {
    tips.push({
      id: "healthy",
      priority: "low",
      title: "Läget ser stabilt ut — håll rutinen",
      body: "Fakturera löpande, lägg undan moms och skatt, och uppdatera kontosaldot när pengar kommer in. Små vanor skyddar fria pengar.",
      href: "/byggdagbok",
      hrefLabel: "Logga tid",
    });
  }

  if (tips.length === 0) {
    tips.push({
      id: "default",
      priority: "low",
      title: "Håll koll på fria pengar varje vecka",
      body: "Uppdatera saldo, skicka fakturor snabbt och planera leverantörsbetalningar i kassaflödet. Det är de tre grejerna som vänder siffrorna.",
      href: "/kassaflode",
      hrefLabel: "Öppna kassaflöde",
    });
  }

  return tips
    .sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority])
    .slice(0, 6);
}
