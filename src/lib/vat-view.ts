export type VatView = "ex" | "inc";

export const VAT_VIEW_STORAGE_KEY = "elja-ekonomipilot-vat-view";

export function vatLabel(view: VatView): string {
  return view === "inc" ? "inkl. moms" : "exkl. moms";
}

export function withVat(exVat: number, vatRatePercent: number): number {
  const factor = 1 + (vatRatePercent || 25) / 100;
  return Math.round(exVat * factor * 100) / 100;
}

export function withoutVat(incVat: number, vatRatePercent: number): number {
  const factor = 1 + (vatRatePercent || 25) / 100;
  if (factor <= 0) return incVat;
  return Math.round((incVat / factor) * 100) / 100;
}

/** Visa belopp som lagras exkl. moms. */
export function displayFromExVat(
  exVat: number,
  view: VatView,
  vatRatePercent: number,
  reverseCharge = false,
): number {
  if (reverseCharge) return exVat;
  return view === "inc" ? withVat(exVat, vatRatePercent) : exVat;
}

/** Visa belopp som lagras inkl. moms (t.ex. leverantörsskuld / kvar att få). */
export function displayFromIncVat(
  incVat: number,
  view: VatView,
  vatRatePercent: number,
): number {
  return view === "inc" ? incVat : withoutVat(incVat, vatRatePercent);
}

export function remainingExVat(invoice: {
  remainingAmount: number;
  amountExVat: number;
  amountIncVat: number;
}): number {
  if (invoice.amountIncVat <= 0) return 0;
  return (
    (invoice.remainingAmount * invoice.amountExVat) / invoice.amountIncVat
  );
}
