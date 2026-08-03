/** Belopp per kvarvarande del: kvarvarande skuld / (totalt − betalda). */
export function calcInstallmentAmount(
  remainingDebt: number,
  planCount: number,
  paid: number,
): number | null {
  if (
    !Number.isFinite(remainingDebt) ||
    remainingDebt <= 0 ||
    !Number.isInteger(planCount) ||
    planCount < 1 ||
    !Number.isInteger(paid) ||
    paid < 0 ||
    paid >= planCount
  ) {
    return null;
  }
  const left = planCount - paid;
  return Math.round((remainingDebt / left) * 100) / 100;
}

export function formatInstallmentProgress(
  planCount: number | null | undefined,
  paid: number | null | undefined,
): string | null {
  if (
    planCount == null ||
    paid == null ||
    !Number.isInteger(planCount) ||
    planCount < 1 ||
    !Number.isInteger(paid) ||
    paid < 0
  ) {
    return null;
  }
  return `${paid}/${planCount} betalda`;
}
