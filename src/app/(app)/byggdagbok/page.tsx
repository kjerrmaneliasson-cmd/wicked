"use client";

import { useMemo, useState, type FormEvent } from "react";
import { WorkLogEditForm } from "@/components/diary/WorkLogEditForm";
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
import { useVatView } from "@/components/vat/VatViewProvider";
import { useAppStore } from "@/data/store";
import { printByggdagbok } from "@/lib/byggdagbok-print";
import { addDaysIso, formatDateSv, todayIso } from "@/lib/format";
import { displayFromExVat } from "@/lib/vat-view";
import { calcHoursFromTimeRange, formatHoursSv } from "@/lib/work-hours";

function startOfWeek(iso: string) {
  const date = new Date(`${iso}T12:00:00`);
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  return date.toISOString().slice(0, 10);
}

export default function WorkDiaryPage() {
  const { data, addWorkLog, updateWorkLog, addCustomer, addProject } =
    useAppStore();
  const [date, setDate] = useState(todayIso());
  const [customerId, setCustomerId] = useState(data.customers[0]?.id ?? "");
  const [newCustomerName, setNewCustomerName] = useState("");
  const [projectId, setProjectId] = useState(data.projects[0]?.id ?? "");
  const [newProjectName, setNewProjectName] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [breakMinutes, setBreakMinutes] = useState("");
  const [employeeId, setEmployeeId] = useState(data.employees[0]?.id ?? "");
  const [hourlyRateExVat, setHourlyRateExVat] = useState(() => {
    const first = data.employees[0];
    return first?.billableRateExVat
      ? String(first.billableRateExVat).replace(".", ",")
      : "";
  });
  const [billableHours, setBillableHours] = useState("");
  const [mileageFee, setMileageFee] = useState("");
  const [materialsCostExVat, setMaterialsCostExVat] = useState("");
  const [workDescription, setWorkDescription] = useState("");
  const [materials, setMaterials] = useState("");
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [openGroupKey, setOpenGroupKey] = useState<string | null>(null);
  const [creatingInGroupKey, setCreatingInGroupKey] = useState<string | null>(
    null,
  );
  const { vatView, vatLabel } = useVatView();
  const vatRate = data.settings.vatRatePercent || 25;

  const activeEmployees = data.employees.filter((e) => !e.archivedAt);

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
    const laborExVat = weekLogs.reduce(
      (sum, l) => sum + l.billableHours * (l.hourlyRateExVat || 0),
      0,
    );
    const materialsExVat = weekLogs.reduce(
      (sum, l) => sum + (l.materialsCostExVat || 0),
      0,
    );
    const byProject = new Map<string, number>();
    for (const log of weekLogs) {
      const key = log.projectId ?? "okant";
      byProject.set(key, (byProject.get(key) ?? 0) + log.billableHours);
    }
    const totalExVat = laborExVat + materialsExVat + mileage;
    return {
      totalHours,
      billable,
      mileage,
      laborExVat,
      materialsExVat,
      totalExVat,
      byProject,
    };
  }, [weekLogs]);

  const projectName = (id?: string | null) =>
    data.projects.find((p) => p.id === id)?.name ?? "Okänt projekt";
  const customerName = (id?: string | null) =>
    data.customers.find((c) => c.id === id)?.name ?? "Kund";
  const employeeName = (id?: string | null) =>
    data.employees.find((e) => e.id === id)?.name ?? null;

  /** Poster med samma kund + projekt samlas i en rad. */
  const diaryGroups = useMemo(() => {
    const active = data.workLogs.filter((l) => !l.archivedAt);
    const map = new Map<
      string,
      {
        key: string;
        customerId: string | null;
        projectId: string | null;
        logs: typeof active;
      }
    >();

    for (const log of active) {
      const customerId = log.customerId ?? null;
      const projectId = log.projectId ?? null;
      const key = `${customerId ?? "no-customer"}::${projectId ?? "no-project"}`;
      const group = map.get(key) ?? {
        key,
        customerId,
        projectId,
        logs: [],
      };
      group.logs.push(log);
      map.set(key, group);
    }

    return [...map.values()]
      .map((group) => {
        const logs = [...group.logs].sort((a, b) => {
          const byDate = b.date.localeCompare(a.date);
          return byDate !== 0 ? byDate : b.id.localeCompare(a.id);
        });
        const billableHours = logs.reduce(
          (sum, l) => sum + (l.billableHours || 0),
          0,
        );
        const laborExVat = logs.reduce(
          (sum, l) =>
            sum + (l.billableHours || 0) * (l.hourlyRateExVat || 0),
          0,
        );
        const materialsExVat = logs.reduce(
          (sum, l) => sum + (l.materialsCostExVat || 0),
          0,
        );
        const mileageFee = logs.reduce(
          (sum, l) => sum + (l.mileageFee || 0),
          0,
        );
        const dateFrom = logs[logs.length - 1]?.date ?? "";
        const dateTo = logs[0]?.date ?? "";
        return {
          ...group,
          logs,
          billableHours,
          laborExVat,
          materialsExVat,
          mileageFee,
          dateFrom,
          dateTo,
        };
      })
      .sort((a, b) => b.dateTo.localeCompare(a.dateTo));
  }, [data.workLogs]);

  function applyEmployeeRate(nextEmployeeId: string) {
    setEmployeeId(nextEmployeeId);
    const emp = data.employees.find((e) => e.id === nextEmployeeId);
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
    setBillableHours(formatHoursSv(hours));
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const breakMins = Number(breakMinutes.replace(",", ".")) || 0;
    const billable = Number(billableHours.replace(",", "."));
    const rate = Number(hourlyRateExVat.replace(",", "."));
    const mileage = Number(mileageFee.replace(",", ".")) || 0;
    const materialsCost = Number(materialsCostExVat.replace(",", ".")) || 0;

    let resolvedCustomerId: string | null = customerId || null;
    if (!resolvedCustomerId) {
      if (!newCustomerName.trim()) {
        setError("Ange kund för dagen.");
        return;
      }
      resolvedCustomerId = addCustomer(newCustomerName.trim());
      setCustomerId(resolvedCustomerId);
    }

    let resolvedProjectId: string | null = projectId || null;
    if (!resolvedProjectId && newProjectName.trim()) {
      resolvedProjectId = addProject(newProjectName.trim(), resolvedCustomerId);
      setProjectId(resolvedProjectId);
    }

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
    if (Number.isNaN(materialsCost) || materialsCost < 0) {
      setError("Ange materialkostnad exklusive moms.");
      return;
    }
    addWorkLog({
      date,
      customerId: resolvedCustomerId,
      projectId: resolvedProjectId,
      employeeId: employeeId || null,
      startTime,
      endTime,
      breakMinutes: breakMins,
      billableHours: billable,
      hourlyRateExVat: rate,
      mileageFee: mileage,
      workDescription: workDescription.trim(),
      materials: materials.trim(),
      materialsCostExVat: materialsCost,
    });
    setWorkDescription("");
    setMaterials("");
    setMaterialsCostExVat("");
    setNewCustomerName("");
    setNewProjectName("");
    setStartTime("");
    setEndTime("");
    setBreakMinutes("");
    setBillableHours("");
    setShowForm(false);
    setError("");
  }

  const laborPreview =
    Number(billableHours.replace(",", ".")) *
      Number(hourlyRateExVat.replace(",", ".")) || 0;
  const displayAmount = (exVat: number) =>
    displayFromExVat(exVat, vatView, vatRate);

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
        <div>
          <h2 className="display text-xl font-semibold">Den här veckan</h2>
          <p className="mt-1 text-sm text-ink-muted">
            {formatDateSv(weekStart)} – {formatDateSv(weekEnd)}
          </p>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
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
            <p className="text-sm text-ink-muted">Arbete {vatLabel}</p>
            <Money amount={displayAmount(weekSummary.laborExVat)} size="lg" />
          </div>
          <div>
            <p className="text-sm text-ink-muted">Material {vatLabel}</p>
            <Money
              amount={displayAmount(weekSummary.materialsExVat)}
              size="lg"
            />
          </div>
          <div>
            <p className="text-sm text-ink-muted">Bilavgifter {vatLabel}</p>
            <Money amount={displayAmount(weekSummary.mileage)} size="lg" />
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
        <div className="mt-6 border-t border-border pt-5">
          <div className="max-w-sm rounded-[var(--radius)] border border-accent/30 bg-accent-soft/50 px-4 py-4">
            <p className="text-sm font-medium text-accent">
              Totalt att fakturera {vatLabel}
            </p>
            <div className="mt-1">
              <Money amount={displayAmount(weekSummary.totalExVat)} size="xl" />
            </div>
            <p className="mt-2 text-xs text-ink-muted">
              Arbete + material + bil
            </p>
          </div>
        </div>
      </section>

      {showForm ? (
        <form
          onSubmit={onSubmit}
          className="mt-6 max-w-2xl space-y-3 rounded-[var(--radius)] border border-border bg-surface p-5"
        >
          <Field label="Datum">
            <TextInput
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </Field>
          {data.customers.length > 0 ? (
            <Field label="Kund">
              <SelectInput
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
              >
                <option value="">Välj kund…</option>
                {data.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </SelectInput>
            </Field>
          ) : null}
          {!customerId ? (
            <Field
              label={data.customers.length > 0 ? "Eller ny kund" : "Kund"}
            >
              <TextInput
                value={newCustomerName}
                onChange={(e) => setNewCustomerName(e.target.value)}
                placeholder="t.ex. Villa Andersson"
              />
            </Field>
          ) : null}
          {data.projects.length > 0 ? (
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
          ) : null}
          {!projectId ? (
            <Field
              label={
                data.projects.length > 0 ? "Eller nytt projekt" : "Projekt (valfritt)"
              }
            >
              <TextInput
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                placeholder="t.ex. Kök & tillbyggnad"
              />
            </Field>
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
          {activeEmployees.length > 0 ? (
            <Field label="Vem jobbade (gubbe)">
              <SelectInput
                value={employeeId}
                onChange={(e) => applyEmployeeRate(e.target.value)}
              >
                <option value="">Välj person…</option>
                {activeEmployees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                    {e.billableRateExVat > 0
                      ? ` · ${e.billableRateExVat} kr/tim exkl. moms`
                      : ""}
                  </option>
                ))}
              </SelectInput>
            </Field>
          ) : (
            <p className="rounded-[var(--radius)] border border-dashed border-border bg-surface-muted/50 px-3 py-2 text-sm text-ink-muted">
              Lägg till personal under Personal så kan du välja gubbe och
              spara standardtimpeng.
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-3">
            <Field
              label="Fakturerbara timmar"
              hint="Räknas från tid/rast — kan justeras eller fyllas i utan tid"
            >
              <TextInput
                inputMode="decimal"
                value={billableHours}
                onChange={(e) => setBillableHours(e.target.value)}
                placeholder="t.ex. 6"
                required
              />
            </Field>
            <Field
              label="Timpeng exkl. moms (kr)"
              hint="Vad kunden betalar per timme"
            >
              <TextInput
                inputMode="decimal"
                value={hourlyRateExVat}
                onChange={(e) => setHourlyRateExVat(e.target.value)}
                placeholder="t.ex. 550"
                required
              />
            </Field>
            <Field label="Bil / resa exkl. moms (kr)">
              <TextInput
                inputMode="decimal"
                value={mileageFee}
                onChange={(e) => setMileageFee(e.target.value)}
                placeholder="t.ex. 400"
              />
            </Field>
          </div>
          {laborPreview > 0 ? (
            <p className="text-sm text-ink-muted">
              Arbete den här posten:{" "}
              <span className="font-medium text-ink">
                <Money amount={displayAmount(laborPreview)} size="sm" />
              </span>{" "}
              {vatLabel}
            </p>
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
        <p className="mt-1 text-sm text-ink-muted">
          Samma kund och projekt samlas. Öppna för detaljer eller skriv ut
          dagboken till kund.
        </p>
        {diaryGroups.length === 0 ? (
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
            {diaryGroups.map((group) => {
              const isOpen = openGroupKey === group.key;
              const dateLabel =
                group.dateFrom === group.dateTo
                  ? formatDateSv(group.dateTo)
                  : `${formatDateSv(group.dateFrom)} – ${formatDateSv(group.dateTo)}`;
              return (
                <li key={group.key} className="px-4 py-3">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        if (isOpen) {
                          setOpenGroupKey(null);
                          setEditingId(null);
                          setCreatingInGroupKey(null);
                        } else {
                          setOpenGroupKey(group.key);
                        }
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="font-semibold text-ink">
                        {customerName(group.customerId)}
                        {" · "}
                        {projectName(group.projectId)}
                      </p>
                      <p className="mt-0.5 text-sm text-ink-muted">
                        {dateLabel}
                        {" · "}
                        {group.logs.length}{" "}
                        {group.logs.length === 1 ? "post" : "poster"}
                        {" · "}
                        {group.billableHours.toLocaleString("sv-SE")} tim
                      </p>
                    </button>
                    <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                      <p className="text-sm font-medium text-ink tabular">
                        <Money
                          amount={displayAmount(
                            group.laborExVat +
                              group.materialsExVat +
                              group.mileageFee,
                          )}
                          size="sm"
                        />
                      </p>
                      <SecondaryButton
                        type="button"
                        onClick={() => {
                          setOpenGroupKey(group.key);
                          setEditingId(null);
                          setCreatingInGroupKey(group.key);
                          setShowForm(false);
                        }}
                      >
                        Ny dagpost
                      </SecondaryButton>
                      <SecondaryButton
                        type="button"
                        onClick={() => {
                          const project = data.projects.find(
                            (p) => p.id === group.projectId,
                          );
                          printByggdagbok({
                            organizationName: data.organization.name,
                            organizationNumber:
                              data.organization.organizationNumber,
                            customerName: customerName(group.customerId),
                            projectName: projectName(group.projectId),
                            projectAddress: project?.address,
                            logs: group.logs,
                          });
                        }}
                      >
                        Skriv ut
                      </SecondaryButton>
                      <SecondaryButton
                        type="button"
                        onClick={() => {
                          if (isOpen) {
                            setOpenGroupKey(null);
                            setEditingId(null);
                            setCreatingInGroupKey(null);
                          } else {
                            setOpenGroupKey(group.key);
                          }
                        }}
                      >
                        {isOpen ? "Stäng" : "Öppna"}
                      </SecondaryButton>
                    </div>
                  </div>

                  {isOpen ? (
                    <div className="mt-3 border-t border-border pt-3">
                      <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted">
                        <span>
                          Arbete{" "}
                          <Money
                            amount={displayAmount(group.laborExVat)}
                            size="sm"
                          />{" "}
                          {vatLabel}
                        </span>
                        {group.materialsExVat > 0 ? (
                          <span>
                            Material{" "}
                            <Money
                              amount={displayAmount(group.materialsExVat)}
                              size="sm"
                            />{" "}
                            {vatLabel}
                          </span>
                        ) : null}
                        {group.mileageFee > 0 ? (
                          <span>
                            Bil{" "}
                            <Money
                              amount={displayAmount(group.mileageFee)}
                              size="sm"
                            />{" "}
                            {vatLabel}
                          </span>
                        ) : null}
                      </div>

                      {creatingInGroupKey === group.key ? (
                        <WorkLogEditForm
                          data={data}
                          lockCustomerProject
                          defaults={{
                            customerId: group.customerId,
                            projectId: group.projectId,
                            employeeId: employeeId || null,
                          }}
                          onCancel={() => setCreatingInGroupKey(null)}
                          onSave={(fields) => {
                            addWorkLog(fields);
                            setCreatingInGroupKey(null);
                          }}
                        />
                      ) : null}

                      <ul className="divide-y divide-border">
                        {group.logs.map((log) => {
                          const isEditing = editingId === log.id;
                          return (
                            <li key={log.id} className="py-3 first:pt-0">
                              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-medium text-ink">
                                    {formatDateSv(log.date)}
                                    {employeeName(log.employeeId)
                                      ? ` · ${employeeName(log.employeeId)}`
                                      : ""}
                                    {" · "}
                                    {log.startTime}–{log.endTime}
                                    {" · rast "}
                                    {log.breakMinutes} min
                                  </p>
                                  {!isEditing ? (
                                    <>
                                      <p className="mt-1 text-sm text-ink">
                                        {log.workDescription}
                                      </p>
                                      {log.materialsCostExVat > 0 ||
                                      log.materials ? (
                                        <p className="mt-1 text-sm text-ink-muted">
                                          Material
                                          {log.materialsCostExVat > 0 ? (
                                            <>
                                              :{" "}
                                              <Money
                                                amount={displayAmount(
                                                  log.materialsCostExVat,
                                                )}
                                                size="sm"
                                              />{" "}
                                              {vatLabel}
                                            </>
                                          ) : null}
                                          {log.materials
                                            ? `${log.materialsCostExVat > 0 ? " · " : ": "}${log.materials}`
                                            : null}
                                        </p>
                                      ) : null}
                                    </>
                                  ) : null}
                                </div>
                                <div className="flex shrink-0 flex-col items-stretch gap-2 sm:items-end">
                                  {!isEditing ? (
                                    <>
                                      <p className="text-sm text-ink-muted sm:text-right">
                                        {log.billableHours} tim ·{" "}
                                        {displayAmount(
                                          log.hourlyRateExVat || 0,
                                        ).toLocaleString("sv-SE")}{" "}
                                        kr/tim
                                      </p>
                                      <SecondaryButton
                                        type="button"
                                        onClick={() => {
                                          setCreatingInGroupKey(null);
                                          setEditingId(log.id);
                                        }}
                                      >
                                        Ändra
                                      </SecondaryButton>
                                    </>
                                  ) : (
                                    <SecondaryButton
                                      type="button"
                                      onClick={() => setEditingId(null)}
                                    >
                                      Stäng
                                    </SecondaryButton>
                                  )}
                                </div>
                              </div>
                              {isEditing ? (
                                <WorkLogEditForm
                                  log={log}
                                  data={data}
                                  onCancel={() => setEditingId(null)}
                                  onSave={(patch) => {
                                    updateWorkLog(log.id, patch);
                                    setEditingId(null);
                                  }}
                                />
                              ) : null}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
