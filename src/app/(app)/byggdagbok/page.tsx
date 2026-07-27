"use client";

import { FormEvent, useMemo, useState } from "react";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  Field,
  PrimaryButton,
  SecondaryButton,
  SelectInput,
  TextArea,
  TextInput,
} from "@/components/ui/FormField";
import { Money } from "@/components/ui/Money";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAppStore } from "@/data/store";
import { addDaysIso, formatDateSv, todayIso } from "@/lib/format";

function startOfWeek(iso: string) {
  const date = new Date(`${iso}T12:00:00`);
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  return date.toISOString().slice(0, 10);
}

export default function WorkDiaryPage() {
  const { data, addWorkLog } = useAppStore();
  const [date, setDate] = useState(todayIso());
  const [customerId, setCustomerId] = useState(data.customers[0]?.id ?? "");
  const [projectId, setProjectId] = useState(data.projects[0]?.id ?? "");
  const [startTime, setStartTime] = useState("07:30");
  const [endTime, setEndTime] = useState("16:00");
  const [breakMinutes, setBreakMinutes] = useState("30");
  const [billableHours, setBillableHours] = useState("8");
  const [mileageFee, setMileageFee] = useState("250");
  const [workDescription, setWorkDescription] = useState("");
  const [materials, setMaterials] = useState("");
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);

  const weekStart = startOfWeek(todayIso());
  const weekEnd = addDaysIso(weekStart, 6);

  const weekLogs = useMemo(
    () =>
      data.workLogs.filter(
        (log) =>
          !log.archivedAt && log.date >= weekStart && log.date <= weekEnd,
      ),
    [data.workLogs, weekStart, weekEnd],
  );

  const weekSummary = useMemo(() => {
    const totalHours = weekLogs.reduce((sum, l) => {
      const [sh, sm] = l.startTime.split(":").map(Number);
      const [eh, em] = l.endTime.split(":").map(Number);
      const hours = (eh * 60 + em - (sh * 60 + sm) - l.breakMinutes) / 60;
      return sum + hours;
    }, 0);
    const billable = weekLogs.reduce((sum, l) => sum + l.billableHours, 0);
    const mileage = weekLogs.reduce((sum, l) => sum + l.mileageFee, 0);
    const byProject = new Map<string, number>();
    for (const log of weekLogs) {
      const key = log.projectId ?? "okant";
      byProject.set(key, (byProject.get(key) ?? 0) + log.billableHours);
    }
    return { totalHours, billable, mileage, byProject };
  }, [weekLogs]);

  const projectName = (id?: string | null) =>
    data.projects.find((p) => p.id === id)?.name ?? "Okänt projekt";
  const customerName = (id?: string | null) =>
    data.customers.find((c) => c.id === id)?.name ?? "Kund";

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const breakMins = Number(breakMinutes.replace(",", "."));
    const billable = Number(billableHours.replace(",", "."));
    const mileage = Number(mileageFee.replace(",", "."));
    if (!workDescription.trim()) {
      setError("Beskriv vad som gjordes.");
      return;
    }
    if ([breakMins, billable, mileage].some((n) => Number.isNaN(n))) {
      setError("Kontrollera timmar och bilavgift.");
      return;
    }
    addWorkLog({
      date,
      customerId,
      projectId,
      startTime,
      endTime,
      breakMinutes: breakMins,
      billableHours: billable,
      mileageFee: mileage,
      workDescription: workDescription.trim(),
      materials: materials.trim(),
    });
    setWorkDescription("");
    setMaterials("");
    setShowForm(false);
    setError("");
  }

  return (
    <div>
      <PageHeader
        title="Byggdagbok"
        description="Samla dagens jobb så du enkelt kan fakturera veckan."
        action={
          <PrimaryButton type="button" onClick={() => setShowForm((v) => !v)}>
            {showForm ? "Dölj formulär" : "Ny dagspost"}
          </PrimaryButton>
        }
      />

      <section className="rounded-[var(--radius)] border border-border bg-surface p-5">
        <h2 className="display text-xl font-semibold">Den här veckan</h2>
        <p className="mt-1 text-sm text-ink-muted">
          {formatDateSv(weekStart)} – {formatDateSv(weekEnd)}
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div>
            <p className="text-sm text-ink-muted">Totala timmar</p>
            <p className="display text-2xl font-semibold tabular">
              {weekSummary.totalHours.toLocaleString("sv-SE", {
                maximumFractionDigits: 1,
              })}
            </p>
          </div>
          <div>
            <p className="text-sm text-ink-muted">Fakturerbara timmar</p>
            <p className="display text-2xl font-semibold tabular">
              {weekSummary.billable.toLocaleString("sv-SE", {
                maximumFractionDigits: 1,
              })}
            </p>
          </div>
          <div>
            <p className="text-sm text-ink-muted">Bilavgifter</p>
            <Money amount={weekSummary.mileage} size="lg" />
          </div>
        </div>
        <div className="mt-4">
          <p className="text-sm font-medium text-ink">Per projekt</p>
          <ul className="mt-2 space-y-1 text-sm text-ink-muted">
            {[...weekSummary.byProject.entries()].map(([id, hours]) => (
              <li key={id}>
                {projectName(id)}:{" "}
                {hours.toLocaleString("sv-SE", { maximumFractionDigits: 1 })}{" "}
                fakturerbara timmar
              </li>
            ))}
          </ul>
        </div>
      </section>

      {showForm ? (
        <form
          onSubmit={onSubmit}
          className="mt-6 max-w-2xl space-y-3 rounded-[var(--radius)] border border-border bg-surface p-5"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Datum">
              <TextInput
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </Field>
            <Field label="Kund">
              <SelectInput
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
              >
                {data.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </SelectInput>
            </Field>
          </div>
          <Field label="Projekt">
            <SelectInput
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
            >
              {data.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </SelectInput>
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Start">
              <TextInput
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
              />
            </Field>
            <Field label="Slut">
              <TextInput
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                required
              />
            </Field>
            <Field label="Rast (min)">
              <TextInput
                value={breakMinutes}
                onChange={(e) => setBreakMinutes(e.target.value)}
              />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Fakturerbara timmar">
              <TextInput
                value={billableHours}
                onChange={(e) => setBillableHours(e.target.value)}
              />
            </Field>
            <Field label="Bilavgift (kr)">
              <TextInput
                value={mileageFee}
                onChange={(e) => setMileageFee(e.target.value)}
              />
            </Field>
          </div>
          <Field label="Utfört arbete">
            <TextArea
              value={workDescription}
              onChange={(e) => setWorkDescription(e.target.value)}
              required
            />
          </Field>
          <Field label="Material">
            <TextArea
              value={materials}
              onChange={(e) => setMaterials(e.target.value)}
            />
          </Field>
          <div className="rounded-[var(--radius)] border border-dashed border-border bg-surface-muted/50 px-4 py-3 text-sm text-ink-muted">
            Bilder kan läggas till senare.
          </div>
          {error ? (
            <p className="text-sm text-danger" role="alert">
              {error}
            </p>
          ) : null}
          <div className="flex gap-2">
            <PrimaryButton type="submit">Spara dagspost</PrimaryButton>
            <SecondaryButton type="button" onClick={() => setShowForm(false)}>
              Avbryt
            </SecondaryButton>
          </div>
        </form>
      ) : null}

      <section className="mt-8">
        <h2 className="display text-xl font-semibold">Senaste poster</h2>
        {data.workLogs.filter((l) => !l.archivedAt).length === 0 ? (
          <div className="mt-3">
            <EmptyState
              title="Ingen dagbok ännu"
              description="Lägg till dagens jobb så blir veckofaktureringen enklare."
              action={
                <PrimaryButton type="button" onClick={() => setShowForm(true)}>
                  Skapa första posten
                </PrimaryButton>
              }
            />
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-border rounded-[var(--radius)] border border-border bg-surface">
            {data.workLogs
              .filter((l) => !l.archivedAt)
              .map((log) => (
                <li key={log.id} className="px-4 py-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:justify-between">
                    <div>
                      <p className="font-semibold text-ink">
                        {formatDateSv(log.date)} · {customerName(log.customerId)}
                      </p>
                      <p className="text-sm text-ink-muted">
                        {projectName(log.projectId)} · {log.startTime}–
                        {log.endTime} · rast {log.breakMinutes} min
                      </p>
                      <p className="mt-2 text-sm text-ink">{log.workDescription}</p>
                      {log.materials ? (
                        <p className="mt-1 text-sm text-ink-muted">
                          Material: {log.materials}
                        </p>
                      ) : null}
                    </div>
                    <div className="text-sm text-ink-muted sm:text-right">
                      <p>{log.billableHours} fakturerbara tim</p>
                      <Money amount={log.mileageFee} size="sm" />
                    </div>
                  </div>
                </li>
              ))}
          </ul>
        )}
      </section>
    </div>
  );
}
