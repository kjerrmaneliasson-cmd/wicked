import { bankCategoryLabel } from "@/lib/bank/categorize";
import type { AppData, BankCategory, BankTransaction, RecurringCost } from "@/types";

const RECURRING_CATEGORIES: BankCategory[] = [
  "drivmedel",
  "abonnemang",
  "verktyg_digitalt",
  "finansiering",
  "kreditkostnad",
];

export type RecurringSuggestion = {
  key: string;
  name: string;
  category: BankCategory;
  amount: number;
  dayOfMonth: number;
  occurrences: number;
  sampleTxIds: string[];
  alreadyExists: boolean;
};

function normalizeName(reference: string, text: string, category: BankCategory): string {
  const ref = reference.trim();
  if (ref && !/^\d+$/.test(ref) && ref.length > 2) {
    return ref.replace(/\s+/g, " ").slice(0, 48);
  }
  return bankCategoryLabel(category);
}

function median(nums: number[]): number {
  const s = [...nums].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
}

function similarAmount(a: number, b: number): boolean {
  const absA = Math.abs(a);
  const absB = Math.abs(b);
  const tol = Math.max(50, absA * 0.15);
  return Math.abs(absA - absB) <= tol;
}

function existingRecurringMatch(
  costs: RecurringCost[],
  name: string,
  amount: number,
): boolean {
  const n = name.trim().toLowerCase();
  return costs.some((c) => {
    if (!c.active) return false;
    const sameName =
      c.name.trim().toLowerCase() === n ||
      c.name.trim().toLowerCase().includes(n) ||
      n.includes(c.name.trim().toLowerCase());
    return sameName && similarAmount(c.amount, amount);
  });
}

/**
 * Hitta återkommande utgifter i bankdata (minst 2 månader, liknande belopp).
 */
export function suggestRecurringFromBank(data: AppData): RecurringSuggestion[] {
  const txs = (data.bankTransactions ?? []).filter(
    (t) =>
      t.amount < 0 &&
      RECURRING_CATEGORIES.includes(t.category) &&
      !t.linkedEntityType,
  );

  const groups = new Map<string, BankTransaction[]>();
  for (const tx of txs) {
    const name = normalizeName(tx.reference, tx.text, tx.category);
    const key = `${tx.category}|${name.toLowerCase()}`;
    const list = groups.get(key) ?? [];
    list.push(tx);
    groups.set(key, list);
  }

  const suggestions: RecurringSuggestion[] = [];

  for (const [key, list] of groups) {
    if (list.length < 2) continue;

    const months = new Set(list.map((t) => t.bookedDate.slice(0, 7)));
    if (months.size < 2) continue;

    // Klustra kring vanligaste beloppsnivån
    const amounts = list.map((t) => Math.abs(t.amount));
    const pivot = median(amounts);
    const cluster = list.filter((t) => similarAmount(t.amount, pivot));
    if (cluster.length < 2) continue;
    const clusterMonths = new Set(cluster.map((t) => t.bookedDate.slice(0, 7)));
    if (clusterMonths.size < 2) continue;

    const avg =
      Math.round(
        (cluster.reduce((s, t) => s + Math.abs(t.amount), 0) / cluster.length) *
          100,
      ) / 100;
    const dayOfMonth = Math.min(
      28,
      Math.max(1, Math.round(median(cluster.map((t) => Number(t.bookedDate.slice(8, 10)))))),
    );
    const category = cluster[0]!.category;
    const name = normalizeName(
      cluster[0]!.reference,
      cluster[0]!.text,
      category,
    );

    suggestions.push({
      key,
      name,
      category,
      amount: avg,
      dayOfMonth,
      occurrences: cluster.length,
      sampleTxIds: cluster.map((t) => t.id).slice(0, 6),
      alreadyExists: existingRecurringMatch(data.recurringCosts, name, avg),
    });
  }

  return suggestions
    .filter((s) => !s.alreadyExists)
    .sort((a, b) => b.amount * b.occurrences - a.amount * a.occurrences);
}
