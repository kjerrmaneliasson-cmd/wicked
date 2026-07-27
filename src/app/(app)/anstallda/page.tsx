"use client";

import { useState, type FormEvent } from "react";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  Field,
  PrimaryButton,
  TextInput,
} from "@/components/ui/FormField";
import { Money } from "@/components/ui/Money";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAppStore } from "@/data/store";
import { calcStaffCosts } from "@/lib/free-money";
import { formatPercent } from "@/lib/format";

export default function EmployeesPage() {
  const { data, addEmployee, updateEmployee } = useAppStore();
  const rows = calcStaffCosts(data);
  const [name, setName] = useState("");
  const [hourlyWage, setHourlyWage] = useState("240");
  const [hoursWorked, setHoursWorked] = useState("160");
  const [error, setError] = useState("");

  function onAdd(e: FormEvent) {
    e.preventDefault();
    const wage = Number(hourlyWage.replace(",", "."));
    const hours = Number(hoursWorked.replace(",", "."));
    if (!name.trim()) {
      setError("Ange namn.");
      return;
    }
    if ([wage, hours].some((n) => Number.isNaN(n) || n < 0)) {
      setError("Timlön och timmar måste vara giltiga tal.");
      return;
    }
    addEmployee({ name: name.trim(), hourlyWage: wage, hoursWorked: hours });
    setName("");
    setError("");
  }

  return (
    <div>
      <PageHeader
        title="Personal"
        description={`Kostnader beräknas med dina satser: AG ${formatPercent(data.settings.employerFeePercent)}, semester ${formatPercent(data.settings.vacationProvisionPercent)}, skatt ${formatPercent(data.settings.employeeTaxPercent)}.`}
      />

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
                        Timlön <Money amount={employee.hourlyWage} size="sm" /> ·{" "}
                        {employee.hoursWorked} timmar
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
                  <div className="mt-3 grid max-w-md grid-cols-2 gap-2">
                    <Field label="Timmar den här perioden">
                      <TextInput
                        inputMode="decimal"
                        defaultValue={String(employee.hoursWorked)}
                        onBlur={(e) => {
                          const value = Number(e.target.value.replace(",", "."));
                          if (!Number.isNaN(value) && value >= 0) {
                            updateEmployee(employee.id, { hoursWorked: value });
                          }
                        }}
                      />
                    </Field>
                    <Field label="Timlön">
                      <TextInput
                        inputMode="decimal"
                        defaultValue={String(employee.hourlyWage)}
                        onBlur={(e) => {
                          const value = Number(e.target.value.replace(",", "."));
                          if (!Number.isNaN(value) && value >= 0) {
                            updateEmployee(employee.id, { hourlyWage: value });
                          }
                        }}
                      />
                    </Field>
                  </div>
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
        <div className="grid grid-cols-2 gap-3">
          <Field label="Timlön (kr)">
            <TextInput
              value={hourlyWage}
              onChange={(e) => setHourlyWage(e.target.value)}
              required
            />
          </Field>
          <Field label="Arbetade timmar">
            <TextInput
              value={hoursWorked}
              onChange={(e) => setHoursWorked(e.target.value)}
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
