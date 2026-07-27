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
import { useAppStore } from "@/data/store";
import { invoiceStatusLabel } from "@/lib/copy";
import { formatDateSv } from "@/lib/format";
import type { InvoiceStatus } from "@/types";

export default function InvoicesPage() {
  const { data, archiveCustomerInvoice } = useAppStore();
  const [filter, setFilter] = useState<"alla" | InvoiceStatus | "forfallna">("alla");
  const [archiveId, setArchiveId] = useState<string | null>(null);

  const invoices = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return data.customerInvoices
      .filter((i) => !i.archivedAt && !i.voidedAt)
      .filter((i) => {
        if (filter === "alla") return true;
        if (filter === "forfallna")
          return i.remainingAmount > 0 && i.dueDate < today;
        return i.status === filter;
      });
  }, [data.customerInvoices, filter]);

  const customerName = (id: string) =>
    data.customers.find((c) => c.id === id)?.name ?? "Kund";
  const projectName = (id?: string | null) =>
    data.projects.find((p) => p.id === id)?.name ?? "—";

  return (
    <div>
      <PageHeader
        title="Kundfakturor"
        description="Här ser du pengar som kunder är skyldiga dig — och vad som är förfallet."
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
            {invoices.map((invoice) => (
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
                    <Money amount={invoice.remainingAmount} size="lg" />
                    <p className="text-xs text-ink-muted">
                      av <Money amount={invoice.amountIncVat} size="sm" tone="muted" /> inkl. moms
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
            ))}
          </ul>
        </div>
      )}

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
