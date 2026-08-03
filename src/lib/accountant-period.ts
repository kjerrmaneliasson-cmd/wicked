import type { OrganizationSettings } from "@/types";

export type PeriodKind = OrganizationSettings["vatPeriod"];

export type AccountantPeriod = {
  kind: PeriodKind;
  /** YYYY */
  year: number;
  /** 1–12 for month, 1–4 for quarter, 1 for year */
  index: number;
  start: string;
  end: string;
  label: string;
  shortLabel: string;
};

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function lastDayOfMonth(year: number, month1to12: number): number {
  return new Date(year, month1to12, 0).getDate();
}

export function buildPeriod(
  kind: PeriodKind,
  year: number,
  index: number,
): AccountantPeriod {
  if (kind === "manad") {
    const m = Math.min(12, Math.max(1, index));
    const endDay = lastDayOfMonth(year, m);
    const monthName = new Date(year, m - 1, 1).toLocaleDateString("sv-SE", {
      month: "long",
      year: "numeric",
    });
    return {
      kind,
      year,
      index: m,
      start: `${year}-${pad(m)}-01`,
      end: `${year}-${pad(m)}-${pad(endDay)}`,
      label: monthName.charAt(0).toUpperCase() + monthName.slice(1),
      shortLabel: `${year}-${pad(m)}`,
    };
  }

  if (kind === "kvartal") {
    const q = Math.min(4, Math.max(1, index));
    const startMonth = (q - 1) * 3 + 1;
    const endMonth = startMonth + 2;
    const endDay = lastDayOfMonth(year, endMonth);
    return {
      kind,
      year,
      index: q,
      start: `${year}-${pad(startMonth)}-01`,
      end: `${year}-${pad(endMonth)}-${pad(endDay)}`,
      label: `Kvartal ${q} ${year}`,
      shortLabel: `${year}-K${q}`,
    };
  }

  return {
    kind: "ar",
    year,
    index: 1,
    start: `${year}-01-01`,
    end: `${year}-12-31`,
    label: `År ${year}`,
    shortLabel: String(year),
  };
}

/** Nuvarande period utifrån momsinställning och dagens datum. */
export function currentPeriod(kind: PeriodKind, today = new Date()): AccountantPeriod {
  const year = today.getFullYear();
  if (kind === "manad") return buildPeriod(kind, year, today.getMonth() + 1);
  if (kind === "kvartal")
    return buildPeriod(kind, year, Math.floor(today.getMonth() / 3) + 1);
  return buildPeriod(kind, year, 1);
}

export function shiftPeriod(
  period: AccountantPeriod,
  delta: number,
): AccountantPeriod {
  if (period.kind === "manad") {
    const d = new Date(period.year, period.index - 1 + delta, 1);
    return buildPeriod("manad", d.getFullYear(), d.getMonth() + 1);
  }
  if (period.kind === "kvartal") {
    const absolute = period.year * 4 + (period.index - 1) + delta;
    const year = Math.floor(absolute / 4);
    const q = (absolute % 4) + 1;
    return buildPeriod("kvartal", year, q);
  }
  return buildPeriod("ar", period.year + delta, 1);
}

export function inPeriod(isoDate: string, period: AccountantPeriod): boolean {
  if (!isoDate) return false;
  return isoDate >= period.start && isoDate <= period.end;
}
