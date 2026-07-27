"use client";

import { useState, type FormEvent } from "react";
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
import { calcVatSummary } from "@/lib/free-money";
import { formatDateSv, todayIso } from "@/lib/format";

export default function VatPage() {
  const { data, addVatEntry, addTaxReserve } = useAppStore();
  const summary = calcVatSummary(data);
  const [kind, setKind] = useState<"utgaende" | "ingaende">("utgaende");
  const [description, setDescription] = useState("");
  const [baseAmount, setBaseAmount] = useState("");
  const [date, setDate] = useState(todayIso());
  const [reserveAmount, setReserveAmount] = useState("");
  const [error, setError] = useState("");

  function onAddEntry(e: FormEvent) {
    e.preventDefault();
    const base = Number(baseAmount.replace(",", "."));
    if (!description.trim()) {
      setError("Ange en beskrivning.");
      return;
    }
    if (Number.isNaN(base) || base <= 0) {
      setError("Belopp måste vara ett positivt tal.");
      return;
    }
    const vatAmount = base * (data.settings.vatRatePercent / 100);
    addVatEntry({
      kind,
      date,
      description: description.trim(),
      baseAmount: base,
      vatAmount,
    });
    setDescription("");
    setBaseAmount("");
    setError("");
  }

  function onReserve(e: FormEvent) {
    e.preventDefault();
    const amount = Number(reserveAmount.replace(",", "."));
    if (Number.isNaN(amount) || amount <= 0) {
      setError("Ange hur mycket du lagt undan.");
      return;
    }
    addTaxReserve("moms", amount, "Moms reserverad");
    setReserveAmount("");
  }

  return (
    <div>
      <PageHeader
        title="Moms"
        description="Se hur mycket moms du bör lägga undan — utan att bli fast i deklarationsdetaljer."
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {[
          ["Utgående moms", summary.outgoing],
          ["Ingående moms", summary.incoming],
          ["Preliminärt att betala", summary.preliminary],
          ["Redan reserverat", summary.reserved],
          ["Behöver läggas undan", summary.stillToReserve],
        ].map(([label, amount]) => (
          <div
            key={label as string}
            className="rounded-[var(--radius)] border border-border bg-surface p-4"
          >
            <p className="text-sm text-ink-muted">{label}</p>
            <div className="mt-2">
              <Money
                amount={amount as number}
                size="lg"
                tone={label === "Behöver läggas undan" ? "warn" : "default"}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4">
        <ForecastDisclaimer
          details={[
            "Utgående moms = moms på dina försäljningar.",
            "Ingående moms = moms på dina inköp.",
            "Skillnaden är en uppskattning av vad som ska betalas vidare.",
          ]}
        />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={onAddEntry}
          className="space-y-3 rounded-[var(--radius)] border border-border bg-surface p-5"
        >
          <h2 className="display text-xl font-semibold">
            Registrera försäljning eller inköp
          </h2>
          <Field label="Typ">
            <SelectInput
              value={kind}
              onChange={(e) =>
                setKind(e.target.value as "utgaende" | "ingaende")
              }
            >
              <option value="utgaende">Försäljning (utgående moms)</option>
              <option value="ingaende">Inköp (ingående moms)</option>
            </SelectInput>
          </Field>
          <Field label="Datum">
            <TextInput
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </Field>
          <Field label="Beskrivning">
            <TextInput
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </Field>
          <Field
            label="Belopp exklusive moms (kr)"
            hint={`Moms ${data.settings.vatRatePercent} % beräknas automatiskt.`}
          >
            <TextInput
              inputMode="decimal"
              value={baseAmount}
              onChange={(e) => setBaseAmount(e.target.value)}
              required
            />
          </Field>
          <PrimaryButton type="submit">Spara underlag</PrimaryButton>
        </form>

        <form
          onSubmit={onReserve}
          className="space-y-3 rounded-[var(--radius)] border border-border bg-surface p-5"
        >
          <h2 className="display text-xl font-semibold">
            Jag har lagt undan moms
          </h2>
          <p className="text-sm text-ink-muted">
            När du flyttar pengar till ett sparkonto — registrera det här så
            minskar beloppet som fortfarande behöver reserveras.
          </p>
          <Field label="Belopp (kr)">
            <TextInput
              inputMode="decimal"
              value={reserveAmount}
              onChange={(e) => setReserveAmount(e.target.value)}
              required
            />
          </Field>
          <PrimaryButton type="submit">Registrera reserv</PrimaryButton>
        </form>
      </div>

      {error ? (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <section className="mt-8">
        <h2 className="display text-xl font-semibold">Underlag</h2>
        <ul className="mt-3 divide-y divide-border rounded-[var(--radius)] border border-border bg-surface">
          {data.vatEntries
            .filter((e) => !e.archivedAt)
            .map((entry) => (
              <li
                key={entry.id}
                className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-medium text-ink">{entry.description}</p>
                  <p className="text-sm text-ink-muted">
                    {formatDateSv(entry.date)} ·{" "}
                    {entry.kind === "utgaende" ? "Försäljning" : "Inköp"}
                  </p>
                </div>
                <Money amount={entry.vatAmount} />
              </li>
            ))}
        </ul>
      </section>
    </div>
  );
}
