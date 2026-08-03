"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { PrimaryButton, SecondaryButton } from "@/components/ui/FormField";
import { Money } from "@/components/ui/Money";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useAppStore } from "@/data/store";
import { bankCategoryLabel } from "@/lib/bank/categorize";
import {
  suggestCustomerMatches,
  suggestSupplierMatches,
} from "@/lib/bank/match";
import { suggestRecurringFromBank } from "@/lib/bank/recurring";
import { formatDateSv, formatSek } from "@/lib/format";

export function BankLinksPanel() {
  const {
    data,
    addRecurringCost,
    recordCustomerInvoicePayment,
    recordSupplierInvoicePayment,
    ignoreBankMatch,
    syncBankAutomations,
  } = useAppStore();
  const [flash, setFlash] = useState("");

  const recurring = useMemo(
    () => suggestRecurringFromBank(data),
    [data],
  );
  const customerMatches = useMemo(
    () => suggestCustomerMatches(data),
    [data],
  );
  const supplierMatches = useMemo(
    () => suggestSupplierMatches(data),
    [data],
  );

  const openCustomerCount = data.customerInvoices.filter(
    (i) =>
      !i.archivedAt &&
      !i.voidedAt &&
      i.remainingAmount > 0 &&
      i.status !== "utkast" &&
      i.status !== "betald",
  ).length;
  const openSupplierCount = data.supplierInvoices.filter(
    (i) => !i.archivedAt && !i.voidedAt && i.remainingDebt > 0,
  ).length;
  const unlinkedInflows = (data.bankTransactions ?? []).filter(
    (t) =>
      t.amount > 0 &&
      !t.linkedEntityType &&
      !t.matchIgnored &&
      (t.category === "kundinbetalning" || t.category === "okant"),
  ).length;

  const hasAnything =
    recurring.length > 0 ||
    customerMatches.length > 0 ||
    supplierMatches.length > 0;

  if ((data.bankTransactions ?? []).length === 0) return null;

  return (
    <section className="space-y-6">
      <div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-ink">
              Koppla bank → kassaflöde & fakturor
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Automatiskt vid import om belopp + fakturanr/kund stämmer.
              Osäkra förslag bekräftar du här. Annars: öppna fakturan →
              Registrera betalning.
            </p>
          </div>
          <SecondaryButton
            type="button"
            onClick={() => {
              const r = syncBankAutomations();
              setFlash(
                r.paymentsApplied || r.recurringAdded
                  ? `Körde auto: ${r.paymentsApplied} betalningar, ${r.recurringAdded} återkommande.`
                  : "Inga nya säkra auto-matchningar. Kolla förslag nedan eller registrera manuellt på fakturan.",
              );
            }}
          >
            Sök matchningar igen
          </SecondaryButton>
        </div>
        {flash ? (
          <p className="mt-2 text-sm text-ok" role="status">
            {flash}
          </p>
        ) : null}
      </div>

      <ol className="grid gap-2 rounded-[var(--radius)] border border-border bg-surface-muted/30 px-4 py-3 text-sm text-ink-muted sm:grid-cols-3">
        <li>
          <span className="font-medium text-ink">1. Auto</span>
          <br />
          Vid CSV-import: säkra träffar (exakt belopp + fakturanr/namn)
          bokas direkt.
        </li>
        <li>
          <span className="font-medium text-ink">2. Bekräfta</span>
          <br />
          Osäkra förslag visas här — tryck Bekräfta eller Hoppa över.
        </li>
        <li>
          <span className="font-medium text-ink">3. Manuellt</span>
          <br />
          Öppna{" "}
          <Link href="/fakturor" className="text-gold hover:underline">
            fakturan
          </Link>{" "}
          → Registrera betalning med samma belopp/datum som bankraden.
        </li>
      </ol>

      {!hasAnything ? (
        <div className="rounded-[var(--radius)] border border-border bg-surface px-4 py-3 text-sm text-ink-muted">
          <p className="font-medium text-ink">Inga förslag att bekräfta just nu</p>
          <p className="mt-1">
            Öppna kundfakturor: {openCustomerCount} · Öppna skulder:{" "}
            {openSupplierCount} · Okopplade inbetalningar i bank:{" "}
            {unlinkedInflows}.
          </p>
          <p className="mt-2">
            Matchningen behöver <strong className="text-ink">öppen faktura</strong>{" "}
            med ungefär samma belopp som bankraden (och gärna fakturanr eller
            kundnamn i referensen). Lön, bensin och abonnemang kopplas inte.
          </p>
        </div>
      ) : null}

      {recurring.length > 0 ? (
        <div>
          <h3 className="mb-2 text-sm font-semibold text-ink">
            Återkommande → Kassaflöde
          </h3>
          <ul className="divide-y divide-border rounded-[var(--radius)] border border-border bg-surface">
            {recurring.slice(0, 8).map((s) => (
              <li
                key={s.key}
                className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-ink">{s.name}</p>
                    <StatusBadge
                      label={bankCategoryLabel(s.category)}
                      tone="neutral"
                    />
                  </div>
                  <p className="mt-1 text-sm text-ink-muted">
                    Ca {formatSek(s.amount)} den {s.dayOfMonth}:e varje månad ·{" "}
                    {s.occurrences} gånger i bankfilen
                  </p>
                </div>
                <PrimaryButton
                  type="button"
                  onClick={() => {
                    addRecurringCost({
                      name: s.name,
                      amount: s.amount,
                      dayOfMonth: s.dayOfMonth,
                      active: true,
                    });
                    setFlash(
                      `Lade till “${s.name}” som återkommande kostnad i kassaflödet.`,
                    );
                  }}
                >
                  Lägg i kassaflöde
                </PrimaryButton>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-ink-muted">
            Syns under{" "}
            <Link href="/kassaflode" className="text-accent underline">
              Kassaflöde
            </Link>{" "}
            som fast kostnad varje månad.
          </p>
        </div>
      ) : null}

      {customerMatches.length > 0 ? (
        <div>
          <h3 className="mb-2 text-sm font-semibold text-ink">
            Inbetalningar → Kundfakturor
          </h3>
          <ul className="divide-y divide-border rounded-[var(--radius)] border border-border bg-surface">
            {customerMatches.slice(0, 10).map((m) => (
              <li
                key={`${m.txId}-${m.invoiceId}`}
                className="flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="min-w-0">
                  <p className="font-medium text-ink">{m.invoiceLabel}</p>
                  <p className="mt-1 text-sm text-ink-muted">
                    Bank {formatDateSv(m.bookedDate)} · {m.txLabel} ·{" "}
                    {m.reason}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Kvar på fakturan: {formatSek(m.remainingAmount)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Money amount={m.amount} size="sm" tone="ok" />
                  <PrimaryButton
                    type="button"
                    onClick={() => {
                      recordCustomerInvoicePayment({
                        invoiceId: m.invoiceId,
                        amount: m.amount,
                        paidAt: m.bookedDate,
                        notes: `Bank: ${m.txLabel}`,
                        bankTransactionId: m.txId,
                      });
                      setFlash(`Registrerade inbetalning på ${m.invoiceLabel}.`);
                    }}
                  >
                    Bekräfta
                  </PrimaryButton>
                  <SecondaryButton
                    type="button"
                    onClick={() => {
                      ignoreBankMatch(m.txId);
                      setFlash("Hoppar över den bankposten.");
                    }}
                  >
                    Hoppa över
                  </SecondaryButton>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {supplierMatches.length > 0 ? (
        <div>
          <h3 className="mb-2 text-sm font-semibold text-ink">
            Utbetalningar → Skulder
          </h3>
          <ul className="divide-y divide-border rounded-[var(--radius)] border border-border bg-surface">
            {supplierMatches.slice(0, 10).map((m) => (
              <li
                key={`${m.txId}-${m.invoiceId}`}
                className="flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="min-w-0">
                  <p className="font-medium text-ink">{m.invoiceLabel}</p>
                  <p className="mt-1 text-sm text-ink-muted">
                    Bank {formatDateSv(m.bookedDate)} · {m.txLabel} ·{" "}
                    {m.reason}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Kvarvarande skuld: {formatSek(m.remainingDebt)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Money amount={-m.amount} size="sm" tone="danger" />
                  <PrimaryButton
                    type="button"
                    onClick={() => {
                      recordSupplierInvoicePayment({
                        invoiceId: m.invoiceId,
                        amount: m.amount,
                        paidAt: m.bookedDate,
                        notes: `Bank: ${m.txLabel}`,
                        bankTransactionId: m.txId,
                      });
                      setFlash(`Registrerade betalning på ${m.invoiceLabel}.`);
                    }}
                  >
                    Bekräfta
                  </PrimaryButton>
                  <SecondaryButton
                    type="button"
                    onClick={() => {
                      ignoreBankMatch(m.txId);
                      setFlash("Hoppar över den bankposten.");
                    }}
                  >
                    Hoppa över
                  </SecondaryButton>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
