import { isSwedbankCsv, parseSwedbankCsv, type ParsedBankRow } from "@/lib/bank/parse-swedbank";
import type { BankSource } from "@/types";

export type BankParseResult = {
  source: BankSource;
  sourceLabel: string;
  rows: ParsedBankRow[];
  latestBalance: number | null;
  periodHint: string | null;
};

const SOURCE_LABEL: Record<BankSource, string> = {
  swedbank: "Swedbank / Sparbanken",
  unknown: "Okänd bank",
};

export function detectAndParseBankCsv(text: string): BankParseResult {
  if (isSwedbankCsv(text)) {
    const parsed = parseSwedbankCsv(text);
    return {
      source: "swedbank",
      sourceLabel: SOURCE_LABEL.swedbank,
      rows: parsed.rows,
      latestBalance: parsed.latestBalance,
      periodHint: parsed.periodHint,
    };
  }

  throw new Error(
    "Okänt bankformat. Just nu stöds CSV från Swedbank/Sparbanken (Ladda ner → Exportera csv). Fler banker kommer.",
  );
}

export function bankSourceLabel(source: BankSource): string {
  return SOURCE_LABEL[source];
}
