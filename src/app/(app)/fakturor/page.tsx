"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { EmptyState } from "@/components/ui/EmptyState";
import { PrimaryButton, SecondaryButton } from "@/components/ui/FormField";
import { Money } from "@/components/ui/Money";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  StatusBadge,
  invoiceTone,
} from "@/components/ui/StatusBadge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useVatView } from "@/components/vat/VatViewProvider";
import { useAppStore } from "@/data/store";
import { invoiceStatusLabel } from "@/lib/copy";
import {
  resolveTaxMode,
  rotStatusLabel,
} from "@/lib/customer-invoice-tax";
import { formatDateSv } from "@/lib/format";
import {
  displayFromExVat,
  remainingExVat,
} from "@/lib/vat-view";
import type { InvoiceStatus } from "@/types";

export default function InvoicesPage() {
  const { data, archiveCustomerInvoice } = useAppStore();
  const { vatLabel, vatView } = useVatView();
  const vatRate = data.settings.vatRatePercent || 25;
  const [filter, setFilter] = useState<"alla" | InvoiceStatus | "forfallna">("alla");
  const [archiveId, setArchiveId] = useState<string | null>(null);

  const today = useMemo(
    () => new Date().toISOString().slice(0, 10),
    [],
  );

  const activeInvoices = useMemo(
    () =>
      data.customerInvoices.filter((i) => !i.archivedAt && !i.voidedAt),
    [data.customerInvoices],
  );

  const invoices = useMemo(() => {
    return activeInvoices.filter((i) => {
      if (filter === "alla") return true;
      if (filter === "forfallna")
        return i.remainingAmount > 0 && i.dueDate < today;
      return i.status === filter;
    });
  }, [activeInvoices, filter, today]);

  const totals = useMemo(() => {
    const unpaid = activeInvoices.filter(
      (i) =>
        i.status !== "betald" &&
        i.status !== "utkast" &&
        i.remainingAmount > 0,
    );
    const overdue = unpaid.filter((i) => i.dueDate < today);

    const sumDisplay = (list: typeof unpaid) =>
      list.reduce(
        (sum, i) =>
          sum +
          displayFromExVat(
            remainingExVat(i),
            vatView,
            vatRate,
            i.reverseCharge,
          ),
        0,
      );

    return {
      unpaidAmount: sumDisplay(unpaid),
      unpaidCount: unpaid.length,
      overdueAmount: sumDisplay(overdue),
      overdueCount: overdue.length,
    };
  }, [activeInvoices, today, vatView, vatRate]);

  const customerName = (id: string) =>
    data.customers.find((c) => c.id === id)?.name ?? "Kund";
  const projectName = (id?: string | null) =>
    data.projects.find((p) => p.id === id)?.name ?? "—";

  return (
    <div>
      <PageHeader
        title="Kundfakturor"
        description="Här ser du pengar som kunder är skyldiga dig — och vad som är förfallet. Belopp visas som standard exkl. moms."
        action={
          <Link href="/fakturor/ny">
            <PrimaryButton type="button">Ny faktura</PrimaryButton>
          </Link>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {(
          [
            ["alla", "Alla"],
            ["forfallna", "Förfallna"],
            ["skickad", "Skickade"],
            ["delbetald", "Delvis betalda"],
            ["betald", "Betalda"],
            ["utkast", "Utkast"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            className={`min-h-11 rounded-md border px-3 text-sm ${
              filter === value
                ? "border-accent bg-accent-soft text-accent"
                : "border-border bg-surface text-ink-muted"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {invoices.length === 0 ? (
        <EmptyState
          title="Inga fakturor här ännu"
          description="När du skickar en faktura dyker den upp här så du ser vad som kommer in."
          action={
            <Link href="/fakturor/ny">
              <PrimaryButton type="button">Lägg till första fakturan</PrimaryButton>
            </Link>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-[var(--radius)] border border-border bg-surface">
          <ul className="divide-y divide-border">
            {invoices.map((invoice) => {
              const remaining = remainingExVat(invoice);
              const total = invoice.amountExVat;
              const mode = resolveTaxMode(invoice);
              const label =
                mode === "reverse_charge"
                  ? "omvänd moms"
                  : mode === "rot"
                    ? "ROT"
                    : vatLabel;
              return (
                <li
                  key={invoice.id}
                  className="flex flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-ink">
                        {customerName(invoice.customerId)}
                      </p>
                      <StatusBadge
                        label={invoiceStatusLabel[invoice.status]}
                        tone={invoiceTone(invoice.status)}
                      />
                      {mode === "reverse_charge" ? (
                        <StatusBadge label="Omvänd moms" tone="neutral" />
                      ) : null}
                      {mode === "rot" ? (
                        <StatusBadge
                          label={rotStatusLabel(invoice.rotApplicationStatus)}
                          tone="warn"
                        />
                      ) : null}
                    </div>
                    <p className="mt-1 text-sm text-ink-muted">
                      {invoice.invoiceNumber} · {projectName(invoice.projectId)} ·
                      förfaller {formatDateSv(invoice.dueDate)}
                    </p>
                    {invoice.notes ? (
                      <p className="mt-1 text-sm text-ink-muted">{invoice.notes}</p>
                    ) : null}
                  </div>
                  <div className="flex items-center justify-between gap-4 md:flex-col md:items-end">
                    <div className="text-right">
                      <Money
                        amount={displayFromExVat(
                          remaining,
                          vatView,
                          vatRate,
                          invoice.reverseCharge,
                        )}
                        size="lg"
                      />
                      <p className="text-xs text-ink-muted">
                        av{" "}
                        <Money
                          amount={displayFromExVat(
                            total,
                            vatView,
                            vatRate,
                            invoice.reverseCharge,
                          )}
                          size="sm"
                          tone="muted"
                        />{" "}
                        {label}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Link href={`/fakturor/${invoice.id}`}>
                        <SecondaryButton type="button">Öppna</SecondaryButton>
                      </Link>
                      <SecondaryButton
                        type="button"
                        onClick={() => setArchiveId(invoice.id)}
                      >
                        Arkivera
                      </SecondaryButton>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {activeInvoices.length > 0 ? (
        <section className="mt-8 border-t border-border pt-6">
          <h2 className="display text-xl font-semibold text-ink">
            Kundfordringar
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Totalsummor oberoende av filtret ovan · {vatLabel}
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-[var(--radius)] border border-accent/30 bg-accent-soft/40 px-4 py-4">
              <p className="text-sm font-medium text-accent">
                Obetalda ({totals.unpaidCount} st)
              </p>
              <div className="mt-1">
                <Money amount={totals.unpaidAmount} size="xl" />
              </div>
              <p className="mt-2 text-xs text-ink-muted">
                Skickade och delbetalda — kvar att få
              </p>
            </div>
            <div
              className={`rounded-[var(--radius)] border px-4 py-4 ${
                totals.overdueAmount > 0
                  ? "border-danger/30 bg-danger-soft/50"
                  : "border-border bg-surface"
              }`}
            >
              <p
                className={`text-sm font-medium ${
                  totals.overdueAmount > 0 ? "text-danger" : "text-ink-muted"
                }`}
              >
                Förfallna ({totals.overdueCount} st)
              </p>
              <div className="mt-1">
                <Money
                  amount={totals.overdueAmount}
                  size="xl"
                  tone={totals.overdueAmount > 0 ? "danger" : "default"}
                />
              </div>
              <p className="mt-2 text-xs text-ink-muted">
                Obetalda som passerat förfallodatum
              </p>
            </div>
          </div>
        </section>
      ) : null}

      <ConfirmDialog
        open={Boolean(archiveId)}
        title="Arkivera faktura?"
        description="Fakturan döljs från listan men sparas i historiken. Inget raderas permanent."
        confirmLabel="Arkivera"
        danger
        onCancel={() => setArchiveId(null)}
        onConfirm={() => {
          if (archiveId) archiveCustomerInvoice(archiveId);
          setArchiveId(null);
        }}
      />
    </div>
  );
}
