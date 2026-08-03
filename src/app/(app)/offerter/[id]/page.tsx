"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  Field,
  PrimaryButton,
  SecondaryButton,
  SelectInput,
  TextInput,
} from "@/components/ui/FormField";
import { Money } from "@/components/ui/Money";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAppStore } from "@/data/store";
import { formatDateSv, todayIso } from "@/lib/format";
import type { QuoteStatus } from "@/types";

const STATUS_LABEL: Record<QuoteStatus, string> = {
  utkast: "Utkast",
  skickad: "Skickad",
  godkand: "Godkänd",
  nekad: "Nekad",
  utgangen: "Utgången",
};

export default function QuoteDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { data, ready, updateQuote } = useAppStore();
  const quote = (data.quotes ?? []).find(
    (q) => q.id === params.id && !q.archivedAt,
  );

  const [customerId, setCustomerId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState<QuoteStatus>("utkast");
  const [notes, setNotes] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (!quote || hydrated) return;
    setCustomerId(quote.customerId);
    setProjectId(quote.projectId ?? "");
    setTitle(quote.title);
    setAmount(String(quote.amountExVat));
    setStatus(quote.status);
    setNotes(quote.notes ?? "");
    setValidUntil(quote.validUntil ?? "");
    setHydrated(true);
  }, [quote, hydrated]);

  if (!ready) {
    return (
      <div>
        <PageHeader title="Offert" description="Laddar…" />
      </div>
    );
  }

  if (!quote) {
    return (
      <div>
        <PageHeader
          title="Offert saknas"
          description="Den finns inte eller är borttagen."
        />
        <Link href="/offerter" className="text-sm text-gold hover:underline">
          Tillbaka till offerter
        </Link>
      </div>
    );
  }

  const customer =
    data.customers.find((c) => c.id === quote.customerId)?.name ?? "—";
  const project =
    data.projects.find((p) => p.id === quote.projectId)?.name ?? null;

  function onSave(e: FormEvent) {
    e.preventDefault();
    const n = Number(amount.replace(",", "."));
    if (!customerId || !title.trim() || Number.isNaN(n) || n <= 0) {
      setError("Fyll i kund, titel och belopp.");
      return;
    }
    updateQuote(params.id, {
      customerId,
      projectId: projectId || null,
      title: title.trim(),
      amountExVat: n,
      status,
      notes: notes.trim() || undefined,
      validUntil: validUntil || null,
    });
    setError("");
    setMessage("Sparat.");
  }

  return (
    <div>
      <PageHeader
        title={`${quote.quoteNumber} · ${quote.title}`}
        description={`${STATUS_LABEL[quote.status]} · skapad ${formatDateSv(quote.createdAt)}`}
      />

      <div className="mb-4">
        <Link
          href="/offerter"
          className="inline-flex min-h-11 items-center text-sm text-gold hover:underline"
        >
          ← Alla offerter
        </Link>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <div className="rounded-[var(--radius)] border border-border bg-surface p-4">
          <p className="text-sm text-ink-muted">Belopp exkl. moms</p>
          <div className="mt-1">
            <Money amount={quote.amountExVat} size="lg" />
          </div>
        </div>
        <div className="rounded-[var(--radius)] border border-border bg-surface p-4">
          <p className="text-sm text-ink-muted">Kund</p>
          <p className="mt-1 font-medium text-ink">{customer}</p>
        </div>
        <div className="rounded-[var(--radius)] border border-border bg-surface p-4">
          <p className="text-sm text-ink-muted">Projekt</p>
          <p className="mt-1 font-medium text-ink">{project ?? "—"}</p>
        </div>
      </div>

      <form
        onSubmit={onSave}
        className="max-w-xl space-y-3 rounded-[var(--radius)] border border-border bg-surface p-5"
      >
        <h2 className="display text-xl font-semibold">Ändra offert</h2>
        <Field label="Kund">
          <SelectInput
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
          >
            {data.customers
              .filter((c) => !c.archivedAt)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </SelectInput>
        </Field>
        <Field label="Projekt">
          <SelectInput
            value={projectId || ""}
            onChange={(e) => setProjectId(e.target.value)}
          >
            <option value="">—</option>
            {data.projects
              .filter((p) => !p.archivedAt)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </SelectInput>
        </Field>
        <Field label="Titel">
          <TextInput value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Belopp exkl. moms">
          <TextInput
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            inputMode="decimal"
          />
        </Field>
        <Field label="Status">
          <SelectInput
            value={status}
            onChange={(e) => setStatus(e.target.value as QuoteStatus)}
          >
            <option value="utkast">Utkast</option>
            <option value="skickad">Skickad</option>
            <option value="godkand">Godkänd</option>
            <option value="nekad">Nekad</option>
            <option value="utgangen">Utgången</option>
          </SelectInput>
        </Field>
        <Field label="Giltig till">
          <TextInput
            type="date"
            value={validUntil}
            onChange={(e) => setValidUntil(e.target.value)}
          />
        </Field>
        <Field label="Anteckningar">
          <TextInput
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Field>
        {error ? (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
        {message ? (
          <p className="text-sm text-ink-muted" role="status">
            {message}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <PrimaryButton type="submit">Spara</PrimaryButton>
          <SecondaryButton
            type="button"
            onClick={() => setConfirmRemove(true)}
          >
            Ta bort
          </SecondaryButton>
        </div>
      </form>

      <ConfirmDialog
        open={confirmRemove}
        title="Ta bort offert?"
        description={`“${quote.quoteNumber} · ${quote.title}” döljs från listan men sparas i historiken.`}
        confirmLabel="Ta bort"
        danger
        onCancel={() => setConfirmRemove(false)}
        onConfirm={() => {
          updateQuote(quote.id, { archivedAt: todayIso() });
          setConfirmRemove(false);
          router.push("/offerter");
        }}
      />
    </div>
  );
}
