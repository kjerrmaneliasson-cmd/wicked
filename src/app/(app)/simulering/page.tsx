"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  Field,
  PrimaryButton,
  SelectInput,
  TextInput,
} from "@/components/ui/FormField";
import { Money } from "@/components/ui/Money";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAppStore } from "@/data/store";
import { simulatePurchase, type SimulationResult } from "@/modules/ai";
import { PixelWorldCanvas, snapshotFromApp } from "@/modules/pixelworld";

export default function SimulationPage() {
  const { data } = useAppStore();
  const [kind, setKind] = useState<"vehicle" | "employee" | "other">("vehicle");
  const [label, setLabel] = useState("Ny firmabil");
  const [amount, setAmount] = useState("350000");
  const [result, setResult] = useState<SimulationResult | null>(null);

  const basePixel = useMemo(() => snapshotFromApp(data), [data]);
  const pixel = result
    ? {
        ...basePixel,
        previewExtraVehicles: result.pixelPreview.extraVehicles,
        previewExtraEmployees: result.pixelPreview.extraEmployees,
      }
    : basePixel;

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const n = Number(amount.replace(",", "."));
    if (Number.isNaN(n) || n <= 0) return;
    setResult(
      simulatePurchase(data, {
        kind,
        amount: n,
        label: label.trim() || "Investering",
      }),
    );
  }

  return (
    <div>
      <PageHeader
        title="Simulering"
        description="Har jag råd? Systemet svarar aldrig bara ja eller nej — du ser konsekvenserna. Inget sparas."
      />

      <form
        onSubmit={onSubmit}
        className="mb-6 space-y-3 rounded-[var(--radius)] border border-border bg-surface p-5"
      >
        <Field label="Typ">
          <SelectInput
            value={kind}
            onChange={(e) => {
              const k = e.target.value as typeof kind;
              setKind(k);
              if (k === "vehicle") setLabel("Ny firmabil");
              if (k === "employee") setLabel("Ny anställd (års kostnad)");
              if (k === "other") setLabel("Investering");
            }}
          >
            <option value="vehicle">Firmabil</option>
            <option value="employee">Anställd</option>
            <option value="other">Annat</option>
          </SelectInput>
        </Field>
        <Field label="Beskrivning">
          <TextInput value={label} onChange={(e) => setLabel(e.target.value)} />
        </Field>
        <Field label="Belopp (kr)">
          <TextInput
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            inputMode="decimal"
          />
        </Field>
        <PrimaryButton type="submit">Simulera</PrimaryButton>
      </form>

      <PixelWorldCanvas snapshot={pixel} />

      {result ? (
        <section className="mt-6 space-y-3 rounded-[var(--radius)] border border-border bg-surface p-5">
          <h2 className="display text-xl font-semibold">Resultat (osparat)</h2>
          <p className="text-sm leading-relaxed text-ink">{result.explanation}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded border border-border p-3">
              <p className="text-xs text-ink-muted">Fria pengar idag</p>
              <Money amount={result.freeMoneyBefore} />
            </div>
            <div className="rounded border border-border p-3">
              <p className="text-xs text-ink-muted">Efter investering</p>
              <Money
                amount={result.freeMoneyAfter}
                tone={result.freeMoneyAfter < 0 ? "danger" : "default"}
              />
            </div>
            <div className="rounded border border-border p-3">
              <p className="text-xs text-ink-muted">Hälsa idag</p>
              <p className="display text-2xl font-semibold">{result.healthBefore}</p>
            </div>
            <div className="rounded border border-border p-3">
              <p className="text-xs text-ink-muted">Hälsa efter</p>
              <p className="display text-2xl font-semibold">{result.healthAfter}</p>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
