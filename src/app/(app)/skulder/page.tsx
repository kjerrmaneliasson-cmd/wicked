"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { DebtRepaymentPlanPanel } from "@/components/debts/DebtRepaymentPlanPanel";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { PrimaryButton, SecondaryButton } from "@/components/ui/FormField";
import { Money } from "@/components/ui/Money";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  StatusBadge,
  priorityTone,
} from "@/components/ui/StatusBadge";
import { useVatView } from "@/components/vat/VatViewProvider";
import { useAppStore } from "@/data/store";
import { priorityLabel, supplierStatusLabel } from "@/lib/copy";
import { suggestDebtRepaymentPlan } from "@/lib/debt-repayment-plan";
import { calcFreeMoney } from "@/lib/free-money";
import { formatDateSv } from "@/lib/format";
import { formatInstallmentProgress } from "@/lib/installment-plan";
import { displayFromIncVat } from "@/lib/vat-view";

export default function DebtsPage() {
  const { data, archiveSupplierInvoice } = useAppStore();
  const { vatView, vatLabel } = useVatView();
  const vatRate = data.settings.vatRatePercent || 25;
  const [removeId, setRemoveId] = useState<string | null>(null);

  const invoices = useMemo(
    () => data.supplierInvoices.filter((i) => !i.archivedAt && !i.voidedAt),
    [data.supplierInvoices],
  );

  const repaymentPlan = useMemo(() => {
    const free = Math.max(0, calcFreeMoney(data).freeMoney);
    return suggestDebtRepaymentPlan(data, free);
  }, [data]);

  const grouped = useMemo(() => {
    const map = new Map<string, typeof invoices>();
    for (const inv of invoices) {
      const list = map.get(inv.supplierId) ?? [];
      list.push(inv);
      map.set(inv.supplierId, list);
    }
    return [...map.entries()];
  }, [invoices]);

  const supplierName = (id: string) =>
    data.suppliers.find((s) => s.id === id)?.name ?? "Leverantör";

  return (
    <div>
      <PageHeader
        title="Leverantörsskulder"
        description="Vad du är skyldig — och vad du bör betala först."
        action={
          <Link href="/skulder/ny">
            <PrimaryButton type="button">Ny skuld</PrimaryButton>
          </Link>
        }
      />

      {grouped.length === 0 ? (
        <EmptyState
          title="Inga skulder registrerade"
          description="Lägg in leverantörsfakturor så ser du vad som är kritiskt och vad som kan vänta."
          action={
            <Link href="/skulder/ny">
              <PrimaryButton type="button">Lägg till första skulden</PrimaryButton>
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          <DebtRepaymentPlanPanel plan={repaymentPlan} />

          {grouped.map(([supplierId, items]) => {
            const total = items.reduce((sum, i) => sum + i.remainingDebt, 0);
            return (
              <section
                key={supplierId}
                className="overflow-hidden rounded-[var(--radius)] border border-border bg-surface"
              >
                <div className="flex items-center justify-between border-b border-border bg-surface-muted/60 px-4 py-3">
                  <h2 className="font-semibold text-ink">
                    {supplierName(supplierId)}
                  </h2>
                  <div className="text-right">
                    <Money
                      amount={displayFromIncVat(total, vatView, vatRate)}
                    />
                    <p className="text-xs text-ink-muted">{vatLabel}</p>
                  </div>
                </div>
                <ul className="divide-y divide-border">
                  {items.map((invoice) => {
                    const hasPlan =
                      Boolean(invoice.nextPaymentDate) &&
                      invoice.installmentAmount > 0;
                    const progress = formatInstallmentProgress(
                      invoice.installmentPlanCount,
                      invoice.installmentsPaid,
                    );
                    return (
                      <li
                        key={invoice.id}
                        className="flex flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:justify-between"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-medium">
                              {invoice.invoiceNumber}
                            </p>
                            <StatusBadge
                              label={priorityLabel[invoice.priority]}
                              tone={priorityTone(invoice.priority)}
                            />
                            <StatusBadge
                              label={supplierStatusLabel[invoice.status]}
                              tone={
                                invoice.status === "forfallen"
                                  ? "danger"
                                  : "neutral"
                              }
                            />
                            {hasPlan ? (
                              <StatusBadge
                                label={progress ?? "Avbetalning"}
                                tone="ok"
                              />
                            ) : null}
                          </div>
                          <p className="mt-1 text-sm text-ink-muted">
                            Förfaller {formatDateSv(invoice.dueDate)}
                            {hasPlan
                              ? ` · nästa betalning ${formatDateSv(invoice.nextPaymentDate!)}`
                              : ""}
                          </p>
                          {invoice.notes ? (
                            <p className="mt-1 text-sm text-ink-muted">
                              {invoice.notes}
                            </p>
                          ) : null}
                        </div>
                        <div className="flex flex-col gap-2 md:items-end">
                          <div className="text-right">
                            <Money
                              amount={displayFromIncVat(
                                invoice.remainingDebt,
                                vatView,
                                vatRate,
                              )}
                              size="lg"
                            />
                            <p className="text-xs text-ink-muted">{vatLabel}</p>
                            {hasPlan ? (
                              <p className="text-xs text-ink-muted">
                                {progress
                                  ? `Del ${Number(invoice.installmentsPaid ?? 0) + 1}/${invoice.installmentPlanCount}: `
                                  : "Avbetalning "}
                                <Money
                                  amount={displayFromIncVat(
                                    invoice.installmentAmount,
                                    vatView,
                                    vatRate,
                                  )}
                                  size="sm"
                                  tone="muted"
                                />
                              </p>
                            ) : null}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Link href={`/skulder/${invoice.id}`}>
                              <SecondaryButton type="button">
                                Ändra
                              </SecondaryButton>
                            </Link>
                            <SecondaryButton
                              type="button"
                              onClick={() => setRemoveId(invoice.id)}
                            >
                              Ta bort
                            </SecondaryButton>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(removeId)}
        title="Ta bort skuld?"
        description="Posten döljs från listan och prognosen. Du kan inte ångra i appen."
        confirmLabel="Ta bort"
        danger
        onCancel={() => setRemoveId(null)}
        onConfirm={() => {
          if (removeId) archiveSupplierInvoice(removeId);
          setRemoveId(null);
        }}
      />
    </div>
  );
}
