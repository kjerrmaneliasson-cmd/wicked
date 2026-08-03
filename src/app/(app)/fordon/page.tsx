"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import {
  Field,
  PrimaryButton,
  SelectInput,
  TextInput,
} from "@/components/ui/FormField";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAppStore } from "@/data/store";
import { formatDateSv } from "@/lib/format";
import type { Vehicle, VehicleStatus } from "@/types";

function nextDueHint(v: Vehicle): string | null {
  const dates: { label: string; date: string }[] = [];
  if (v.insuranceDue) dates.push({ label: "Försäkring", date: v.insuranceDue });
  if (v.inspectionDue) dates.push({ label: "Besiktning", date: v.inspectionDue });
  if (v.serviceDue) dates.push({ label: "Service", date: v.serviceDue });
  if (v.financeDueDate) dates.push({ label: "Finans", date: v.financeDueDate });
  if (!dates.length) return null;
  dates.sort((a, b) => a.date.localeCompare(b.date));
  const first = dates[0]!;
  return `${first.label} ${formatDateSv(first.date)}`;
}

export default function VehiclesPage() {
  const { data, addVehicle } = useAppStore();
  const [reg, setReg] = useState("");
  const [model, setModel] = useState("");
  const [status, setStatus] = useState<VehicleStatus>("aktiv");
  const [error, setError] = useState("");

  const vehicles = useMemo(
    () => (data.vehicles ?? []).filter((v) => !v.archivedAt),
    [data.vehicles],
  );

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!reg.trim() || !model.trim()) {
      setError("Ange registreringsnummer och modell.");
      return;
    }
    addVehicle({
      registrationNumber: reg.trim().toUpperCase(),
      model: model.trim(),
      status,
    });
    setReg("");
    setModel("");
    setError("");
  }

  return (
    <div>
      <PageHeader
        title="Fordon"
        description="Bilkort med försäkring, skuld, kostnader och dokument. Aktiva firmabilar syns i pixelvärlden."
      />

      <form
        onSubmit={onSubmit}
        className="mb-8 space-y-3 rounded-[var(--radius)] border border-border bg-surface p-5"
      >
        <h2 className="display text-xl font-semibold">Nytt fordon</h2>
        <Field label="Registreringsnummer">
          <TextInput value={reg} onChange={(e) => setReg(e.target.value)} />
        </Field>
        <Field label="Modell">
          <TextInput value={model} onChange={(e) => setModel(e.target.value)} />
        </Field>
        <Field label="Status">
          <SelectInput
            value={status}
            onChange={(e) => setStatus(e.target.value as VehicleStatus)}
          >
            <option value="aktiv">Aktiv</option>
            <option value="service">Service</option>
            <option value="avstalld">Avställd</option>
          </SelectInput>
        </Field>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <PrimaryButton type="submit">Spara fordon</PrimaryButton>
      </form>

      <ul className="divide-y divide-border rounded-[var(--radius)] border border-border bg-surface">
        {vehicles.length === 0 ? (
          <li className="px-4 py-6 text-sm text-ink-muted">
            Inga fordon — lägg till en bil så syns den i kontrollrummet.
          </li>
        ) : (
          vehicles.map((v) => {
            const due = nextDueHint(v);
            return (
              <li key={v.id}>
                <Link
                  href={`/fordon/${v.id}`}
                  className="flex flex-col gap-1 px-4 py-3 transition hover:bg-surface-muted/50 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-medium text-ink">{v.registrationNumber}</p>
                    <p className="text-sm text-ink-muted">
                      {v.model} · {v.status}
                      {v.financeRemaining && v.financeRemaining > 0
                        ? ` · skuld ${Math.round(v.financeRemaining).toLocaleString("sv-SE")} kr`
                        : ""}
                    </p>
                  </div>
                  {due ? (
                    <p className="text-xs text-ink-muted sm:text-right">
                      Nästa: {due}
                    </p>
                  ) : (
                    <p className="text-xs text-accent sm:text-right">Öppna bilkort →</p>
                  )}
                </Link>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}
