"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Money } from "@/components/ui/Money";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  Field,
  PrimaryButton,
  SecondaryButton,
  SelectInput,
  TextInput,
} from "@/components/ui/FormField";
import { StatusBadge, invoiceTone } from "@/components/ui/StatusBadge";
import { useVatView } from "@/components/vat/VatViewProvider";
import { useAppStore } from "@/data/store";
import { invoiceStatusLabel } from "@/lib/copy";
import {
  calcRotEstimate,
  isPrivateDeductionMode,
  resolveTaxMode,
  ROT_DEDUCTION_RATE,
  RUT_DEDUCTION_RATE,
  rotStatusLabel,
  taxModeLabel,
} from "@/lib/customer-invoice-tax";
import { parseDiaryLaborExVatFromNotes } from "@/lib/diary-invoice";
import { formatDateSv, formatPercent, formatSek, todayIso } from "@/lib/format";
import {
  displayFromExVat,
  displayFromIncVat,
  remainingExVat,
} from "@/lib/vat-view";
import type { CustomerInvoiceTaxMode, RotApplicationStatus } from "@/types";

export default function InvoiceDetailPage() {
  const params = useParams<{ id: string }>();
  const {
    data,
    recordCustomerInvoicePayment,
    setCustomerInvoiceTaxMode,
    setCustomerInvoiceRotLabor,
    updateCustomerInvoice,
  } = useAppStore();
  const { vatView, vatLabel } = useVatView();
  const vatRate = data.settings.vatRatePercent || 25;
  const invoice = data.customerInvoices.find((i) => i.id === params.id);

  const [paidAt, setPaidAt] = useState(todayIso());
  const [amountRaw, setAmountRaw] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [laborRaw, setLaborRaw] = useState("");
  const [dateError, setDateError] = useState("");

  // Om fakturan kom från dagbok: använd "Arbete X kr" som ROT/RUT-underlag
  // (inte hela beloppet som inkluderar material + bil).
  useEffect(() => {
    if (!invoice) return;
    const mode = resolveTaxMode(invoice);
    if (!isPrivateDeductionMode(mode)) return;
    const fromNotes = parseDiaryLaborExVatFromNotes(invoice.notes);
    if (fromNotes == null) return;
    const current = invoice.rotLaborExVat ?? invoice.amountExVat;
    const looksLikeFullAmount =
      Math.abs(current - invoice.amountExVat) < 0.02;
    const missingVat = invoice.vatAmount < 0.01;
    if (
      (looksLikeFullAmount && Math.abs(fromNotes - current) > 0.02) ||
      missingVat
    ) {
      setCustomerInvoiceTaxMode(
        invoice.id,
        mode,
        invoice.rotApplicationStatus ?? "skickad",
        fromNotes,
      );
      setLaborRaw("");
    }
  }, [invoice, setCustomerInvoiceTaxMode]);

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
  const taxMode = resolveTaxMode(invoice);
  const rot = isPrivateDeductionMode(taxMode)
    ? calcRotEstimate(invoice, taxMode)
    : null;
  const deductionKind = taxMode === "rut" ? "RUT" : "ROT";
  const laborDisplay =
    laborRaw ||
    String(invoice.rotLaborExVat ?? invoice.amountExVat).replace(".", ",");
  const canPay =
    !invoice.archivedAt &&
    !invoice.voidedAt &&
    invoice.status !== "betald" &&
    invoice.remainingAmount > 0;

  const rows = [
    ["Kund", customer],
    ["Projekt", project],
    ["Fakturanummer", invoice.invoiceNumber],
    ["Anteckningar", invoice.notes || "—"],
  ];

  function saveInvoiceDate(next: string) {
    if (!next || next === invoice.invoiceDate) return;
    if (next > invoice.dueDate) {
      setDateError("Fakturadatum kan inte vara efter förfallodatum.");
      return;
    }
    setDateError("");
    updateCustomerInvoice(invoice.id, { invoiceDate: next });
  }

  function saveDueDate(next: string) {
    if (!next || next === invoice.dueDate) return;
    if (next < invoice.invoiceDate) {
      setDateError("Förfallodatum kan inte vara före fakturadatum.");
      return;
    }
    setDateError("");
    updateCustomerInvoice(invoice.id, { dueDate: next });
  }

  function onRegisterPayment(e: FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    if (!invoice) return;

    const raw = amountRaw.trim()
      ? Number(amountRaw.replace(/\s/g, "").replace(",", "."))
      : invoice.remainingAmount;

    if (!Number.isFinite(raw) || raw <= 0) {
      setError("Ange ett giltigt belopp.");
      return;
    }
    if (!paidAt) {
      setError("Ange betaldatum.");
      return;
    }

    recordCustomerInvoicePayment({
      invoiceId: invoice.id,
      amount: raw,
      paidAt,
      notes: notes.trim() || undefined,
    });
    setAmountRaw("");
    setNotes("");
    setInfo(
      raw >= invoice.remainingAmount - 0.009
        ? "Fakturan är nu markerad som betald."
        : `Delbetalning registrerad (${formatSek(raw)}).`,
    );
  }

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

      <div className="mb-4 flex flex-wrap gap-2">
        <StatusBadge
          label={invoiceStatusLabel[invoice.status]}
          tone={invoiceTone(invoice.status)}
        />
        {resolveTaxMode(invoice) === "reverse_charge" ? (
          <StatusBadge label="Omvänd moms" tone="neutral" />
        ) : null}
        {isPrivateDeductionMode(resolveTaxMode(invoice)) ? (
          <StatusBadge
            label={rotStatusLabel(
              invoice.rotApplicationStatus,
              resolveTaxMode(invoice),
            )}
            tone="warn"
          />
        ) : null}
      </div>

      <section className="mb-5 rounded-[var(--radius)] border border-border bg-surface p-4 md:p-5">
        <h2 className="text-sm font-semibold text-ink">Moms / ROT / RUT</h2>
        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
          Omvänd moms = B2B. ROT ≈ {formatPercent(ROT_DEDUCTION_RATE * 100)} och
          RUT ≈ {formatPercent(RUT_DEDUCTION_RATE * 100)} av{" "}
          <span className="text-ink">arbetskostnaden</span> (privatperson).
          Material räknas inte.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="Läge">
            <SelectInput
              value={taxMode}
              onChange={(e) => {
                const mode = e.target.value as CustomerInvoiceTaxMode;
                setLaborRaw("");
                const fromNotes = parseDiaryLaborExVatFromNotes(invoice.notes);
                setCustomerInvoiceTaxMode(
                  invoice.id,
                  mode,
                  isPrivateDeductionMode(mode)
                    ? (invoice.rotApplicationStatus ?? "skickad")
                    : null,
                  isPrivateDeductionMode(mode)
                    ? (fromNotes ?? invoice.amountExVat)
                    : null,
                );
              }}
            >
              <option value="standard">Vanlig moms</option>
              <option value="reverse_charge">Omvänd moms (B2B)</option>
              <option value="rot">ROT (privatperson)</option>
              <option value="rut">RUT (privatperson)</option>
            </SelectInput>
          </Field>
          {isPrivateDeductionMode(taxMode) ? (
            <Field label={`${deductionKind}-ansökan`}>
              <SelectInput
                value={invoice.rotApplicationStatus ?? "skickad"}
                onChange={(e) =>
                  setCustomerInvoiceTaxMode(
                    invoice.id,
                    taxMode,
                    e.target.value as RotApplicationStatus,
                  )
                }
              >
                <option value="ej_skickad">Ej skickad</option>
                <option value="skickad">Skickad</option>
                <option value="beviljad">Beviljad</option>
                <option value="avslagen">Avslagen</option>
              </SelectInput>
            </Field>
          ) : null}
        </div>

        {isPrivateDeductionMode(taxMode) && rot ? (
          <div className="mt-4 space-y-3 border-t border-border pt-4">
            <Field
              label={`Arbetskostnad exkl. moms (${deductionKind}-underlag)`}
              hint="Ange bara arbetskraft. Lämna = hela fakturabeloppet räknas som arbete."
            >
              <TextInput
                inputMode="decimal"
                value={laborDisplay}
                onChange={(e) => setLaborRaw(e.target.value)}
                onBlur={() => {
                  const n = Number(
                    (laborRaw || laborDisplay).replace(",", "."),
                  );
                  if (Number.isNaN(n) || n < 0) return;
                  setCustomerInvoiceRotLabor(invoice.id, n);
                  setLaborRaw("");
                }}
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-border bg-black/15 px-3 py-3">
                <p className="text-[11px] text-ink-muted uppercase tracking-wide">
                  Arbete
                </p>
                <Money amount={rot.laborExVat} size="md" />
              </div>
              <div className="rounded-xl border border-warn/30 bg-warn-soft/40 px-3 py-3">
                <p className="text-[11px] text-ink-muted uppercase tracking-wide">
                  Eventuellt {deductionKind} ({formatPercent(rot.rate * 100)})
                </p>
                <Money amount={rot.estimatedDeduction} size="md" tone="warn" />
              </div>
              <div className="rounded-xl border border-border bg-black/15 px-3 py-3">
                <p className="text-[11px] text-ink-muted uppercase tracking-wide">
                  Material (ej {deductionKind})
                </p>
                <Money amount={rot.materialsExVat} size="md" />
              </div>
            </div>
            <p className="text-xs leading-relaxed text-ink-muted">
              Uppskattning — inte beslut från Skatteverket. Om ni söker åt
              kunden: ca {formatSek(rot.estimatedDeduction)} kan begäras på
              arbetskostnaden {formatSek(rot.laborExVat)}.
            </p>
          </div>
        ) : (
          <p className="mt-2 text-xs text-ink-muted">
            Nuvarande: {taxModeLabel(taxMode)}
            {taxMode === "reverse_charge"
              ? " — ingen moms på fakturan."
              : " — moms läggs på fakturan."}
          </p>
        )}
      </section>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-[var(--radius)] border border-border bg-surface p-4">
          <p className="text-sm text-ink-muted">
            Belopp {invoice.reverseCharge ? "exkl. moms" : vatLabel}
          </p>
          <Money
            amount={displayFromExVat(
              invoice.amountExVat,
              vatView,
              vatRate,
              invoice.reverseCharge,
            )}
            size="lg"
          />
        </div>
        <div className="rounded-[var(--radius)] border border-border bg-surface p-4">
          <p className="text-sm text-ink-muted">
            {invoice.reverseCharge ? "Moms på fakturan" : "Moms"}
          </p>
          <Money amount={invoice.vatAmount} size="lg" />
        </div>
        <div className="rounded-[var(--radius)] border border-border bg-surface p-4">
          <p className="text-sm text-ink-muted">
            Kvar att få{" "}
            {invoice.reverseCharge ? "exkl. moms" : vatLabel}
          </p>
          <Money
            amount={
              invoice.reverseCharge || vatView === "ex"
                ? remainingExVat(invoice)
                : displayFromIncVat(
                    invoice.remainingAmount,
                    vatView,
                    vatRate,
                  )
            }
            size="lg"
            tone="warn"
          />
        </div>
      </div>

      <dl className="mt-6 divide-y divide-border rounded-[var(--radius)] border border-border bg-surface">
        {rows.slice(0, 3).map(([label, value]) => (
          <div
            key={label}
            className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:justify-between"
          >
            <dt className="text-sm text-ink-muted">{label}</dt>
            <dd className="text-sm font-medium text-ink">{value}</dd>
          </div>
        ))}
        <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <dt className="text-sm text-ink-muted">Fakturadatum</dt>
          <dd className="sm:w-48">
            <TextInput
              type="date"
              value={invoice.invoiceDate}
              onChange={(e) => saveInvoiceDate(e.target.value)}
              aria-label="Fakturadatum"
            />
          </dd>
        </div>
        <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <dt className="text-sm text-ink-muted">Förfallodatum</dt>
          <dd className="sm:w-48">
            <TextInput
              type="date"
              value={invoice.dueDate}
              onChange={(e) => saveDueDate(e.target.value)}
              aria-label="Förfallodatum"
            />
          </dd>
        </div>
        {rows.slice(3).map(([label, value]) => (
          <div
            key={label}
            className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:justify-between"
          >
            <dt className="text-sm text-ink-muted">{label}</dt>
            <dd className="text-sm font-medium text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      {dateError ? (
        <p className="mt-2 text-sm text-danger" role="alert">
          {dateError}
        </p>
      ) : null}

      {canPay ? (
        <section className="mt-6 rounded-[var(--radius)] border border-accent/30 bg-accent-soft/20 p-5">
          <h2 className="display text-xl font-semibold">Registrera betalning</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Bankimporten markerar inte fakturan automatiskt. Registrera här,
            eller bekräfta en matchning under Bank.
          </p>
          <form onSubmit={onRegisterPayment} className="mt-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Betaldatum">
                <TextInput
                  type="date"
                  value={paidAt}
                  onChange={(e) => setPaidAt(e.target.value)}
                  required
                />
              </Field>
              <Field
                label="Belopp (kr)"
                hint={`Lämna tomt för hela kvarvarande beloppet (${formatSek(invoice.remainingAmount)})`}
              >
                <TextInput
                  inputMode="decimal"
                  value={amountRaw}
                  onChange={(e) => setAmountRaw(e.target.value)}
                  placeholder={String(Math.round(invoice.remainingAmount))}
                />
              </Field>
            </div>
            <Field label="Anteckning (valfritt)">
              <TextInput
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="t.ex. Swish / bankgiro"
              />
            </Field>
            {error ? (
              <p className="text-sm text-danger" role="alert">
                {error}
              </p>
            ) : null}
            {info ? (
              <p className="text-sm text-ok" role="status">
                {info}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <PrimaryButton type="submit">
                Markera som betald
              </PrimaryButton>
              <SecondaryButton
                type="button"
                onClick={() => {
                  setAmountRaw(String(Math.round(invoice.remainingAmount)));
                }}
              >
                Fyll i hela beloppet
              </SecondaryButton>
            </div>
          </form>
        </section>
      ) : null}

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
