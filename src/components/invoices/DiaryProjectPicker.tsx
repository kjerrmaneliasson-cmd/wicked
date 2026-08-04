"use client";

import { useMemo, useState } from "react";
import { SecondaryButton, SelectInput } from "@/components/ui/FormField";
import { Money } from "@/components/ui/Money";
import {
  diarySummaryNotes,
  listDiaryProjectsForInvoice,
  type DiaryProjectSummary,
} from "@/lib/diary-invoice";
import { formatDateSv } from "@/lib/format";
import type { AppData } from "@/types";

export function DiaryProjectPicker({
  data,
  onImport,
}: {
  data: AppData;
  onImport: (summary: DiaryProjectSummary, notes: string) => void;
}) {
  const projects = useMemo(() => listDiaryProjectsForInvoice(data), [data]);
  const [selectedId, setSelectedId] = useState(projects[0]?.projectId ?? "");

  const selected =
    projects.find((p) => p.projectId === selectedId) ?? projects[0] ?? null;
  const selectValue = selected?.projectId ?? "";

  if (projects.length === 0) {
    return (
      <section className="rounded-[var(--radius)] border border-dashed border-border bg-surface-muted/40 p-4">
        <h2 className="font-semibold text-ink">Hämta från byggdagbok</h2>
        <p className="mt-1 text-sm text-ink-muted">
          Inga ofakturerade dagboksposter just nu. Redan fakturerade tider
          döljs här — logga ny tid under Byggdagbok för att hämta igen.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-[var(--radius)] border border-accent/30 bg-accent-soft/30 p-4">
      <h2 className="font-semibold text-ink">Hämta från byggdagbok</h2>
      <p className="mt-1 text-sm text-ink-muted">
        Bara ofakturerade poster och tider visas. Välj projekt så fylls kund,
        projekt och belopp exkl. moms in automatiskt.
      </p>

      <label className="mt-3 block space-y-1.5">
        <span className="text-sm font-medium text-ink">Projekt i dagboken</span>
        <SelectInput
          value={selectValue}
          onChange={(e) => setSelectedId(e.target.value)}
        >
          {projects.map((p) => (
            <option key={p.projectId} value={p.projectId}>
              {p.projectName}
              {p.customerName ? ` · ${p.customerName}` : ""} ·{" "}
              {p.totalExVat.toLocaleString("sv-SE")} kr exkl. moms
            </option>
          ))}
        </SelectInput>
      </label>

      {selected ? (
        <div className="mt-3 space-y-1 text-sm text-ink-muted">
          <p>
            {selected.logCount} poster ·{" "}
            {selected.billableHours.toLocaleString("sv-SE", {
              maximumFractionDigits: 1,
            })}{" "}
            tim · {formatDateSv(selected.dateFrom)} –{" "}
            {formatDateSv(selected.dateTo)}
          </p>
          <p>
            Arbete <Money amount={selected.laborExVat} size="sm" /> · Material{" "}
            <Money amount={selected.materialsExVat} size="sm" /> · Bil{" "}
            <Money amount={selected.mileageExVat} size="sm" />
          </p>
          <p className="font-medium text-ink">
            Totalt <Money amount={selected.totalExVat} size="sm" /> exkl. moms
          </p>
        </div>
      ) : null}

      <div className="mt-3">
        <SecondaryButton
          type="button"
          disabled={!selected || selected.totalExVat <= 0}
          onClick={() => {
            if (!selected) return;
            onImport(selected, diarySummaryNotes(selected));
          }}
        >
          Hämta till fakturan
        </SecondaryButton>
      </div>
    </section>
  );
}
