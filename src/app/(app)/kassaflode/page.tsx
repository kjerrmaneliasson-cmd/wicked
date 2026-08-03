"use client";

import { FormEvent, useMemo, useState } from "react";
import Link from "next/link";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ForecastDisclaimer } from "@/components/ui/ForecastDisclaimer";
import {
  Field,
  PrimaryButton,
  SecondaryButton,
  SelectInput,
  TextInput,
} from "@/components/ui/FormField";
import { Money } from "@/components/ui/Money";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAppStore } from "@/data/store";
import { suggestRecurringFromBank } from "@/lib/bank/recurring";
import { cashflowTypeLabel, scenarioLabel } from "@/lib/copy";
import { buildDailyForecast, listAutoCashflowItems } from "@/lib/forecast";
import { addDaysIso, formatDateSv, formatSek, todayIso } from "@/lib/format";
import type { CashflowEventType, CashflowScenario } from "@/types";

type UpcomingRow = {
  id: string;
  date: string;
  description: string;
  amount: number;
  kindLabel: string;
};

export default function CashflowPage() {
  const { data, addCashflowEvent, removeRecurringCost } = useAppStore();
  const [scenario, setScenario] = useState<CashflowScenario>("forvantat");
  const [date, setDate] = useState(addDaysIso(todayIso(), 7));
  const [type, setType] = useState<CashflowEventType>("manuell");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [removeRecurringId, setRemoveRecurringId] = useState<string | null>(
    null,
  );

  const forecast = useMemo(
    () => buildDailyForecast(data, scenario, 90),
    [data, scenario],
  );

  const milestones = [30, 60, 90].map((days) => ({
    days,
    balance: forecast[days]?.balance ?? data.settings.bankBalance,
  }));

  const upcoming = useMemo(() => {
    const manual: UpcomingRow[] = data.cashflowEvents
      .filter((e) => !e.archivedAt && e.date >= todayIso())
      .map((e) => ({
        id: e.id,
        date: e.date,
        description: e.description,
        amount: e.amount * e.scenarioWeights[scenario],
        kindLabel: cashflowTypeLabel[e.type],
      }));

    const auto: UpcomingRow[] = listAutoCashflowItems(data, 90, scenario).map(
      (item) => ({
        id: item.id,
        date: item.date,
        description: item.description,
        amount: item.amount,
        kindLabel:
          item.source === "kundfaktura"
            ? "Kundfaktura (auto)"
            : item.source === "leverantorsskuld"
              ? "Skuld (auto)"
              : "Återkommande",
      }),
    );

    return [...manual, ...auto]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 30);
  }, [data, scenario]);

  const activeRecurring = useMemo(
    () => data.recurringCosts.filter((c) => c.active),
    [data.recurringCosts],
  );
  const bankRecurringSuggestions = useMemo(
    () => suggestRecurringFromBank(data).length,
    [data],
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
            "Öppna kundfakturor läggs in automatiskt som In (på förfallodag, förfallna idag).",
            "Försiktigt = 50 %, Förväntat = 85 %, Optimistiskt = 100 % av kvarvarande kundfordran.",
            "Leverantörsskulder / avbetalningar läggs in automatiskt som Ut enligt plan.",
            "Fasta återkommande kostnader dras varje månad på angiven dag (alltid 100 %).",
            "Kontosaldo kommer från Bank-import (eller Inställningar).",
          ]}
        />
      </div>

      {bankRecurringSuggestions > 0 ? (
        <div className="mt-4 rounded-[var(--radius)] border border-warn/30 bg-warn-soft px-4 py-3 text-sm text-ink">
          <p className="font-medium">
            {bankRecurringSuggestions} återkommande kostnad
            {bankRecurringSuggestions === 1 ? "" : "er"} väntar från bankfilen
          </p>
          <p className="mt-1 text-ink-muted">
            Öppna Bank så läggs de in automatiskt i prognosen (du kan ta bort
            dem här om något inte stämmer).
          </p>
          <Link
            href="/bank"
            className="mt-2 inline-block font-medium text-accent underline"
          >
            Öppna Bank
          </Link>
        </div>
      ) : null}

      {activeRecurring.length > 0 ? (
        <section className="mt-6">
          <h2 className="display text-xl font-semibold">
            Återkommande kostnader
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Dras i prognosen varje månad. Ta bort dem som inte ska räknas med.
          </p>
          <ul className="mt-3 divide-y divide-border rounded-[var(--radius)] border border-border bg-surface">
            {activeRecurring.map((c) => (
              <li
                key={c.id}
                className="flex flex-col gap-3 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="font-medium text-ink">{c.name}</p>
                  <p className="text-xs text-ink-muted">
                    Den {c.dayOfMonth}:e varje månad
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Money amount={-c.amount} size="sm" tone="danger" />
                  <SecondaryButton
                    type="button"
                    onClick={() => setRemoveRecurringId(c.id)}
                  >
                    Ta bort
                  </SecondaryButton>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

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
          <p className="mt-1 text-sm text-ink-muted">
            Manuella poster plus automatiska kundfakturor och skulder.
          </p>
          <ul className="mt-3 divide-y divide-border rounded-[var(--radius)] border border-border bg-surface">
            {upcoming.length === 0 ? (
              <li className="px-4 py-3 text-sm text-ink-muted">
                Inga kommande flöden ännu. Skapa kundfakturor eller lägg till en
                händelse.
              </li>
            ) : (
              upcoming.map((event) => (
                <li
                  key={event.id}
                  className="flex items-start justify-between gap-3 px-4 py-3"
                >
                  <div>
                    <p className="font-medium">{event.description}</p>
                    <p className="text-sm text-ink-muted">
                      {formatDateSv(event.date)} · {event.kindLabel}
                    </p>
                  </div>
                  <Money
                    amount={event.amount}
                    tone={event.amount < 0 ? "danger" : "ok"}
                  />
                </li>
              ))
            )}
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
              placeholder="t.ex. -12000"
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

      <ConfirmDialog
        open={Boolean(removeRecurringId)}
        title="Ta bort återkommande kostnad?"
        description={
          removeRecurringId
            ? `${activeRecurring.find((c) => c.id === removeRecurringId)?.name ?? "Kostnaden"} (${formatSek(activeRecurring.find((c) => c.id === removeRecurringId)?.amount ?? 0)}) tas bort från prognosen. Du kan lägga till den igen från Bank om den dyker upp som förslag.`
            : ""
        }
        confirmLabel="Ta bort"
        danger
        onConfirm={() => {
          if (removeRecurringId) removeRecurringCost(removeRecurringId);
          setRemoveRecurringId(null);
        }}
        onCancel={() => setRemoveRecurringId(null)}
      />
    </div>
  );
}
