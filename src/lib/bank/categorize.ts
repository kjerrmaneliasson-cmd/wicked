import type { BankCategory } from "@/types";

const categoryLabel: Record<BankCategory, string> = {
  lon: "Löner",
  skatt_moms: "Skatt / moms",
  leverantor: "Leverantörer",
  kundinbetalning: "Kundinbetalningar",
  drivmedel: "Drivmedel",
  finansiering: "Finansiering / inkasso",
  kreditkostnad: "Kreditkostnad",
  abonnemang: "Abonnemang",
  verktyg_digitalt: "Digitala verktyg",
  privat_fritid: "Privat / fritid (granska)",
  utlagg: "Utlägg",
  okant: "Övrigt",
};

export function bankCategoryLabel(category: BankCategory): string {
  return categoryLabel[category];
}

export function categorizeBankTransaction(
  reference: string,
  text: string,
  amount: number,
): BankCategory {
  const ref = reference.trim().toUpperCase();
  const txt = text.trim().toUpperCase();
  const hay = `${ref} ${txt}`;

  if (amount > 0) {
    if (
      txt.includes("BANKGIRO INBETALNING") ||
      txt.includes("BG KONTOINSÄTTNING") ||
      txt.includes("BG KONTOINSAETTNING")
    ) {
      return "kundinbetalning";
    }
    return "okant";
  }

  if (
    hay.includes("UTLÅNINGSRÄNTA") ||
    hay.includes("UTLANINGSRANTA") ||
    hay.includes("KREDITAVGIFT") ||
    hay.includes("PRIS BANKTJÄNSTER") ||
    hay.includes("PRIS BANKTJANSTER")
  ) {
    return "kreditkostnad";
  }

  if (
    hay.includes("LÖN") ||
    hay.includes("LON ") ||
    ref.startsWith("LÖN") ||
    ref.startsWith("LON")
  ) {
    return "lon";
  }

  if (
    hay.includes("SKATTEVERKET") ||
    hay.includes("MOMS") ||
    hay.includes("ARBETSGI") ||
    ref.includes("MOM")
  ) {
    return "skatt_moms";
  }

  if (
    hay.includes("VISMA AMILI") ||
    hay.includes("SVEA") ||
    hay.includes("FORTNOX FINANS") ||
    hay.includes("INTRUM") ||
    hay.includes("LOWELL") ||
    hay.includes("RESURS")
  ) {
    return "finansiering";
  }

  if (
    hay.includes("CIRCLE K") ||
    hay.includes("CIRKEL K") ||
    hay.includes("PREEM") ||
    hay.includes("DRIVMEDEL") ||
    ref === "DRIVMEDEL"
  ) {
    return "drivmedel";
  }

  if (
    hay.includes("CURSOR") ||
    hay.includes("SUNO") ||
    hay.includes("DISTROKID") ||
    hay.includes("APPLE.COM")
  ) {
    return "verktyg_digitalt";
  }

  if (hay.includes("TRE (") || hay.startsWith("TRE ") || ref.startsWith("TRE")) {
    return "abonnemang";
  }

  if (hay.includes("UTLÄGG") || hay.includes("UTLAGG") || ref.includes("UTLÄGG")) {
    return "utlagg";
  }

  if (
    hay.includes("FOODORA") ||
    hay.includes("LISEBERG") ||
    hay.includes("GOTHIA") ||
    hay.includes("RAY-BAN") ||
    hay.includes("ASTRID LINDGREN") ||
    hay.includes("BEST WESTERN") ||
    hay.includes("HEMKOP") ||
    hay.includes("BEGINNERS") ||
    hay.includes("KORVMOJ") ||
    hay.includes("ASIAN FUSION")
  ) {
    return "privat_fritid";
  }

  if (
    txt.includes("LEVERANTÖRSBETALNING") ||
    txt.includes("LEVERANTORSBETALNING") ||
    txt.includes("LB PLUSGIRO") ||
    txt.includes("BG-BET") ||
    txt.includes("PG-BET")
  ) {
    return "leverantor";
  }

  return "okant";
}

function normalizeFpPart(s: string): string {
  return s.trim().replace(/\s+/g, " ").toUpperCase();
}

/**
 * Stabil nyckel för dedupe vid omimport.
 * Bara bokföringsdag + belopp + ref/text (normaliserat).
 * Saldo och trans-/valutadag ignoreras — de varierar mellan CSV-exporter.
 */
export function bankTransactionFingerprint(input: {
  bookedDate: string;
  amount: number;
  reference: string;
  text: string;
  /** Ignoreras (bakåtkompatibilitet). */
  balance?: number | null;
  transactionDate?: string | null;
  valueDate?: string | null;
}): string {
  return [
    input.bookedDate,
    input.amount.toFixed(2),
    normalizeFpPart(input.reference),
    normalizeFpPart(input.text),
  ].join("|");
}

/** Ta bort dubbletter (behåll post med länk, annars tidigast importerad). */
export function dedupeBankTransactions<
  T extends {
    fingerprint: string;
    bookedDate: string;
    amount: number;
    reference: string;
    text: string;
    transactionDate?: string | null;
    valueDate?: string | null;
    linkedEntityId?: string | null;
    importedAt?: string;
  },
>(transactions: T[]): { items: T[]; removed: number } {
  const ranked = [...transactions].sort((a, b) => {
    const aLinked = a.linkedEntityId ? 0 : 1;
    const bLinked = b.linkedEntityId ? 0 : 1;
    if (aLinked !== bLinked) return aLinked - bLinked;
    return (a.importedAt ?? "").localeCompare(b.importedAt ?? "");
  });

  const seen = new Set<string>();
  const items: T[] = [];
  for (const t of ranked) {
    const key = bankTransactionFingerprint({
      bookedDate: t.bookedDate,
      amount: t.amount,
      reference: t.reference,
      text: t.text,
    });
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({ ...t, fingerprint: key });
  }
  return { items, removed: transactions.length - items.length };
}
