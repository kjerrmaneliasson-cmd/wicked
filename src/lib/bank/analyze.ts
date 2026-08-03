import { bankCategoryLabel } from "@/lib/bank/categorize";
import type { BankCategory, BankTransaction } from "@/types";
import type { CashTip } from "@/lib/cash-tips";
import { formatSek } from "@/lib/format";

export type CategorySpend = {
  category: BankCategory;
  label: string;
  out: number;
  in: number;
  net: number;
  count: number;
};

export type CounterpartySpend = {
  key: string;
  out: number;
  count: number;
};

export type MonthFlow = {
  month: string;
  in: number;
  out: number;
  net: number;
};

export type BankAnalysis = {
  totalIn: number;
  totalOut: number;
  net: number;
  latestBalance: number | null;
  fromDate: string | null;
  toDate: string | null;
  byCategory: CategorySpend[];
  topOutflows: CounterpartySpend[];
  byMonth: MonthFlow[];
  tips: CashTip[];
};

function counterpartyKey(tx: BankTransaction): string {
  const ref = tx.reference.trim();
  if (ref) return ref;
  return tx.text.trim() || "Okänd";
}

export function analyzeBankTransactions(
  transactions: BankTransaction[],
): BankAnalysis {
  if (transactions.length === 0) {
    return {
      totalIn: 0,
      totalOut: 0,
      net: 0,
      latestBalance: null,
      fromDate: null,
      toDate: null,
      byCategory: [],
      topOutflows: [],
      byMonth: [],
      tips: [
        {
          id: "bank-empty",
          priority: "low",
          title: "Ladda upp en bankfil",
          body: "Exportera CSV från Swedbank/Sparbanken och ladda upp här. Då syns kostnader, saldo och konkreta råd.",
          href: "/bank",
          hrefLabel: "Ladda upp",
        },
      ],
    };
  }

  const sorted = [...transactions].sort((a, b) =>
    b.bookedDate.localeCompare(a.bookedDate),
  );

  let totalIn = 0;
  let totalOut = 0;
  const catMap = new Map<BankCategory, CategorySpend>();
  const outMap = new Map<string, CounterpartySpend>();
  const monthMap = new Map<string, MonthFlow>();

  for (const tx of transactions) {
    if (tx.amount > 0) totalIn += tx.amount;
    else totalOut += tx.amount;

    const cat =
      catMap.get(tx.category) ??
      ({
        category: tx.category,
        label: bankCategoryLabel(tx.category),
        out: 0,
        in: 0,
        net: 0,
        count: 0,
      } satisfies CategorySpend);
    if (tx.amount > 0) cat.in += tx.amount;
    else cat.out += tx.amount;
    cat.net += tx.amount;
    cat.count += 1;
    catMap.set(tx.category, cat);

    if (tx.amount < 0) {
      const key = counterpartyKey(tx);
      const row = outMap.get(key) ?? { key, out: 0, count: 0 };
      row.out += tx.amount;
      row.count += 1;
      outMap.set(key, row);
    }

    const month = tx.bookedDate.slice(0, 7);
    const m = monthMap.get(month) ?? { month, in: 0, out: 0, net: 0 };
    if (tx.amount > 0) m.in += tx.amount;
    else m.out += tx.amount;
    m.net += tx.amount;
    monthMap.set(month, m);
  }

  const withBal = sorted.find((t) => t.balance != null);
  const dates = transactions.map((t) => t.bookedDate).sort();

  const byCategory = [...catMap.values()].sort((a, b) => a.out - b.out);
  const topOutflows = [...outMap.values()]
    .sort((a, b) => a.out - b.out)
    .slice(0, 12);
  const byMonth = [...monthMap.values()].sort((a, b) =>
    a.month.localeCompare(b.month),
  );

  const tips = buildBankTips({
    totalIn,
    totalOut,
    latestBalance: withBal?.balance ?? null,
    byCategory,
    topOutflows,
  });

  return {
    totalIn,
    totalOut,
    net: totalIn + totalOut,
    latestBalance: withBal?.balance ?? null,
    fromDate: dates[0] ?? null,
    toDate: dates[dates.length - 1] ?? null,
    byCategory,
    topOutflows,
    byMonth,
    tips,
  };
}

