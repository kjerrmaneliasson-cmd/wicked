import type { BankSource } from "@/types";
import { categorizeBankTransaction, bankTransactionFingerprint } from "@/lib/bank/categorize";
import { parseAmount, parseCsvRows } from "@/lib/bank/csv";

export type ParsedBankRow = {
  fingerprint: string;
  source: BankSource;
  bookedDate: string;
  transactionDate: string | null;
  valueDate: string | null;
  reference: string;
  text: string;
  amount: number;
  balance: number | null;
  category: ReturnType<typeof categorizeBankTransaction>;
};

const REQUIRED = ["Bokfdag", "Belopp", "Text"] as const;

function normalizeHeader(h: string): string {
  return h.trim().replace(/^\uFEFF/, "");
}

function findHeaderIndex(rows: string[][]): number {
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const cols = rows[i]!.map(normalizeHeader);
    const hasBook = cols.some((c) => c === "Bokfdag" || c === "Bokföringsdag");
    const hasAmount = cols.includes("Belopp");
    if (hasBook && hasAmount) return i;
  }
  return -1;
}

/** Känner igen Swedbank / Sparbanken företags-CSV. */
export function isSwedbankCsv(text: string): boolean {
  const head = text.slice(0, 2500);
  if (/Transaktionsrapport/i.test(head) && /Bokfdag/i.test(head)) return true;
  if (/Bokfdag/.test(head) && /Clnr/.test(head) && /Kontonr/.test(head)) {
    return true;
  }
  if (/Bokfdag/.test(head) && /Belopp/.test(head) && /Saldo/.test(head)) {
    // Vanlig Swedbank-export utan metadata-rad
    return /Referens/.test(head) && /Text/.test(head);
  }
  return false;
}

export function parseSwedbankCsv(text: string): {
  rows: ParsedBankRow[];
  latestBalance: number | null;
  periodHint: string | null;
} {
  const rows = parseCsvRows(text);
  const headerIdx = findHeaderIndex(rows);
  if (headerIdx < 0) {
    throw new Error(
      "Kunde inte hitta kolumnrubriker (Bokfdag, Belopp). Är det en Swedbank/Sparbanken-CSV?",
    );
  }

  const headers = rows[headerIdx]!.map(normalizeHeader);
  const idx = (name: string, alts: string[] = []) => {
    const all = [name, ...alts];
    for (const n of all) {
      const i = headers.findIndex((h) => h === n);
      if (i >= 0) return i;
    }
    return -1;
  };

  for (const req of REQUIRED) {
    if (idx(req, req === "Bokfdag" ? ["Bokföringsdag"] : []) < 0) {
      throw new Error(`Saknar kolumn: ${req}`);
    }
  }

  const iBook = idx("Bokfdag", ["Bokföringsdag"]);
  const iTrans = idx("Transdag", ["Transaktionsdag"]);
  const iValue = idx("Valutadag");
  const iRef = idx("Referens");
  const iText = idx("Text");
  const iAmount = idx("Belopp");
  const iSaldo = idx("Saldo", ["Bokfört saldo"]);

  const parsed: ParsedBankRow[] = [];
  for (let r = headerIdx + 1; r < rows.length; r++) {
    const cols = rows[r]!;
    if (!cols.length || cols.every((c) => !c.trim())) continue;
    // Metadata-rader som börjar med *
    if (cols[0]?.trim().startsWith("*")) continue;

    const bookedDate = (cols[iBook] ?? "").trim();
    const amountRaw = (cols[iAmount] ?? "").trim();
    if (!bookedDate || !amountRaw) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(bookedDate)) continue;

    const amount = parseAmount(amountRaw);
    const reference = iRef >= 0 ? (cols[iRef] ?? "").trim() : "";
    const textCol = iText >= 0 ? (cols[iText] ?? "").trim() : "";
    let balance: number | null = null;
    if (iSaldo >= 0 && (cols[iSaldo] ?? "").trim()) {
      try {
        balance = parseAmount(cols[iSaldo]!);
      } catch {
        balance = null;
      }
    }

    const transactionDate =
      iTrans >= 0 && (cols[iTrans] ?? "").trim()
        ? (cols[iTrans] ?? "").trim()
        : null;
    const valueDate =
      iValue >= 0 && (cols[iValue] ?? "").trim()
        ? (cols[iValue] ?? "").trim()
        : null;

    const fingerprint = bankTransactionFingerprint({
      bookedDate,
      amount,
      reference,
      text: textCol,
      transactionDate,
      valueDate,
    });

    // Hoppa över exakta dubbletter i samma fil.
    if (parsed.some((p) => p.fingerprint === fingerprint)) continue;

    parsed.push({
      fingerprint,
      source: "swedbank",
      bookedDate,
      transactionDate,
      valueDate,
      reference,
      text: textCol,
      amount,
      balance,
      category: categorizeBankTransaction(reference, textCol, amount),
    });
  }

  if (parsed.length === 0) {
    throw new Error("Inga transaktioner hittades i filen.");
  }

  // Filen är oftast nyast först — ta första rad med saldo, annars sista
  const withBal = parsed.filter((p) => p.balance != null);
  const latestBalance =
    withBal.length > 0
      ? withBal.sort((a, b) => b.bookedDate.localeCompare(a.bookedDate))[0]!
          .balance
      : null;

  // Om flera samma dag: den med lägst radnr (= först i filen) brukar vara senaste saldo
  let latestFromFileOrder: number | null = null;
  for (const p of parsed) {
    if (p.balance != null) {
      latestFromFileOrder = p.balance;
      break;
    }
  }

  // Swedbank använder ofta Windows-1252 en-dash (byte 0x96) mellan datumen.
  const periodMatch = text.match(
    /Period\s+(\d{4}-\d{2}-\d{2})\s+\S\s+(\d{4}-\d{2}-\d{2})/i,
  );
  const periodHint = periodMatch
    ? `${periodMatch[1]} – ${periodMatch[2]}`
    : null;

  return {
    rows: parsed,
    latestBalance: latestFromFileOrder ?? latestBalance,
    periodHint,
  };
}
