"use client";

import { useState, type FormEvent } from "react";
import {
  Field,
  PrimaryButton,
  SecondaryButton,
  SelectInput,
  TextArea,
  TextInput,
} from "@/components/ui/FormField";
import { Money } from "@/components/ui/Money";
import { todayIso } from "@/lib/format";
import { calcHoursFromTimeRange, formatHoursSv } from "@/lib/work-hours";
import type { AppData, WorkLog } from "@/types";

type WorkLogFields = Omit<WorkLog, "id" | "organizationId" | "archivedAt">;

type Props = {
  data: AppData;
  onSave: (fields: WorkLogFields) => void;
  onCancel: () => void;
  /** Befintlig post att redigera. Utelämnas vid ny post. */
  log?: WorkLog;
  /** Förifyllda fält vid ny post (t.ex. från kund/projekt-grupp). */
  defaults?: Partial<
    Pick<WorkLog, "customerId" | "projectId" | "employeeId" | "hourlyRateExVat">
  >;
  /** Lås kund/projekt (t.ex. när man skapar inne i en grupp). */
  lockCustomerProject?: boolean;
};

export function WorkLogEditForm({
  log,
  defaults,
  data,
  onSave,
  onCancel,
  lockCustomerProject = false,
}: Props) {
  const isCreate = !log;
  const activeEmployees = data.employees.filter((e) => !e.archivedAt);
  const defaultEmployeeId =
    defaults?.employeeId ?? data.employees.find((e) => !e.archivedAt)?.id ?? "";
  const defaultRate =
    defaults?.hourlyRateExVat ??
    data.employees.find((e) => e.id === defaultEmployeeId)?.billableRateExVat ??
    0;

  const [date, setDate] = useState(log?.date ?? todayIso());
  const [customerId, setCustomerId] = useState(
    log?.customerId ?? defaults?.customerId ?? "",
  );
  const [projectId, setProjectId] = useState(
    log?.projectId ?? defaults?.projectId ?? "",
  );
  const [employeeId, setEmployeeId] = useState(
    log?.employeeId ?? defaultEmployeeId,
  );
  const [startTime, setStartTime] = useState(log?.startTime ?? "");
  const [endTime, setEndTime] = useState(log?.endTime ?? "");
  const [breakMinutes, setBreakMinutes] = useState(
    log ? String(log.breakMinutes) : "",
  );
  const [billableHours, setBillableHours] = useState(
    log ? String(log.billableHours).replace(".", ",") : "",
  );
  const initialHourlyRate = log?.hourlyRateExVat ?? defaultRate ?? 0;
  const [hourlyRateExVat, setHourlyRateExVat] = useState(
    String(initialHourlyRate).replace(".", ","),
  );
  const [mileageFee, setMileageFee] = useState(
    log ? String(log.mileageFee || 0).replace(".", ",") : "",
  );
  const [materialsCostExVat, setMaterialsCostExVat] = useState(
    log ? String(log.materialsCostExVat || 0).replace(".", ",") : "",
  );
  const [workDescription, setWorkDescription] = useState(
    log?.workDescription ?? "",
  );
  const [materials, setMaterials] = useState(log?.materials || "");
  const [error, setError] = useState("");

  const laborPreview =
    (Number(billableHours.replace(",", ".")) || 0) *
    (Number(hourlyRateExVat.replace(",", ".")) || 0);
  const materialsCost = Number(materialsCostExVat.replace(",", ".")) || 0;
  const vatFactor = 1 + (data.settings.vatRatePercent || 25) / 100;
  const withVat = (exVat: number) =>
    Math.round(exVat * vatFactor * 100) / 100;

  function applyEmployeeRate(nextId: string) {
    setEmployeeId(nextId);
    const emp = data.employees.find((e) => e.id === nextId);
    if (emp && emp.billableRateExVat > 0) {
      setHourlyRateExVat(String(emp.billableRateExVat).replace(".", ","));
    }
  }

  function syncBillableFromTime(
    nextStart: string,
    nextEnd: string,
    nextBreak: string,
  ) {
    const hours = calcHoursFromTimeRange(nextStart, nextEnd, nextBreak);
    if (hours == null) return;
    // Tid/rast räknar om; användaren kan fortfarande justera fältet efteråt
    setBillableHours(formatHoursSv(hours));
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const breakMins = Number(breakMinutes.replace(",", ".")) || 0;
    const billable = Number(billableHours.replace(",", "."));
    const rate = Number(hourlyRateExVat.replace(",", "."));
    const mileage = Number(mileageFee.replace(",", ".")) || 0;
    const materialsCostValue =
      Number(materialsCostExVat.replace(",", ".")) || 0;

    if (!workDescription.trim()) {
      setError("Beskriv vad som gjordes.");
      return;
    }
    if (Number.isNaN(billable) || billable < 0) {
      setError("Ange fakturerbara timmar.");
      return;
    }
    if (Number.isNaN(rate) || rate < 0) {
      setError("Ange timpeng exklusive moms.");
      return;
    }
    if (Number.isNaN(materialsCostValue) || materialsCostValue < 0) {
      setError("Ange materialkostnad exklusive moms.");
      return;
    }

    onSave({
      date,
      customerId: customerId || null,
      projectId: projectId || null,
      employeeId: employeeId || null,
      startTime,
      endTime,
      breakMinutes: breakMins,
      billableHours: billable,
      hourlyRateExVat: rate,
      mileageFee: mileage,
      workDescription: workDescription.trim(),
      materials: materials.trim(),
      materialsCostExVat: materialsCostValue,
    });
  }

  const customerLabel =
    data.customers.find((c) => c.id === customerId)?.name ?? "Kund";
  const projectLabel =
    data.projects.find((p) => p.id === projectId)?.name ?? "Projekt";

  return (
    <form
      onSubmit={onSubmit}
      className="mt-3 space-y-3 rounded-[var(--radius)] border border-accent/25 bg-accent-soft/20 p-4"
    >
      <p className="text-sm font-medium text-ink">
        {isCreate ? "Ny dagspost" : "Ändra dagspost"}
      </p>
      {lockCustomerProject ? (
        <p className="text-sm text-ink-muted">
          {customerLabel} · {projectLabel}
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Datum">
          <TextInput
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </Field>
        {!lockCustomerProject ? (
          <Field label="Kund">
            <SelectInput
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
            >
              <option value="">Ingen kund</option>
              {data.customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </SelectInput>
          </Field>
        ) : (
          <Field label="Vem jobbade (gubbe)">
            <SelectInput
              value={employeeId}
              onChange={(e) => applyEmployeeRate(e.target.value)}
            >
              <option value="">Ingen vald</option>
              {activeEmployees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </SelectInput>
          </Field>
        )}
      </div>

      {!lockCustomerProject ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Projekt">
            <SelectInput
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
            >
              <option value="">Inget projekt</option>
              {data.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </SelectInput>
          </Field>
          <Field label="Vem jobbade (gubbe)">
            <SelectInput
              value={employeeId}
              onChange={(e) => applyEmployeeRate(e.target.value)}
            >
              <option value="">Ingen vald</option>
              {activeEmployees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </SelectInput>
          </Field>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Start" hint="Valfritt">
          <TextInput
            type="time"
            value={startTime}
            onChange={(e) => {
              const v = e.target.value;
              setStartTime(v);
              syncBillableFromTime(v, endTime, breakMinutes);
            }}
          />
        </Field>
        <Field label="Slut" hint="Valfritt">
          <TextInput
            type="time"
            value={endTime}
            onChange={(e) => {
              const v = e.target.value;
              setEndTime(v);
              syncBillableFromTime(startTime, v, breakMinutes);
            }}
          />
        </Field>
        <Field label="Rast (min)">
          <TextInput
            value={breakMinutes}
            onChange={(e) => {
              const v = e.target.value;
              setBreakMinutes(v);
              syncBillableFromTime(startTime, endTime, v);
            }}
          />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field
          label="Fakturerbara timmar"
          hint="Räknas från tid/rast — kan justeras eller fyllas i utan tid"
        >
          <TextInput
            inputMode="decimal"
            value={billableHours}
            onChange={(e) => setBillableHours(e.target.value)}
            required
          />
        </Field>
        <Field label="Timpeng exkl. moms (kr)">
          <TextInput
            inputMode="decimal"
            value={hourlyRateExVat}
            onChange={(e) => setHourlyRateExVat(e.target.value)}
            required
          />
        </Field>
        <Field label="Bil / resa exkl. moms (kr)">
          <TextInput
            inputMode="decimal"
            value={mileageFee}
            onChange={(e) => setMileageFee(e.target.value)}
          />
        </Field>
      </div>
      {laborPreview > 0 ||
      materialsCost > 0 ||
      Number(mileageFee.replace(",", ".")) > 0 ? (
        <div className="space-y-1 text-sm text-ink-muted">
          {laborPreview > 0 ? (
            <p>
              Arbete: <Money amount={laborPreview} size="sm" /> exkl. moms ·{" "}
              <Money amount={withVat(laborPreview)} size="sm" /> inkl. moms
            </p>
          ) : null}
          {materialsCost > 0 ? (
            <p>
              Material: <Money amount={materialsCost} size="sm" /> exkl. moms ·{" "}
              <Money amount={withVat(materialsCost)} size="sm" /> inkl. moms
            </p>
          ) : null}
          {Number(mileageFee.replace(",", ".")) > 0 ? (
            <p>
              Bil:{" "}
              <Money
                amount={Number(mileageFee.replace(",", ".")) || 0}
                size="sm"
              />{" "}
              exkl. moms ·{" "}
              <Money
                amount={withVat(Number(mileageFee.replace(",", ".")) || 0)}
                size="sm"
              />{" "}
              inkl. moms
            </p>
          ) : null}
        </div>
      ) : null}
      <Field label="Utfört arbete">
        <TextArea
          value={workDescription}
          onChange={(e) => setWorkDescription(e.target.value)}
          required
        />
      </Field>
      <Field
        label="Materialkostnad exkl. moms (kr)"
        hint="Vad kunden faktureras för material"
      >
        <TextInput
          inputMode="decimal"
          value={materialsCostExVat}
          onChange={(e) => setMaterialsCostExVat(e.target.value)}
          placeholder="t.ex. 2500"
        />
      </Field>
      <Field label="Material (beskrivning)">
        <TextArea
          value={materials}
          onChange={(e) => setMaterials(e.target.value)}
          placeholder="t.ex. stolpar, skruvar, mängder"
        />
      </Field>
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <PrimaryButton type="submit">
          {isCreate ? "Spara dagspost" : "Spara ändringar"}
        </PrimaryButton>
        <SecondaryButton type="button" onClick={onCancel}>
          Avbryt
        </SecondaryButton>
      </div>
    </form>
  );
}
