"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Money } from "@/components/ui/Money";
import { PageHeader } from "@/components/ui/PageHeader";
import { SecondaryButton } from "@/components/ui/FormField";
import { StatusBadge, invoiceTone } from "@/components/ui/StatusBadge";
import { useAppStore } from "@/data/store";
import { invoiceStatusLabel } from "@/lib/copy";
import { formatDateSv } from "@/lib/format";

export default function InvoiceDetailPage() {
  const params = useParams<{ id: string }>();
  const { data } = useAppStore();
  const invoice = data.customerInvoices.find((i) => i.id === params.id);

  if (!invoice) {
    return (
      <div>
        <PageHeader title="Fakturan hittades inte" />
        <Link href="/fakturor">
          <SecondaryButton type="button">Tillbaka</SecondaryButton>
        </Link>
      </div>
    );
  }

  const customer =
    data.customers.find((c) => c.id === invoice.customerId)?.name ?? "Kund";
  const project =
    data.projects.find((p) => p.id === invoice.projectId)?.name ?? "—";
  const payments = data.customerInvoicePayments.filter(
    (p) => p.invoiceId === invoice.id,
  );

  const rows = [
    ["Kund", customer],
    ["Projekt", project],
    ["Fakturanummer", invoice.invoiceNumber],
    ["Fakturadatum", formatDateSv(invoice.invoiceDate)],
    ["Förfallodatum", formatDateSv(invoice.dueDate)],
    ["Anteckningar", invoice.notes || "—"],
  ];

  return (
    <div>
      <PageHeader
        title={customer}
        description={`Faktura ${invoice.invoiceNumber}`}
        action={
          <Link href="/fakturor">
            <SecondaryButton type="button">Tillbaka</SecondaryButton>
          </Link>
        }
      />

      <div className="mb-4">
        <StatusBadge
          label={invoiceStatusLabel[invoice.status]}
          tone={invoiceTone(invoice.status)}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-[var(--radius)] border border-border bg-surface p-4">
          <p className="text-sm text-ink-muted">Exklusive moms</p>
          <Money amount={invoice.amountExVat} size="lg" />
        </div>
        <div className="rounded-[var(--radius)] border border-border bg-surface p-4">
          <p className="text-sm text-ink-muted">Moms</p>
          <Money amount={invoice.vatAmount} size="lg" />
        </div>
        <div className="rounded-[var(--radius)] border border-border bg-surface p-4">
          <p className="text-sm text-ink-muted">Kvar att få</p>
          <Money amount={invoice.remainingAmount} size="lg" tone="warn" />
        </div>
      </div>

      <dl className="mt-6 divide-y divide-border rounded-[var(--radius)] border border-border bg-surface">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:justify-between"
          >
            <dt className="text-sm text-ink-muted">{label}</dt>
            <dd className="text-sm font-medium text-ink">{value}</dd>
          </div>
        ))}
      </dl>

      <section className="mt-6">
        <h2 className="display text-xl font-semibold">Inbetalningar</h2>
        {payments.length === 0 ? (
          <p className="mt-2 text-sm text-ink-muted">Inga inbetalningar ännu.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border rounded-[var(--radius)] border border-border bg-surface">
            {payments.map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between px-4 py-3 text-sm"
              >
                <span>{formatDateSv(p.paidAt)}</span>
                <Money amount={p.amount} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
