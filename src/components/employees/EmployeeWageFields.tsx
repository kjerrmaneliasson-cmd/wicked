"use client";

import { useState } from "react";
import { Field, TextInput } from "@/components/ui/FormField";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { Employee } from "@/types";

function parseNonNeg(raw: string): number | null {
  const value = Number(raw.replace(",", ".").trim() || "0");
  if (Number.isNaN(value) || value < 0) return null;
  return value;
}

export function EmployeeWageFields({
  employee,
  onSave,
}: {
  employee: Employee;
  onSave: (patch: Partial<Employee>) => void;
}) {
  const [hours, setHours] = useState(String(employee.hoursWorked));
  const [wage, setWage] = useState(String(employee.hourlyWage));
  const [rate, setRate] = useState(String(employee.billableRateExVat || 0));

  const takesWage = employee.hourlyWage > 0;

  return (
    <div className="mt-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {takesWage ? (
          <StatusBadge label="Tar ut lön" tone="ok" />
        ) : (
          <StatusBadge label="Tar inte ut lön" tone="neutral" />
        )}
        <p className="text-xs text-ink-muted">
          Timlön 0 kr = ingen lönekostnad i hypotesen. Timmar = den här
          perioden (påverkar lön + AG/skatt/semester i fria pengar och
          Överlevnad).
        </p>
      </div>
      <div className="grid max-w-xl grid-cols-1 gap-2 sm:grid-cols-3">
        <Field label="Timmar den här perioden">
          <TextInput
            inputMode="decimal"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
            onBlur={() => {
              const value = parseNonNeg(hours);
              if (value == null) return;
              setHours(String(value));
              onSave({ hoursWorked: value });
            }}
          />
        </Field>
        <Field label="Timlön (kostnad)" hint="0 = tar inte ut lön">
          <TextInput
            inputMode="decimal"
            value={wage}
            onChange={(e) => setWage(e.target.value)}
            onBlur={() => {
              const value = parseNonNeg(wage);
              if (value == null) return;
              setWage(String(value));
              onSave({ hourlyWage: value });
            }}
          />
        </Field>
        <Field label="Timpeng exkl. moms" hint="Mot kund / dagbok">
          <TextInput
            inputMode="decimal"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
            onBlur={() => {
              const value = parseNonNeg(rate);
              if (value == null) return;
              setRate(String(value));
              onSave({ billableRateExVat: value });
            }}
          />
        </Field>
      </div>
    </div>
  );
}
