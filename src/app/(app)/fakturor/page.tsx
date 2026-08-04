"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  PrimaryButton,
  SecondaryButton,
  SelectInput,
  TextInput,
} from "@/components/ui/FormField";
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
  invoiceTaxSearchTags,
  isPrivateDeductionMode,
  resolveTaxMode,
  rotStatusLabel,
} from "@/lib/customer-invoice-tax";
import { formatDateSv } from "@/lib/format";
import {
  displayFromExVat,
  remainingExVat,
} from "@/lib/vat-view";
import type { CustomerInvoice, InvoiceStatus } from "@/types";

type Filter = "alla" | InvoiceStatus | "forfallna" | "arkiverade";
type InvoiceSort =
  | "invoice_newest"
  | "invoice_oldest"
  | "due_newest"
  | "due_oldest"
  | "archived_newest"
  | "archived_oldest"
  | "customer"
  | "amount_desc"
  | "amount_asc";

export default function InvoicesPage() {
  const { data, archiveCustomerInvoice, restoreCustomerInvoice } = useAppStore();
  const { vatLabel, vatView } = useVatView();
  const vatRate = data.settings.vatRatePercent || 25;
  const [filter, setFilter] = useState<Filter>("alla");
  const [archiveId, setArchiveId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<InvoiceSort>("invoice_newest");

  const today = useMemo(
    () => new Date().toISOString().slice(0, 10),
    [],
  );

  const customerName = (id: string) =>
    data.customers.find((c) => c.id === id)?.name ?? "Kund";
  const projectName = (id?: string | null) =>
    data.projects.find((p) => p.id === id)?.name ?? "—";

  const activeInvoices = useMemo(
    () =>
      data.customerInvoices.filter((i) => !i.archivedAt && !i.voidedAt),
    [data.customerInvoices],
  );

  const archivedInvoices = useMemo(
    () => data.customerInvoices.filter((i) => Boolean(i.archivedAt)),
    [data.customerInvoices],
  );

  const filteredBase = useMemo(() => {
    if (filter === "arkiverade") return archivedInvoices;
    return activeInvoices.filter((i) => {
      if (filter === "alla") return true;
      if (filter === "forfallna")
        return i.remainingAmount > 0 && i.dueDate < today;
      return i.status === filter;
    });
  }, [activeInvoices, archivedInvoices, filter, today]);

  const invoices = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = filteredBase;
    if (q) {
      const qNorm = q.replace(/[-\s]+/g, "");
      list = list.filter((invoice) => {
        const hay = [
          customerName(invoice.customerId),
          projectName(invoice.projectId),
          invoice.invoiceNumber,
          invoice.notes ?? "",
          invoice.invoiceDate,
          invoice.dueDate,
          invoice.archivedAt ?? "",
          formatDateSv(invoice.invoiceDate),
          formatDateSv(invoice.dueDate),
          invoice.archivedAt
            ? formatDateSv(invoice.archivedAt.slice(0, 10))
            : "",
          invoiceStatusLabel[invoice.status],
          String(invoice.amountExVat),
          invoiceTaxSearchTags(invoice),
        ]
          .join(" ")
          .toLowerCase();
        if (hay.includes(q)) return true;
        const hayNorm = hay.replace(/[-\s]+/g, "");
        return qNorm.length >= 3 && hayNorm.includes(qNorm);
      });
    }

    const sorted = [...list];
    const effectiveSort =
      filter !== "arkiverade" &&
      (sort === "archived_newest" || sort === "archived_oldest")
        ? "invoice_newest"
        : sort;

    sorted.sort((a, b) => {
      if (effectiveSort === "archived_newest") {
        return (b.archivedAt ?? "").localeCompare(a.archivedAt ?? "");
      }
      if (effectiveSort === "archived_oldest") {
        return (a.archivedAt ?? "").localeCompare(b.archivedAt ?? "");
      }
      if (effectiveSort === "invoice_newest") {
        return b.invoiceDate.localeCompare(a.invoiceDate);
      }
      if (effectiveSort === "invoice_oldest") {
        return a.invoiceDate.localeCompare(b.invoiceDate);
      }
      if (effectiveSort === "due_newest") {
        return b.dueDate.localeCompare(a.dueDate);
      }
      if (effectiveSort === "due_oldest") {
        return a.dueDate.localeCompare(b.dueDate);
      }
      if (effectiveSort === "customer") {
        const byCustomer = customerName(a.customerId).localeCompare(
          customerName(b.customerId),
          "sv",
        );
        return byCustomer !== 0
          ? byCustomer
          : b.invoiceDate.localeCompare(a.invoiceDate);
      }
      if (effectiveSort === "amount_desc") {
        return b.amountExVat - a.amountExVat;
      }
      return a.amountExVat - b.amountExVat;
    });
    return sorted;
  }, [
    filteredBase,
    query,
    sort,
    filter,
    data.customers,
    data.projects,
  ]);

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

  const isArchive = filter === "arkiverade";

  function renderInvoiceRow(invoice: CustomerInvoice) {
    const remaining = remainingExVat(invoice);
    const total = invoice.amountExVat;
    const mode = resolveTaxMode(invoice);
    const label =
      mode === "reverse_charge"
        ? "omvänd moms"
        : mode === "rot"
          ? "ROT"
          : mode === "rut"
            ? "RUT"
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
            {isArchive ? (
              <StatusBadge label="Arkiverad" tone="neutral" />
            ) : null}
            {mode === "reverse_charge" ? (
              <StatusBadge label="Omvänd moms" tone="neutral" />
            ) : null}
            {isPrivateDeductionMode(mode) ? (
              <StatusBadge
                label={rotStatusLabel(invoice.rotApplicationStatus, mode)}
                tone="warn"
              />
            ) : null}
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            {invoice.invoiceNumber} · {projectName(invoice.projectId)} ·
            {isArchive ? " faktura " : " förfaller "}
            {formatDateSv(isArchive ? invoice.invoiceDate : invoice.dueDate)}
            {isArchive && invoice.archivedAt
              ? ` · arkiverad ${formatDateSv(invoice.archivedAt.slice(0, 10))}`
              : ""}
          </p>
          {invoice.notes ? (
            <p className="mt-1 text-sm text-ink-muted">{invoice.notes}</p>
          ) : null}
        </div>
        <div className="flex items-center justify-between gap-4 md:flex-col md:items-end">
          <div className="text-right">
            <Money
              amount={displayFromExVat(
                isArchive ? total : remaining,
                vatView,
                vatRate,
                invoice.reverseCharge,
              )}
              size="lg"
            />
            <p className="text-xs text-ink-muted">
              {isArchive ? (
                <>
                  {label}
                </>
              ) : (
                <>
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
                </>
              )}
            </p>
          </div>
          <div className="flex gap-2">
            <Link href={`/fakturor/${invoice.id}`}>
              <SecondaryButton type="button">Öppna</SecondaryButton>
            </Link>
            {isArchive ? (
              <SecondaryButton
                type="button"
                onClick={() => restoreCustomerInvoice(invoice.id)}
              >
                Återställ
              </SecondaryButton>
            ) : (
              <SecondaryButton
                type="button"
                onClick={() => setArchiveId(invoice.id)}
              >
                Arkivera
              </SecondaryButton>
            )}
          </div>
        </div>
      </li>
    );
  }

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
            ["arkiverade", `Arkiverade${archivedInvoices.length ? ` (${archivedInvoices.length})` : ""}`],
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

      {isArchive ? (
        <p className="mb-3 text-sm text-ink-muted">
          Arkivet döljs från övriga flikar. Återställ en faktura om den ska synas
          igen.
        </p>
      ) : null}

      <div className="mb-4 space-y-2">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-ink">Sök</span>
              <TextInput
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Kund, ROT, RUT-avdrag, fakturanr…"
                aria-label="Sök fakturor"
              />
            </label>
          </div>
          <div className="sm:w-56">
            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-ink">Sortera</span>
              <SelectInput
                value={
                  filter !== "arkiverade" &&
                  (sort === "archived_newest" || sort === "archived_oldest")
                    ? "invoice_newest"
                    : sort
                }
                onChange={(e) => setSort(e.target.value as InvoiceSort)}
                aria-label="Sortera fakturor"
              >
                <option value="invoice_newest">Fakturadatum: nyast</option>
                <option value="invoice_oldest">Fakturadatum: äldst</option>
                <option value="due_newest">Förfallodatum: nyast</option>
                <option value="due_oldest">Förfallodatum: äldst</option>
                {isArchive ? (
                  <>
                    <option value="archived_newest">Arkiverad: nyast</option>
                    <option value="archived_oldest">Arkiverad: äldst</option>
                  </>
                ) : null}
                <option value="customer">Kund A–Ö</option>
                <option value="amount_desc">Belopp: högst</option>
                <option value="amount_asc">Belopp: lägst</option>
              </SelectInput>
            </label>
          </div>
        </div>
        <p className="text-xs text-ink-muted">
          {filteredBase.length === 0
            ? "Inga fakturor i den här fliken"
            : invoices.length === 0
              ? "Inga träffar"
              : query.trim()
                ? `Visar ${invoices.length} av ${filteredBase.length}`
                : `${invoices.length} fakturor`}
        </p>
      </div>

      {invoices.length === 0 ? (
        <EmptyState
          title={
            query.trim()
              ? "Inga fakturor matchar"
              : isArchive
                ? "Arkivet är tomt"
                : "Inga fakturor här ännu"
          }
          description={
            query.trim()
              ? "Prova ett annat sökord eller byt flik."
              : isArchive
                ? "När du arkiverar en faktura hamnar den här."
                : "När du skickar en faktura dyker den upp här så du ser vad som kommer in."
          }
          action={
            isArchive || query.trim() ? undefined : (
              <Link href="/fakturor/ny">
                <PrimaryButton type="button">
                  Lägg till första fakturan
                </PrimaryButton>
              </Link>
            )
          }
        />
      ) : (
        <div className="overflow-hidden rounded-[var(--radius)] border border-border bg-surface">
          <ul className="divide-y divide-border">
            {invoices.map((invoice) => renderInvoiceRow(invoice))}
          </ul>
        </div>
      )}

      {!isArchive && activeInvoices.length > 0 ? (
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
        description="Fakturan flyttas till fliken Arkiverade. Du kan söka fram den där och återställa den senare."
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
