import type { OrganizationSettings } from "@/types";

/** Säkerställer nya kreditfält även för äldre lokal data. */
const VAT_PERIODS = new Set(["manad", "kvartal", "ar"]);

export function normalizeSettings(
  settings: OrganizationSettings,
): OrganizationSettings {
  const vatPeriod = VAT_PERIODS.has(settings.vatPeriod)
    ? settings.vatPeriod
    : "kvartal";
  return {
    ...settings,
    bankBalance: settings.bankBalance ?? 0,
    hasCreditFacility: Boolean(settings.hasCreditFacility),
    creditLimit: settings.creditLimit ?? 0,
    creditAvailable: settings.creditAvailable ?? 0,
    vatPeriod,
    taxAccountBalance: settings.taxAccountBalance ?? 0,
  };
}

export function creditUsed(settings: OrganizationSettings): number {
  if (!settings.hasCreditFacility) return 0;
  const fromSettings = Math.max(
    0,
    settings.creditLimit - settings.creditAvailable,
  );
  // Minus på kontot = kreditutnyttjande (checkkredit/byggkredit).
  const fromBalance =
    settings.bankBalance < 0
      ? Math.min(settings.creditLimit, -settings.bankBalance)
      : 0;
  return Math.max(fromSettings, fromBalance);
}

/** Synka kvarvarande kredit mot kontosaldo (vanligt vid checkkredit). */
export function creditAvailableFromBalance(
  creditLimit: number,
  bankBalance: number,
): number {
  if (creditLimit <= 0) return 0;
  const used = bankBalance < 0 ? Math.min(creditLimit, -bankBalance) : 0;
  return Math.max(0, creditLimit - used);
}

/** Absolut golv: aldrig rekommendera lägre kvarvarande kreditutrymme. */
export const CREDIT_HEADROOM_FLOOR_SEK = 25_000;
/** Andel av limit som alltid ska finnas kvar i rekommendationer. */
export const CREDIT_HEADROOM_FLOOR_RATIO = 0.15;

/** Minsta rekommenderade "kvar att utnyttja" — aldrig 0 om limit > 0. */
export function creditHeadroomFloor(creditLimit: number): number {
  if (creditLimit <= 0) return 0;
  return Math.min(
    creditLimit,
    Math.max(
      CREDIT_HEADROOM_FLOOR_SEK,
      Math.round(creditLimit * CREDIT_HEADROOM_FLOOR_RATIO),
    ),
  );
}

/**
 * Max belopp vi rekommenderar att dra från krediten.
 * Behåller alltid en buffert — föreslår aldrig 0 kr kvar.
 */
export function maxRecommendedCreditDraw(
  creditAvailable: number,
  creditLimit: number,
): number {
  const floor = creditHeadroomFloor(creditLimit);
  return Math.max(0, Math.min(creditAvailable, creditAvailable - floor));
}

export function parseSekInput(value: string): number {
  return Number(value.replace(/\s/g, "").replace(",", "."));
}
