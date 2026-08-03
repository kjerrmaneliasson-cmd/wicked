"use client";

import { useState } from "react";
import { PrimaryButton, SecondaryButton } from "@/components/ui/FormField";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAppStore } from "@/data/store";
import {
  parseCsv,
  summarizeCustomerImport,
} from "@/modules/importcenter/parse-csv";
import { hasPermission, parseRole } from "@/modules/auth";

export default function ImportCenterPage() {
  const { data, importCsvPreviewApply } = useAppStore();
  const role = parseRole(data.profile.role);
  const canImport = hasPermission(role, "import.run");

  const [raw, setRaw] = useState("");
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [summary, setSummary] = useState<ReturnType<
    typeof summarizeCustomerImport
  > | null>(null);
  const [result, setResult] = useState("");
  const [aiNote, setAiNote] = useState("");

  function onFile(file: File | null) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? "");
      setRaw(text);
      const parsed = parseCsv(text);
      setRows(parsed);
      const s = summarizeCustomerImport(parsed);
      setSummary(s);
      setAiNote(
        `Förhandsgranskning: ${s.valid} rader ser ut som kunder.` +
          (s.missingName
            ? ` ${s.missingName} saknar namn och hoppas över.`
            : "") +
          " Godkänn innan något sparas.",
      );
      setResult("");
    };
    reader.readAsText(file);
  }

  function approve() {
    if (!canImport) {
      setResult("Din roll saknar behörighet att importera.");
      return;
    }
    const added = importCsvPreviewApply(rows, "customers");
    setResult(`${added} kunder importerades. Övriga hoppades över (dubbletter/tomma).`);
    setRows([]);
    setSummary(null);
    setRaw("");
  }

  return (
    <div>
      <PageHeader
        title="Importcenter"
        description="Importera kunder från CSV. Förhandsgranskas och godkänns — aldrig automatiskt. (Bank-CSV importeras under Bank.)"
      />

      {!canImport ? (
        <p className="mb-4 text-sm text-warn">
          Din roll ({role}) saknar import-behörighet.
        </p>
      ) : null}

      <div className="space-y-4 rounded-[var(--radius)] border border-border bg-surface p-5">
        <p className="text-sm text-ink-muted">
          Förväntade kolumner: <code>name</code> / <code>namn</code>, valfritt{" "}
          <code>email</code>, <code>phone</code>.
        </p>
        <input
          type="file"
          accept=".csv,text/csv"
          disabled={!canImport}
          onChange={(e) => onFile(e.target.files?.[0] ?? null)}
        />

        {aiNote ? (
          <p className="rounded-[var(--radius)] border border-border bg-surface-muted/50 px-3 py-2 text-sm text-ink">
            {aiNote}
          </p>
        ) : null}

        {summary ? (
          <div>
            <h2 className="font-semibold text-ink">Förhandsgranskning</h2>
            <p className="mt-1 text-sm text-ink-muted">
              {summary.valid} giltiga · {summary.missingName} utan namn
            </p>
            <ul className="mt-3 divide-y divide-border rounded border border-border">
              {summary.preview.map((p) => (
                <li key={p.name} className="px-3 py-2 text-sm">
                  {p.name}
                  {p.email ? ` · ${p.email}` : ""}
                </li>
              ))}
            </ul>
            <div className="mt-4 flex gap-3">
              <PrimaryButton type="button" onClick={approve}>
                Godkänn import
              </PrimaryButton>
              <SecondaryButton
                type="button"
                onClick={() => {
                  setRows([]);
                  setSummary(null);
                  setRaw("");
                  setAiNote("");
                }}
              >
                Avbryt
              </SecondaryButton>
            </div>
          </div>
        ) : null}

        {result ? <p className="text-sm text-ok">{result}</p> : null}
        {raw && !summary ? (
          <p className="text-sm text-danger">Kunde inte tolka CSV.</p>
        ) : null}
      </div>
    </div>
  );
}
