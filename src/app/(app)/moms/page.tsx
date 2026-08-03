"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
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
import { calcVatSummary } from "@/lib/free-money";
import { formatDateSv, todayIso } from "@/lib/format";
import { parseSekInput } from "@/lib/settings";
import type { TaxAccountKind } from "@/types";

const TAX_KIND_LABEL: Record<TaxAccountKind, string> = {
  preliminarskatt: "Preliminärskatt",
  forseningsavgift: "Förseningsavgift",
  kostnadsranta: "Kostnadsränta",
  intaktsranta: "Intäktsränta",
  momsbetalning: "Momsbetalning",
  arbetsgivaravgift: "Arbetsgivaravgift / AG",
  ovrigt: "Övrigt",
};

function defaultCadence(kind: TaxAccountKind): "once" | "monthly" {
  return kind === "preliminarskatt" || kind === "arbetsgivaravgift"
    ? "monthly"
    : "once";
}

function defaultDescription(kind: TaxAccountKind): string {
  return TAX_KIND_LABEL[kind];
}

export default function VatPage() {
  const {
    data,
    addVatEntry,
    addTaxReserve,
    addTaxAccountEntry,
    archiveTaxAccountEntry,
    updateSettings,
  } = useAppStore();
  const summary = calcVatSummary(data);
  const vatPeriod = data.settings.vatPeriod ?? "kvartal";

  const [kind, setKind] = useState<"utgaende" | "ingaende">("utgaende");
  const [description, setDescription] = useState("");
  const [baseAmount, setBaseAmount] = useState("");
  const [date, setDate] = useState(todayIso());
  const [reserveAmount, setReserveAmount] = useState("");
  const [error, setError] = useState("");

  const [taxKind, setTaxKind] = useState<TaxAccountKind>("preliminarskatt");
  const [taxDescription, setTaxDescription] = useState(
    TAX_KIND_LABEL.preliminarskatt,
  );
  const [taxAmount, setTaxAmount] = useState("");
  const [taxDate, setTaxDate] = useState(todayIso());
  const [taxCadence, setTaxCadence] = useState<"once" | "monthly">("monthly");
  const [taxDay, setTaxDay] = useState("12");
  const [taxBalance, setTaxBalance] = useState(
    String(data.settings.taxAccountBalance ?? 0),
  );
  const [taxError, setTaxError] = useState("");
  const [taxMessage, setTaxMessage] = useState("");

  const taxEntries = useMemo(
    () =>
      (data.taxAccountEntries ?? [])
        .filter((e) => !e.archivedAt)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [data.taxAccountEntries],
  );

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

  function onTaxKindChange(next: TaxAccountKind) {
    setTaxKind(next);
    setTaxCadence(defaultCadence(next));
    setTaxDescription(defaultDescription(next));
  }

  function onAddTaxEntry(e: FormEvent) {
    e.preventDefault();
    const amount = parseSekInput(taxAmount);
    if (!taxDescription.trim()) {
      setTaxError("Ange en beskrivning.");
      return;
    }
    if (Number.isNaN(amount) || amount <= 0) {
      setTaxError("Belopp måste vara ett positivt tal.");
      return;
    }
    const dayOfMonth =
      taxCadence === "monthly"
        ? Math.min(28, Math.max(1, Number(taxDay) || 12))
        : null;
    addTaxAccountEntry({
      kind: taxKind,
      date: taxDate,
      description: taxDescription.trim(),
      amount,
      cadence: taxCadence,
      dayOfMonth,
    });
    setTaxAmount("");
    setTaxError("");
    setTaxMessage(
      taxCadence === "monthly"
        ? "Sparat — syns som återkommande kostnad i kassaflödet."
        : "Sparat — syns som händelse i kassaflödet.",
    );
  }

  function onSaveTaxBalance(e: FormEvent) {
    e.preventDefault();
    const balance = parseSekInput(taxBalance);
    if (Number.isNaN(balance)) {
      setTaxError("Ange ett giltigt saldo.");
      return;
    }
    updateSettings({ taxAccountBalance: balance });
    setTaxError("");
    setTaxMessage("Skattekontosaldo sparat (räknas inte som banksaldo).");
  }

  return (
    <div>
      <PageHeader
        title="Moms & skattekonto"
        description="Se vad som ska läggas undan och vad som ska betalas till Skatteverket — utan deklarationskrångel."
        action={
          <Link href="/revisor">
            <SecondaryButton type="button">Till revisorn</SecondaryButton>
          </Link>
        }
      />

      <div className="mb-4 flex flex-col gap-2 rounded-[var(--radius)] border border-border bg-surface px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-ink">Momsperiod</p>
          <p className="text-xs text-ink-muted">
            Samma som hos Skatteverket. Ändra här eller under Inställningar.
          </p>
        </div>
        <SelectInput
          className="sm:max-w-48"
          value={vatPeriod}
          onChange={(e) =>
            updateSettings({
              vatPeriod: e.target.value as "manad" | "kvartal" | "ar",
            })
          }
          aria-label="Momsperiod"
        >
          <option value="manad">Månad</option>
          <option value="kvartal">Kvartal</option>
          <option value="ar">År</option>
        </SelectInput>
      </div>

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
            "Skattekontosaldo är info hos Skatteverket — inte ditt banksaldo.",
          ]}
        />
      </div>

      <section className="mt-10">
        <h2 className="display text-xl font-semibold">Skattekonto</h2>
        <p className="mt-1 max-w-2xl text-sm text-ink-muted">
          Registrera preliminärskatt, förseningsavgifter, moms-/AG-betalningar
          och liknande. Engångsposter blir kassaflödeshändelser; månatliga
          belopp blir återkommande kostnader.
        </p>

        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={onAddTaxEntry}
            className="space-y-3 rounded-[var(--radius)] border border-border bg-surface p-5"
          >
            <h3 className="font-semibold text-ink">Lägg till post</h3>
            <Field label="Typ">
              <SelectInput
                value={taxKind}
                onChange={(e) =>
                  onTaxKindChange(e.target.value as TaxAccountKind)
                }
              >
                {(Object.keys(TAX_KIND_LABEL) as TaxAccountKind[]).map((k) => (
                  <option key={k} value={k}>
                    {TAX_KIND_LABEL[k]}
                  </option>
                ))}
              </SelectInput>
            </Field>
            <Field label="Beskrivning">
              <TextInput
                value={taxDescription}
                onChange={(e) => setTaxDescription(e.target.value)}
                required
              />
            </Field>
            <Field label="Belopp (kr)">
              <TextInput
                inputMode="decimal"
                value={taxAmount}
                onChange={(e) => setTaxAmount(e.target.value)}
                required
              />
            </Field>
            <Field
              label="Hur ofta?"
              hint={
                taxCadence === "monthly"
                  ? "Dras i prognosen varje månad."
                  : "En engångshändelse på valt datum."
              }
            >
              <SelectInput
                value={taxCadence}
                onChange={(e) =>
                  setTaxCadence(e.target.value as "once" | "monthly")
                }
              >
                <option value="once">En gång</option>
                <option value="monthly">Varje månad</option>
              </SelectInput>
            </Field>
            {taxCadence === "monthly" ? (
              <Field label="Dag i månaden (1–28)">
                <TextInput
                  inputMode="numeric"
                  value={taxDay}
                  onChange={(e) => setTaxDay(e.target.value)}
                  required
                />
              </Field>
            ) : (
              <Field label="Datum">
                <TextInput
                  type="date"
                  value={taxDate}
                  onChange={(e) => setTaxDate(e.target.value)}
                  required
                />
              </Field>
            )}
            {taxCadence === "monthly" ? (
              <Field
                label="Startdatum (första dragningen)"
                hint="Används om du vill markera från när posten gäller."
              >
                <TextInput
                  type="date"
                  value={taxDate}
                  onChange={(e) => setTaxDate(e.target.value)}
                />
              </Field>
            ) : null}
            <PrimaryButton type="submit">Spara till kassaflöde</PrimaryButton>
          </form>

          <form
            onSubmit={onSaveTaxBalance}
            className="space-y-3 rounded-[var(--radius)] border border-border bg-surface p-5"
          >
            <h3 className="font-semibold text-ink">Saldo på skattekontot</h3>
            <p className="text-sm text-ink-muted">
              Positivt = tillgodo hos Skatteverket. Visas bara som info och
              räknas inte in i banksaldo eller fria pengar.
            </p>
            <Field label="Saldo (kr)">
              <TextInput
                inputMode="decimal"
                value={taxBalance}
                onChange={(e) => setTaxBalance(e.target.value)}
              />
            </Field>
            <div className="rounded-[var(--radius)] border border-border bg-surface-muted px-3 py-2 text-sm text-ink-muted">
              Sparat:{" "}
              <Money amount={data.settings.taxAccountBalance ?? 0} />
            </div>
            <SecondaryButton type="submit">Spara saldo</SecondaryButton>
          </form>
        </div>

        {taxError ? (
          <p className="mt-4 text-sm text-danger" role="alert">
            {taxError}
          </p>
        ) : null}
        {taxMessage ? (
          <p className="mt-4 text-sm text-ink-muted" role="status">
            {taxMessage}
          </p>
        ) : null}

        <ul className="mt-5 divide-y divide-border rounded-[var(--radius)] border border-border bg-surface">
          {taxEntries.length === 0 ? (
            <li className="px-4 py-3 text-sm text-ink-muted">
              Inga skattekonto-poster ännu. Lägg in det du ser på Mina sidor.
            </li>
          ) : (
            taxEntries.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-medium text-ink">{entry.description}</p>
                  <p className="text-sm text-ink-muted">
                    {TAX_KIND_LABEL[entry.kind]} ·{" "}
                    {entry.cadence === "monthly"
                      ? `Varje månad (dag ${entry.dayOfMonth ?? "—"})`
                      : formatDateSv(entry.date)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Money
                    amount={
                      entry.kind === "intaktsranta"
                        ? entry.amount
                        : -entry.amount
                    }
                    tone={
                      entry.kind === "intaktsranta" ? "default" : "warn"
                    }
                  />
                  <SecondaryButton
                    type="button"
                    onClick={() => archiveTaxAccountEntry(entry.id)}
                  >
                    Ta bort
                  </SecondaryButton>
                </div>
              </li>
            ))
          )}
        </ul>
      </section>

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
