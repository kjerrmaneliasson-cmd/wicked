"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { PrimaryButton, SecondaryButton } from "@/components/ui/FormField";
import { Money } from "@/components/ui/Money";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  StatusBadge,
  priorityTone,
} from "@/components/ui/StatusBadge";
import { useAppStore } from "@/data/store";
import { priorityLabel, supplierStatusLabel } from "@/lib/copy";
import { formatDateSv } from "@/lib/format";

export default function DebtsPage() {
  const { data, archiveSupplierInvoice } = useAppStore();
  const [archiveId, setArchiveId] = useState<string | null>(null);

  const invoices = useMemo(
    () => data.supplierInvoices.filter((i) => !i.archivedAt && !i.voidedAt),
    [data.supplierInvoices],
  );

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
                  <Money amount={total} />
                </div>
                <ul className="divide-y divide-border">
                  {items.map((invoice) => (
                    <li
                      key={invoice.id}
                      className="flex flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:justify-between"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium">{invoice.invoiceNumber}</p>
                          <StatusBadge
                            label={priorityLabel[invoice.priority]}
                            tone={priorityTone(invoice.priority)}
                          />
                          <StatusBadge
                            label={supplierStatusLabel[invoice.status]}
                            tone={
                              invoice.status === "forfallen" ? "danger" : "neutral"
                            }
                          />
                        </div>
                        <p className="mt-1 text-sm text-ink-muted">
                          Förfaller {formatDateSv(invoice.dueDate)}
                          {invoice.nextPaymentDate
                            ? ` · nästa betalning ${formatDateSv(invoice.nextPaymentDate)}`
                            : ""}
                        </p>
                        {invoice.notes ? (
                          <p className="mt-1 text-sm text-ink-muted">
                            {invoice.notes}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex items-center justify-between gap-4 md:flex-col md:items-end">
                        <div className="text-right">
                          <Money amount={invoice.remainingDebt} size="lg" />
                          <p className="text-xs text-ink-muted">
                            Avbetalning{" "}
                            <Money
                              amount={invoice.installmentAmount}
                              size="sm"
                              tone="muted"
                            />
                          </p>
                        </div>
                        <SecondaryButton
                          type="button"
                          onClick={() => setArchiveId(invoice.id)}
                        >
                          Arkivera
                        </SecondaryButton>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(archiveId)}
        title="Arkivera skuld?"
        description="Posten döljs men sparas i historiken. Inget raderas permanent."
        confirmLabel="Arkivera"
        danger
        onCancel={() => setArchiveId(null)}
        onConfirm={() => {
          if (archiveId) archiveSupplierInvoice(archiveId);
          setArchiveId(null);
        }}
      />
    </div>
  );
}
