"use client";

import { useState, type FormEvent } from "react";
import {
  Field,
  PrimaryButton,
  SelectInput,
  TextInput,
} from "@/components/ui/FormField";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAppStore } from "@/data/store";
import { formatDateSv } from "@/lib/format";

export default function DocumentsPage() {
  const { data, addDocument } = useAppStore();
  const [fileName, setFileName] = useState("");
  const [linkType, setLinkType] = useState<
    "customer" | "project" | "vehicle" | ""
  >("");
  const [linkId, setLinkId] = useState("");
  const [error, setError] = useState("");

  const docs = (data.documents ?? []).filter((d) => !d.archivedAt);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!fileName.trim()) {
      setError("Ange filnamn (metadata — fil lagras separat senare).");
      return;
    }
    addDocument({
      fileName: fileName.trim(),
      linkedEntityType: linkType || null,
      linkedEntityId: linkId || null,
      tags: [],
      storageKey: null,
      origin: "manual",
    });
    setFileName("");
    setError("");
  }

  return (
    <div>
      <PageHeader
        title="Dokument"
        description="Metadata för PDF och bilder. Filerna lagras separat från databasen (SRS)."
      />

      <form
        onSubmit={onSubmit}
        className="mb-8 space-y-3 rounded-[var(--radius)] border border-border bg-surface p-5"
      >
        <h2 className="display text-xl font-semibold">Registrera dokument</h2>
        <Field label="Filnamn">
          <TextInput
            value={fileName}
            onChange={(e) => setFileName(e.target.value)}
            placeholder="offert-2026.pdf"
          />
        </Field>
        <Field label="Koppla till">
          <SelectInput
            value={linkType}
            onChange={(e) => {
              setLinkType(e.target.value as typeof linkType);
              setLinkId("");
            }}
          >
            <option value="">—</option>
            <option value="customer">Kund</option>
            <option value="project">Projekt</option>
            <option value="vehicle">Fordon</option>
          </SelectInput>
        </Field>
        {linkType === "customer" ? (
          <Field label="Kund">
            <SelectInput
              value={linkId}
              onChange={(e) => setLinkId(e.target.value)}
            >
              <option value="">Välj</option>
              {data.customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </SelectInput>
          </Field>
        ) : null}
        {linkType === "project" ? (
          <Field label="Projekt">
            <SelectInput
              value={linkId}
              onChange={(e) => setLinkId(e.target.value)}
            >
              <option value="">Välj</option>
              {data.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </SelectInput>
          </Field>
        ) : null}
        {linkType === "vehicle" ? (
          <Field label="Fordon">
            <SelectInput
              value={linkId}
              onChange={(e) => setLinkId(e.target.value)}
            >
              <option value="">Välj</option>
              {(data.vehicles ?? []).map((v) => (
                <option key={v.id} value={v.id}>
                  {v.registrationNumber}
                </option>
              ))}
            </SelectInput>
          </Field>
        ) : null}
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <PrimaryButton type="submit">Spara metadata</PrimaryButton>
      </form>

      <ul className="divide-y divide-border rounded-[var(--radius)] border border-border bg-surface">
        {docs.length === 0 ? (
          <li className="px-4 py-6 text-sm text-ink-muted">Inga dokument ännu.</li>
        ) : (
          docs.map((d) => (
            <li key={d.id} className="px-4 py-3">
              <p className="font-medium text-ink">{d.fileName}</p>
              <p className="text-sm text-ink-muted">
                {formatDateSv(d.createdAt)}
                {d.linkedEntityType ? ` · ${d.linkedEntityType}` : ""}
              </p>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
