"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  Field,
  PrimaryButton,
  SecondaryButton,
  SelectInput,
  TextInput,
} from "@/components/ui/FormField";
import { DivideList, ModuleCard, SummaryStrip } from "@/components/ui/ListSurface";
import { Money } from "@/components/ui/Money";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAppStore } from "@/data/store";
import { todayIso } from "@/lib/format";
import type { Quote, QuoteStatus } from "@/types";

const STATUS_LABEL: Record<QuoteStatus, string> = {
  utkast: "Utkast",
  skickad: "Skickad",
  godkand: "Godkänd",
  nekad: "Nekad",
  utgangen: "Utgången",
};

export default function QuotesPage() {
  const { data, addQuote, updateQuote } = useAppStore();
  const [customerId, setCustomerId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState<QuoteStatus>("utkast");
  const [error, setError] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCustomerId, setEditCustomerId] = useState("");
  const [editProjectId, setEditProjectId] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editStatus, setEditStatus] = useState<QuoteStatus>("utkast");
  const [editError, setEditError] = useState("");
  const [archiveId, setArchiveId] = useState<string | null>(null);

  const quotes = (data.quotes ?? []).filter((q) => !q.archivedAt);
  const archiveTarget = quotes.find((q) => q.id === archiveId);

  function startEdit(q: Quote) {
    setEditingId(q.id);
    setEditCustomerId(q.customerId);
    setEditProjectId(q.projectId ?? "");
    setEditTitle(q.title);
    setEditAmount(String(q.amountExVat));
    setEditStatus(q.status);
    setEditError("");
  }

  function cancelEdit() {
    setEditingId(null);
    setEditError("");
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const n = Number(amount.replace(",", "."));
    if (!customerId || !title.trim() || Number.isNaN(n) || n <= 0) {
      setError("Fyll i kund, titel och belopp.");
      return;
    }
    const maxNum = quotes.reduce((max, q) => {
      const m = /^O-(\d+)$/i.exec(q.quoteNumber);
      return m ? Math.max(max, Number(m[1])) : max;
    }, 0);
    const num = `O-${String(maxNum + 1).padStart(4, "0")}`;
    addQuote({
      customerId,
      projectId: projectId || null,
      quoteNumber: num,
      title: title.trim(),
      amountExVat: n,
      status,
      origin: "manual",
    });
    setTitle("");
    setAmount("");
    setError("");
    setShowForm(false);
  }

  function onSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingId) return;
    const n = Number(editAmount.replace(",", "."));
    if (!editCustomerId || !editTitle.trim() || Number.isNaN(n) || n <= 0) {
      setEditError("Fyll i kund, titel och belopp.");
      return;
    }
    updateQuote(editingId, {
      customerId: editCustomerId,
      projectId: editProjectId || null,
      title: editTitle.trim(),
      amountExVat: n,
      status: editStatus,
    });
    cancelEdit();
  }

  return (
    <div>
      <PageHeader
        title="Offerter"
        description="Skapa, öppna, ändra och ta bort offerter kopplade till kund och projekt."
        action={
          <PrimaryButton type="button" onClick={() => setShowForm((v) => !v)}>
            {showForm ? "Dölj formulär" : "Ny offert"}
          </PrimaryButton>
        }
      />

      {showForm ? (
        <ModuleCard className="mb-6" title="Ny offert">
          <form onSubmit={onSubmit} className="space-y-3">
            <Field label="Kund">
              <SelectInput
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
              >
                <option value="">Välj kund</option>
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
                value={projectId}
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
              <TextInput
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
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
            {error ? <p className="text-sm text-danger">{error}</p> : null}
            <PrimaryButton type="submit">Spara offert</PrimaryButton>
          </form>
        </ModuleCard>
      ) : null}

      {quotes.length === 0 ? (
        <EmptyState
          title="Inga offerter ännu"
          description="Skapa en offert kopplad till kund — du kan öppna, ändra och ta bort den senare."
          action={
            <PrimaryButton type="button" onClick={() => setShowForm(true)}>
              Skapa första offerten
            </PrimaryButton>
          }
        />
      ) : (
        <>
          <SummaryStrip>
            <span>
              <span className="font-semibold text-ink">{quotes.length}</span>{" "}
              offerter
            </span>
          </SummaryStrip>
          <DivideList>
          {quotes.map((q) => {
            if (editingId === q.id) {
              return (
                <li key={q.id} className="px-4 py-4">
                  <form onSubmit={onSaveEdit} className="space-y-3">
                    <p className="text-sm font-medium text-ink-muted">
                      Ändra {q.quoteNumber}
                    </p>
                    <Field label="Kund">
                      <SelectInput
                        value={editCustomerId}
                        onChange={(e) => setEditCustomerId(e.target.value)}
                      >
                        <option value="">Välj kund</option>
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
                        value={editProjectId}
                        onChange={(e) => setEditProjectId(e.target.value)}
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
                      <TextInput
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                      />
                    </Field>
                    <Field label="Belopp exkl. moms">
                      <TextInput
                        value={editAmount}
                        onChange={(e) => setEditAmount(e.target.value)}
                        inputMode="decimal"
                      />
                    </Field>
                    <Field label="Status">
                      <SelectInput
                        value={editStatus}
                        onChange={(e) =>
                          setEditStatus(e.target.value as QuoteStatus)
                        }
                      >
                        <option value="utkast">Utkast</option>
                        <option value="skickad">Skickad</option>
                        <option value="godkand">Godkänd</option>
                        <option value="nekad">Nekad</option>
                        <option value="utgangen">Utgången</option>
                      </SelectInput>
                    </Field>
                    {editError ? (
                      <p className="text-sm text-danger">{editError}</p>
                    ) : null}
                    <div className="flex flex-wrap gap-2">
                      <PrimaryButton type="submit">Spara ändringar</PrimaryButton>
                      <SecondaryButton type="button" onClick={cancelEdit}>
                        Avbryt
                      </SecondaryButton>
                    </div>
                  </form>
                </li>
              );
            }

            return (
              <li
                key={q.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/offerter/${q.id}`}
                    className="font-medium text-ink hover:text-gold hover:underline"
                  >
                    {q.quoteNumber} · {q.title}
                  </Link>
                  <p className="text-sm text-ink-muted">
                    {STATUS_LABEL[q.status] ?? q.status}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Money amount={q.amountExVat} />
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/offerter/${q.id}`}
                      className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius)] border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-surface-muted"
                    >
                      Öppna
                    </Link>
                    <PrimaryButton type="button" onClick={() => startEdit(q)}>
                      Ändra
                    </PrimaryButton>
                    <SecondaryButton
                      type="button"
                      onClick={() => setArchiveId(q.id)}
                    >
                      Ta bort
                    </SecondaryButton>
                  </div>
                </div>
              </li>
            );
          })}
          </DivideList>
        </>
      )}

      <ConfirmDialog
        open={Boolean(archiveId)}
        title="Ta bort offert?"
        description={
          archiveTarget
            ? `“${archiveTarget.quoteNumber} · ${archiveTarget.title}” döljs från listan men sparas i historiken.`
            : "Offerten döljs från listan men sparas i historiken."
        }
        confirmLabel="Ta bort"
        danger
        onCancel={() => setArchiveId(null)}
        onConfirm={() => {
          if (archiveId) {
            if (editingId === archiveId) cancelEdit();
            updateQuote(archiveId, { archivedAt: todayIso() });
          }
          setArchiveId(null);
        }}
      />
    </div>
  );
}
