"use client";

import { useState, type FormEvent } from "react";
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
import { todayIso } from "@/lib/format";
import type { ProjectStatus } from "@/types";

const STATUS_OPTIONS: { value: ProjectStatus; label: string }[] = [
  { value: "planerad", label: "Planerad" },
  { value: "pagaende", label: "Pågående" },
  { value: "pausad", label: "Pausad" },
  { value: "avslutad", label: "Avslutad" },
  { value: "fakturerad", label: "Fakturerad" },
];

export default function ProjectsPage() {
  const { data, addProject, updateProject } = useAppStore();
  const [name, setName] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [status, setStatus] = useState<ProjectStatus>("planerad");
  const [budget, setBudget] = useState("");
  const [error, setError] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editCustomerId, setEditCustomerId] = useState("");
  const [editStatus, setEditStatus] = useState<ProjectStatus>("planerad");
  const [editBudget, setEditBudget] = useState("");
  const [editError, setEditError] = useState("");
  const [archiveId, setArchiveId] = useState<string | null>(null);

  const projects = data.projects.filter((p) => !p.archivedAt);
  const customers = data.customers.filter((c) => !c.archivedAt);
  const archiveTarget = archiveId
    ? projects.find((p) => p.id === archiveId)
    : undefined;

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Ange projektnamn.");
      return;
    }
    const b = budget ? Number(budget.replace(",", ".")) : null;
    addProject(name.trim(), customerId || null, {
      status,
      budget: b != null && !Number.isNaN(b) ? b : null,
    });
    setName("");
    setBudget("");
    setError("");
  }

  function startEdit(projectId: string) {
    const p = projects.find((x) => x.id === projectId);
    if (!p) return;
    setEditingId(p.id);
    setEditName(p.name);
    setEditCustomerId(p.customerId ?? "");
    setEditStatus(p.status ?? "planerad");
    setEditBudget(p.budget != null ? String(p.budget) : "");
    setEditError("");
  }

  function cancelEdit() {
    setEditingId(null);
    setEditError("");
  }

  function saveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingId) return;
    if (!editName.trim()) {
      setEditError("Ange projektnamn.");
      return;
    }
    const b = editBudget ? Number(editBudget.replace(",", ".")) : null;
    updateProject(editingId, {
      name: editName.trim(),
      customerId: editCustomerId || null,
      status: editStatus,
      budget: b != null && !Number.isNaN(b) ? b : null,
    });
    setEditingId(null);
    setEditError("");
  }

  return (
    <div>
      <PageHeader
        title="Projekt"
        description="Från start till avslut — kopplat till kund och budget."
      />

      <form
        onSubmit={onSubmit}
        className="mb-8 space-y-3 rounded-[var(--radius)] border border-border bg-surface p-5"
      >
        <h2 className="display text-xl font-semibold">Nytt projekt</h2>
        <Field label="Namn">
          <TextInput value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Kund">
          <SelectInput
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
          >
            <option value="">—</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.origin === "hdh" ? " (HDH)" : ""}
              </option>
            ))}
          </SelectInput>
        </Field>
        <Field label="Status">
          <SelectInput
            value={status}
            onChange={(e) => setStatus(e.target.value as ProjectStatus)}
          >
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </SelectInput>
        </Field>
        <Field label="Budget (kr, valfritt)">
          <TextInput
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            inputMode="decimal"
          />
        </Field>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <PrimaryButton type="submit">Spara projekt</PrimaryButton>
      </form>

      <ul className="divide-y divide-border rounded-[var(--radius)] border border-border bg-surface">
        {projects.length === 0 ? (
          <li className="px-4 py-6 text-sm text-ink-muted">Inga projekt ännu.</li>
        ) : (
          projects.map((p) => {
            const customer =
              data.customers.find((c) => c.id === p.customerId)?.name ?? "—";
            const currentStatus = p.status ?? "planerad";
            const statusLabel =
              STATUS_OPTIONS.find((o) => o.value === currentStatus)?.label ??
              currentStatus;
            const isEditing = editingId === p.id;

            if (isEditing) {
              return (
                <li key={p.id} className="px-4 py-4">
                  <form onSubmit={saveEdit} className="space-y-3">
                    <p className="text-sm font-medium text-ink-muted">
                      Ändra projekt
                    </p>
                    <Field label="Namn">
                      <TextInput
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                      />
                    </Field>
                    <Field label="Kund">
                      <SelectInput
                        value={editCustomerId}
                        onChange={(e) => setEditCustomerId(e.target.value)}
                      >
                        <option value="">—</option>
                        {customers.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                            {c.origin === "hdh" ? " (HDH)" : ""}
                          </option>
                        ))}
                      </SelectInput>
                    </Field>
                    <Field label="Status">
                      <SelectInput
                        value={editStatus}
                        onChange={(e) =>
                          setEditStatus(e.target.value as ProjectStatus)
                        }
                      >
                        {STATUS_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </SelectInput>
                    </Field>
                    <Field label="Budget (kr, valfritt)">
                      <TextInput
                        value={editBudget}
                        onChange={(e) => setEditBudget(e.target.value)}
                        inputMode="decimal"
                      />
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
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-ink">{p.name}</p>
                  <p className="text-sm text-ink-muted">
                    {customer}
                    {p.origin === "hdh" ? " · HDH" : ""}
                    {" · "}
                    {statusLabel}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {p.budget != null ? <Money amount={p.budget} /> : null}
                  <div className="flex flex-wrap gap-2">
                    <PrimaryButton type="button" onClick={() => startEdit(p.id)}>
                      Ändra
                    </PrimaryButton>
                    <SecondaryButton
                      type="button"
                      onClick={() => setArchiveId(p.id)}
                    >
                      Ta bort
                    </SecondaryButton>
                  </div>
                </div>
              </li>
            );
          })
        )}
      </ul>

      <ConfirmDialog
        open={Boolean(archiveId)}
        title="Ta bort projekt?"
        description={
          archiveTarget
            ? `“${archiveTarget.name}” döljs från listan men sparas i historiken. Inget raderas permanent.`
            : "Projektet döljs från listan men sparas i historiken. Inget raderas permanent."
        }
        confirmLabel="Ta bort"
        danger
        onCancel={() => setArchiveId(null)}
        onConfirm={() => {
          if (archiveId) {
            if (editingId === archiveId) cancelEdit();
            updateProject(archiveId, { archivedAt: todayIso() });
          }
          setArchiveId(null);
        }}
      />
    </div>
  );
}
