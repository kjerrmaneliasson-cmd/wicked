"use client";

import Image from "next/image";
import { useMemo, useState, type FormEvent } from "react";
import { EmployeeWageFields } from "@/components/employees/EmployeeWageFields";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  Field,
  PrimaryButton,
  SecondaryButton,
  TextInput,
} from "@/components/ui/FormField";
import { Money } from "@/components/ui/Money";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAppStore } from "@/data/store";
import { calcStaffCosts, calcStaffSetAsidePlan } from "@/lib/free-money";
import { formatPercent, formatSek } from "@/lib/format";

export default function EmployeesPage() {
  const { data, addEmployee, updateEmployee } = useAppStore();
  const rows = calcStaffCosts(data);
  const setAsidePlan = useMemo(() => calcStaffSetAsidePlan(data), [data]);
  const activeCount = data.employees.filter((e) => !e.archivedAt).length;
  const [name, setName] = useState("");
  const [hourlyWage, setHourlyWage] = useState("");
  const [billableRateExVat, setBillableRateExVat] = useState("");
  const [hoursWorked, setHoursWorked] = useState("");
  const [error, setError] = useState("");
  const [hoursMessage, setHoursMessage] = useState("");

  function resetPeriodHours() {
    const active = data.employees.filter((e) => !e.archivedAt);
    for (const e of active) {
      if (e.hoursWorked !== 0) updateEmployee(e.id, { hoursWorked: 0 });
    }
    setHoursMessage(
      `Nollställde periodtimmar för ${active.length} person${active.length === 1 ? "" : "er"}.`,
    );
  }

  function onAdd(e: FormEvent) {
    e.preventDefault();
    const wage = Number(hourlyWage.replace(",", "."));
    const rate = Number(billableRateExVat.replace(",", ".")) || 0;
    const hours = Number(hoursWorked.replace(",", "."));
    if (!name.trim()) {
      setError("Ange namn.");
      return;
    }
    if ([wage, hours, rate].some((n) => Number.isNaN(n) || n < 0)) {
      setError("Timlön, timpeng och timmar måste vara giltiga tal.");
      return;
    }
    addEmployee({
      name: name.trim(),
      hourlyWage: wage,
      billableRateExVat: rate,
      hoursWorked: hours,
    });
    setName("");
    setBillableRateExVat("");
    setError("");
  }

  return (
    <div>
      <PageHeader
        title="Personalen"
        description={`Översikt över ditt team. Kostnader: AG ${formatPercent(data.settings.employerFeePercent)}, semester ${formatPercent(data.settings.vacationProvisionPercent)}, skatt ${formatPercent(data.settings.employeeTaxPercent)}. Timmar = innevarande period och styr vad som ska läggas undan.`}
      />

      <section className="relative mb-6 min-h-[200px] overflow-hidden rounded-2xl border border-border md:min-h-[260px]">
        <Image
          src="/brand/personnel-hero.png"
          alt="Pixelkontor med teamet"
          fill
          priority
          className="object-cover object-center"
          sizes="(max-width: 768px) 100vw, 1200px"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        <p className="glass absolute bottom-3 left-3 rounded-full px-3 py-1.5 text-xs text-ink">
          {activeCount} anställda · syns i pixelvärlden
        </p>
      </section>

      {activeCount > 0 ? (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <SecondaryButton type="button" onClick={resetPeriodHours}>
            Nollställ periodtimmar
          </SecondaryButton>
          {hoursMessage ? (
            <p className="text-sm text-ink-muted" role="status">
              {hoursMessage}
            </p>
          ) : null}
        </div>
      ) : null}

      {activeCount > 0 ? (
        <section className="mb-6 rounded-[var(--radius)] border border-accent/30 bg-accent-soft/25 p-5">
          <h2 className="display text-xl font-semibold text-ink">
            Lägg undan varje månad
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Vid heltid ({setAsidePlan.monthHoursFullTime.toLocaleString("sv-SE")}{" "}
            tim/mån · 40 tim/vecka). Semester{" "}
            {formatPercent(setAsidePlan.vacationPercent)}, AG{" "}
            {formatPercent(setAsidePlan.employerFeePercent)}, skatt{" "}
            {formatPercent(setAsidePlan.employeeTaxPercent)}. Bara personer med
            timlön &gt; 0 ingår.
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[var(--radius)] border border-border bg-surface px-4 py-3">
              <p className="text-xs text-ink-muted">Semester totalt</p>
              <Money
                amount={setAsidePlan.monthlyFullTime.totals.vacation}
                size="lg"
              />
            </div>
            <div className="rounded-[var(--radius)] border border-border bg-surface px-4 py-3">
              <p className="text-xs text-ink-muted">AG-avgift totalt</p>
              <Money
                amount={setAsidePlan.monthlyFullTime.totals.employerFee}
                size="lg"
              />
            </div>
            <div className="rounded-[var(--radius)] border border-border bg-surface px-4 py-3">
              <p className="text-xs text-ink-muted">Personalskatt totalt</p>
              <Money
                amount={setAsidePlan.monthlyFullTime.totals.employeeTax}
                size="lg"
              />
            </div>
            <div className="rounded-[var(--radius)] border border-accent/40 bg-surface px-4 py-3">
              <p className="text-xs text-ink-muted">Att lägga undan / mån</p>
              <Money
                amount={setAsidePlan.monthlyFullTime.totals.setAside}
                size="lg"
              />
            </div>
          </div>

          <ul className="mt-4 divide-y divide-border overflow-hidden rounded-[var(--radius)] border border-border bg-surface">
            {setAsidePlan.monthlyFullTime.rows.map((r) => (
              <li
                key={r.employeeId}
                className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-medium text-ink">{r.name}</p>
                  <p className="text-xs text-ink-muted">
                    {r.takesWage
                      ? `${r.hours.toLocaleString("sv-SE")} tim/mån`
                      : "Tar inte ut lön — 0 kr att lägga undan"}
                  </p>
                </div>
                {r.takesWage ? (
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4 sm:text-right">
                    <div>
                      <p className="text-xs text-ink-muted">Semester</p>
                      <Money amount={r.vacation} size="sm" />
                    </div>
                    <div>
                      <p className="text-xs text-ink-muted">AG</p>
                      <Money amount={r.employerFee} size="sm" />
                    </div>
                    <div>
                      <p className="text-xs text-ink-muted">Skatt</p>
                      <Money amount={r.employeeTax} size="sm" />
                    </div>
                    <div>
                      <p className="text-xs text-ink-muted">Undan / mån</p>
                      <Money amount={r.setAside} size="sm" />
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-ink-muted">—</p>
                )}
              </li>
            ))}
          </ul>

          {setAsidePlan.period.totals.setAside > 0 ? (
            <p className="mt-3 text-xs text-ink-muted">
              Utifrån ifyllda periodtimmar just nu:{" "}
              <span className="font-medium text-ink">
                {formatSek(setAsidePlan.period.totals.setAside)}
              </span>{" "}
              totalt ({formatSek(setAsidePlan.period.totals.vacation)}{" "}
              semester).
            </p>
          ) : (
            <p className="mt-3 text-xs text-ink-muted">
              Fyll i periodtimmar per person nedan om du vill se exakt undanlägg
              för innevarande period också.
            </p>
          )}
        </section>
      ) : null}

      {rows.length === 0 ? (
        <EmptyState
          title="Inga anställda ännu"
          description="Lägg till personal så ser du bruttolön, avgifter och total kostnad."
        />
      ) : (
        <div className="overflow-hidden rounded-[var(--radius)] border border-border bg-surface">
          <ul className="divide-y divide-border">
            {rows.map(
              ({
                employee,
                gross,
                employerFee,
                vacation,
                total,
              }) => (
                <li key={employee.id} className="px-4 py-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div>
                      <p className="font-semibold text-ink">{employee.name}</p>
                      <p className="mt-1 text-sm text-ink-muted">
                        Timlön <Money amount={employee.hourlyWage} size="sm" /> ·
                        Timpeng{" "}
                        <Money
                          amount={employee.billableRateExVat || 0}
                          size="sm"
                        />{" "}
                        exkl. moms · {employee.hoursWorked} timmar
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                      <div>
                        <p className="text-ink-muted">Bruttolön</p>
                        <Money amount={gross} />
                      </div>
                      <div>
                        <p className="text-ink-muted">AG-avgift</p>
                        <Money amount={employerFee} />
                      </div>
                      <div>
                        <p className="text-ink-muted">Semester</p>
                        <Money amount={vacation} />
                      </div>
                      <div>
                        <p className="text-ink-muted">Total kostnad</p>
                        <Money amount={total} />
                      </div>
                    </div>
                  </div>
                  <EmployeeWageFields
                    key={`${employee.id}-${employee.hoursWorked}-${employee.hourlyWage}-${employee.billableRateExVat ?? 0}`}
                    employee={employee}
                    onSave={(patch) => updateEmployee(employee.id, patch)}
                  />
                </li>
              ),
            )}
          </ul>
        </div>
      )}

      <form
        onSubmit={onAdd}
        className="mt-6 max-w-xl space-y-3 rounded-[var(--radius)] border border-border bg-surface p-5"
      >
        <h2 className="display text-xl font-semibold">Lägg till anställd</h2>
        <Field label="Namn">
          <TextInput
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Timlön (kr)" hint="Vad ni betalar · 0 = tar inte ut lön">
            <TextInput
              value={hourlyWage}
              onChange={(e) => setHourlyWage(e.target.value)}
              placeholder="t.ex. 240 eller 0"
              required
            />
          </Field>
          <Field label="Timpeng exkl. moms" hint="Vad kunden betalar">
            <TextInput
              value={billableRateExVat}
              onChange={(e) => setBillableRateExVat(e.target.value)}
              placeholder="t.ex. 550"
            />
          </Field>
          <Field label="Arbetade timmar">
            <TextInput
              value={hoursWorked}
              onChange={(e) => setHoursWorked(e.target.value)}
              placeholder="t.ex. 160"
              required
            />
          </Field>
        </div>
        {error ? (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <PrimaryButton type="submit">Lägg till</PrimaryButton>
      </form>
    </div>
  );
}