function buildBankTips(input: {
  totalIn: number;
  totalOut: number;
  latestBalance: number | null;
  byCategory: CategorySpend[];
  topOutflows: CounterpartySpend[];
}): CashTip[] {
  const tips: CashTip[] = [];
  const outAbs = Math.abs(input.totalOut);
  const cat = (c: BankCategory) =>
    input.byCategory.find((x) => x.category === c);

  if (input.latestBalance != null && input.latestBalance < 0) {
    tips.push({
      id: "bank-credit-balance",
      priority: "high",
      title: "Kontot ligger på minus — ni kör på kredit",
      body: `Bokfört saldo ${formatSek(input.latestBalance)}. Prioritera inbetalningar och skjut icke-akuta utgifter. Uppdatera krediten under Inställningar så handlingsutrymmet stämmer.`,
      href: "/installningar",
      hrefLabel: "Uppdatera kredit",
    });
  }

  if (input.totalIn + input.totalOut < 0) {
    tips.push({
      id: "bank-period-deficit",
      priority: "high",
      title: "Perioden går back",
      body: `In ${formatSek(input.totalIn)} mot ut ${formatSek(input.totalOut)} (netto ${formatSek(input.totalIn + input.totalOut)}). Sikta på att varje månad minst går jämnt innan ni ökar fasta kostnader.`,
    });
  }

  const finance = cat("finansiering");
  if (finance && Math.abs(finance.out) > 5000) {
    tips.push({
      id: "bank-finance-cost",
      priority: "high",
      title: "Dyra finans-/inkassoposter syns i filen",
      body: `${formatSek(finance.out)} till Visma Amili, Svea, Intrum m.m. Kolla om ni kan fasa ut dyr likviditet och betala leverantörer mer direkt.`,
      href: "/skulder",
      hrefLabel: "Se skulder",
    });
  }

  const creditCost = cat("kreditkostnad");
  if (creditCost && Math.abs(creditCost.out) > 0) {
    tips.push({
      id: "bank-interest",
      priority: "medium",
      title: "Ränta och kreditavgifter äter likviditet",
      body: `${formatSek(creditCost.out)} i ränte-/kreditkostnad i importerad period. Lägre utnyttjande = lägre kostnad varje månad.`,
      href: "/installningar",
      hrefLabel: "Se kredit",
    });
  }

  const tax = cat("skatt_moms");
  if (tax && Math.abs(tax.out) > 0) {
    tips.push({
      id: "bank-vat-spikes",
      priority: "medium",
      title: "Lägg undan moms/skatt löpande",
      body: `${formatSek(tax.out)} har gått till Skatteverket/moms i perioden. Reservera det innan pengarna känns “fria”.`,
      href: "/moms",
      hrefLabel: "Öppna moms",
    });
  }

  const digital = cat("verktyg_digitalt");
  if (digital && Math.abs(digital.out) > 3000) {
    tips.push({
      id: "bank-subscriptions",
      priority: "medium",
      title: "Digitala verktyg och abonnemang sticker ut",
      body: `${formatSek(digital.out)} (Cursor, Apple, Suno m.m.). Behåll det som sparar tid — skär det som inte bidrar till fakturor just nu.`,
    });
  }

  const privat = cat("privat_fritid");
  if (privat && Math.abs(privat.out) > 2000) {
    tips.push({
      id: "bank-private-review",
      priority: "medium",
      title: "Poster som ser privata/fritid ut — granska",
      body: `${formatSek(privat.out)} är märkta för granskning (restaurang, nöje, etc.). Flytta privata köp från företagskontot när likviditeten är ansträngd.`,
    });
  }

  const fuel = cat("drivmedel");
  if (fuel && outAbs > 0 && Math.abs(fuel.out) / outAbs > 0.03) {
    tips.push({
      id: "bank-fuel",
      priority: "low",
      title: "Drivmedel är en synlig löpande kostnad",
      body: `${formatSek(fuel.out)} i perioden. Lägg in som återkommande i kassaflödet så prognosen inte underskattar utgifterna.`,
      href: "/kassaflode",
      hrefLabel: "Kassaflöde",
    });
  }

  if (tips.length === 0) {
    tips.push({
      id: "bank-ok",
      priority: "low",
      title: "Bankfilen är inläst — håll rutinen",
      body: "Uppdatera med ny CSV när månaden är slut, matcha stora inbetalningar mot fakturor och håll koll på kreditutnyttjandet.",
      href: "/fakturor",
      hrefLabel: "Se fakturor",
    });
  }

  return tips.slice(0, 6);
}
