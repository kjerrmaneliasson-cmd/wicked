import type { BankTransaction } from "@/types";

const DISMISS_KEY = "elja-bank-csv-remind-dismiss-until";

/** Lokal midnatt för ett datum. */
function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Senaste fredagen (inklusive idag om det är fredag), lokal tid. */
export function latestFriday(now = new Date()): Date {
  const day = startOfLocalDay(now);
  const dow = day.getDay(); // 0=sön … 5=fre
  const daysSinceFriday = (dow + 2) % 7; // fre→0, lör→1, sön→2, mån→3 …
  day.setDate(day.getDate() - daysSinceFriday);
  return day;
}

/** Nästa fredag efter `now` (om idag är fredag → nästa veckas fredag). */
export function nextFridayAfter(now = new Date()): Date {
  const day = startOfLocalDay(now);
  const dow = day.getDay();
  const add = dow === 5 ? 7 : (5 - dow + 7) % 7;
  day.setDate(day.getDate() + add);
  return day;
}

export function latestBankImportAt(
  transactions: BankTransaction[],
): Date | null {
  let latest: Date | null = null;
  for (const tx of transactions) {
    if (!tx.importedAt) continue;
    const d = new Date(tx.importedAt);
    if (Number.isNaN(d.getTime())) continue;
    if (!latest || d > latest) latest = d;
  }
  return latest;
}

export type BankCsvReminder = {
  show: boolean;
  /** high = fredag/helg utan import; medium = missad rutin */
  priority: "high" | "medium";
  title: string;
  body: string;
  lastImportAt: Date | null;
};

/**
 * Påminnelse: ladda upp ny bank-CSV varje fredag.
 * Visas fre–sön om ingen import sedan den fredagen, samt om importen är äldre än ~8 dagar.
 */
export function getBankCsvReminderForImport(
  lastImportAt: Date | null,
  now = new Date(),
): BankCsvReminder {
  const friday = latestFriday(now);
  const dow = now.getDay();
  const isFridayWeekend = dow === 5 || dow === 6 || dow === 0;

  if (!lastImportAt) {
    return {
      show: true,
      priority: "high",
      title: "Ladda upp bank-CSV",
      body: "Ingen bankfil är importerad ännu. Exportera CSV från Swedbank/Sparbanken och ladda upp under Bank — gärna varje fredag.",
      lastImportAt: null,
    };
  }

  const importedSinceFriday = lastImportAt >= friday;

  if (isFridayWeekend && !importedSinceFriday) {
    const dayLabel =
      dow === 5 ? "Idag är det fredag" : "Helgen är igång";
    return {
      show: true,
      priority: "high",
      title: `${dayLabel} — dags för bankfilen`,
      body: "Ladda upp en ny CSV från banken så saldo, kostnader och prognos hålls uppdaterade. Tar en minut.",
      lastImportAt,
    };
  }

  // Missad fredagsrutin: senaste import äldre än 8 dagar
  const eightDaysMs = 8 * 24 * 60 * 60 * 1000;
  if (now.getTime() - lastImportAt.getTime() >= eightDaysMs) {
    return {
      show: true,
      priority: "medium",
      title: "Bankfilen är gammal — ladda upp en ny",
      body: "Rutinen är en CSV varje fredag. Senaste importen är över en vecka gammal — komplettera så Wicked räknar på rätt siffror.",
      lastImportAt,
    };
  }

  return {
    show: false,
    priority: "medium",
    title: "",
    body: "",
    lastImportAt,
  };
}

export function getBankCsvReminder(
  transactions: BankTransaction[],
  now = new Date(),
): BankCsvReminder {
  return getBankCsvReminderForImport(latestBankImportAt(transactions), now);
}

export function isBankCsvReminderDismissed(now = new Date()): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    const until = new Date(raw);
    if (Number.isNaN(until.getTime())) return false;
    return now < until;
  } catch {
    return false;
  }
}

/** Dölj påminnelsen till nästa fredag. */
export function dismissBankCsvReminderUntilNextFriday(now = new Date()): void {
  if (typeof window === "undefined") return;
  const next = nextFridayAfter(now);
  localStorage.setItem(DISMISS_KEY, next.toISOString());
}

export function clearBankCsvReminderDismiss(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(DISMISS_KEY);
}
