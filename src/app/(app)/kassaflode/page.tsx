"use client";

import { FormEvent, useMemo, useState } from "react";
import { ForecastDisclaimer } from "@/components/ui/ForecastDisclaimer";
import {
  Field,
  PrimaryButton,
  SelectInput,
  TextInput,
} from "@/components/ui/FormField";
import { Money } from "@/components/ui/Money";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAppStore } from "@/data/store";
import { cashflowTypeLabel, scenarioLabel } from "@/lib/copy";
import { buildDailyForecast } from "@/lib/forecast";
import { addDaysIso, formatDateSv, todayIso } from "@/lib/format";
import type { CashflowEventType, CashflowScenario } from "@/types";

export default function CashflowPage() {
  const { data, addCashflowEvent } = useAppStore();
  const [scenario, setScenario] = useState<CashflowScenario>("forvantat");
  const [date, setDate] = useState(addDaysIso(todayIso(), 7));
  const [type, setType] = useState<CashflowEventType>("manuell");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");

  const forecast = useMemo(
    () => buildDailyForecast(data, scenario, 90),
    [data, scenario],
  );

  const milestones = [30, 60, 90].map((days) => ({
    days,
    balance: forecast[days]?.balance ?? data.settings.bankBalance,
  }));

  const upcoming = useMemo(
    () =>
      [...data.cashflowEvents]
        .filter((e) => !e.archivedAt && e.date >= todayIso())
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 20),
    [data.cashflowEvents],
  );

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const value = Number(amount.replace(",", "."));
    if (!description.trim()) {
      setError("Ange en beskrivning.");
      return;
    }
    if (Number.isNaN(value)) {
      setError("Belopp måste vara en siffra. Använd minus för utbetalningar.");
      return;
    }
    addCashflowEvent({
      date,
      type,
      description: description.trim(),
      amount: value,
    });
    setDescription("");
    setAmount("");
    setError("");
  }

  return (
    <div>
      <PageHeader
        title="Kassaflöde"
        description="Se hur saldot rör sig dag för dag — och jämför tre scenarier."
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {(Object.keys(scenarioLabel) as CashflowScenario[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setScenario(key)}
            className={`min-h-11 rounded-md border px-3 text-sm ${
              scenario === key
                ? "border-accent bg-accent-soft text-accent"
                : "border-border bg-surface text-ink-muted"
            }`}
          >
            {scenarioLabel[key]}
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {milestones.map((m) => (
          <div
            key={m.days}
            className="rounded-[var(--radius)] border border-border bg-surface p-4"
          >
            <p className="text-sm text-ink-muted">Saldo om {m.days} dagar</p>
            <div className="mt-2">
              <Money
                amount={m.balance}
                size="lg"
                tone={m.balance < 0 ? "danger" : "default"}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4">
        <ForecastDisclaimer
          details={[
            "Försiktigt räknar mer försiktigt med kundbetalningar.",
            "Optimistiskt antar att pengar kommer in snabbare/säkrare.",
            "Fasta kostnader räknas in varje månad på angiven dag.",
          ]}
        />
      </div>

      <section className="mt-8 overflow-x-auto rounded-[var(--radius)] border border-border bg-surface">
        <table className="min-w-full text-sm">
          <thead className="bg-surface-muted/70 text-left text-ink-muted">
            <tr>
              <th className="px-4 py-3 font-medium">Datum</th>
              <th className="px-4 py-3 font-medium">In</th>
              <th className="px-4 py-3 font-medium">Ut</th>
              <th className="px-4 py-3 font-medium">Saldo</th>
            </tr>
          </thead>
          <tbody>
            {forecast
              .filter((day, index) => index % 3 === 0 || day.net !== 0)
              .slice(0, 40)
              .map((day) => (
                <tr key={day.date} className="border-t border-border">
                  <td className="px-4 py-2">{formatDateSv(day.date)}</td>
                  <td className="px-4 py-2 text-ok">
                    {day.inflow ? <Money amount={day.inflow} size="sm" /> : "—"}
                  </td>
                  <td className="px-4 py-2 text-danger">
                    {day.outflow ? (
                      <Money amount={day.outflow} size="sm" />
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-2">
                    <Money
                      amount={day.balance}
                      size="sm"
                      tone={day.balance < 0 ? "danger" : "default"}
                    />
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section>
          <h2 className="display text-xl font-semibold">Kommande händelser</h2>
          <ul className="mt-3 divide-y divide-border rounded-[var(--radius)] border border-border bg-surface">
            {upcoming.map((event) => (
              <li
                key={event.id}
                className="flex items-start justify-between gap-3 px-4 py-3"
              >
                <div>
                  <p className="font-medium">{event.description}</p>
                  <p className="text-sm text-ink-muted">
                    {formatDateSv(event.date)} ·{" "}
                    {cashflowTypeLabel[event.type]}
                  </p>
                </div>
                <Money
                  amount={event.amount}
                  tone={event.amount < 0 ? "danger" : "ok"}
                />
              </li>
            ))}
          </ul>
        </section>

        <form
          onSubmit={onSubmit}
          className="space-y-3 rounded-[var(--radius)] border border-border bg-surface p-5"
        >
          <h2 className="display text-xl font-semibold">Lägg till händelse</h2>
          <Field label="Datum">
            <TextInput
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </Field>
          <Field label="Typ">
            <SelectInput
              value={type}
              onChange={(e) => setType(e.target.value as CashflowEventType)}
            >
              {Object.entries(cashflowTypeLabel).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </SelectInput>
          </Field>
          <Field label="Beskrivning">
            <TextInput
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </Field>
          <Field
            label="Belopp (kr)"
            hint="Plus = pengar in. Minus = pengar ut."
          >
            <TextInput
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="t.ex. -14500"
              required
            />
          </Field>
          {error ? (
            <p className="text-sm text-danger" role="alert">
              {error}
            </p>
          ) : null}
          <PrimaryButton type="submit">Spara händelse</PrimaryButton>
        </form>
      </div>
    </div>
  );
}
