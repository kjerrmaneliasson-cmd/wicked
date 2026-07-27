"use client";

import { useState, type FormEvent } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  Field,
  PrimaryButton,
  SecondaryButton,
  SelectInput,
  TextInput,
} from "@/components/ui/FormField";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAppStore } from "@/data/store";
import { formatDateSv } from "@/lib/format";

export default function SettingsPage() {
  const { data, updateSettings, resetDemoData } = useAppStore();
  const [bankBalance, setBankBalance] = useState(String(data.settings.bankBalance));
  const [vatRate, setVatRate] = useState(String(data.settings.vatRatePercent));
  const [employerFee, setEmployerFee] = useState(
    String(data.settings.employerFeePercent),
  );
  const [vacation, setVacation] = useState(
    String(data.settings.vacationProvisionPercent),
  );
  const [employeeTax, setEmployeeTax] = useState(
    String(data.settings.employeeTaxPercent),
  );
  const [mileage, setMileage] = useState(String(data.settings.mileageRateSek));
  const [vatPeriod, setVatPeriod] = useState(data.settings.vatPeriod);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmRates, setConfirmRates] = useState(false);

  function parseAll() {
    return {
      bankBalance: Number(bankBalance.replace(",", ".")),
      vatRatePercent: Number(vatRate.replace(",", ".")),
      employerFeePercent: Number(employerFee.replace(",", ".")),
      vacationProvisionPercent: Number(vacation.replace(",", ".")),
      employeeTaxPercent: Number(employeeTax.replace(",", ".")),
      mileageRateSek: Number(mileage.replace(",", ".")),
      vatPeriod,
    };
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = parseAll();
    if (Object.values(parsed).some((v) => typeof v === "number" && Number.isNaN(v))) {
      setError("Kontrollera att alla fält är giltiga siffror.");
      return;
    }
    setConfirmRates(true);
  }

  function save() {
    const parsed = parseAll();
    updateSettings(parsed);
    setConfirmRates(false);
    setError("");
    setMessage("Inställningarna är sparade.");
  }

  return (
    <div>
      <PageHeader
        title="Inställningar"
        description="Här styr du satser och banksaldo. Inga skattesatser är hårdkodade."
      />

      <form
        onSubmit={onSubmit}
        className="max-w-2xl space-y-4 rounded-[var(--radius)] border border-border bg-surface p-5"
      >
        <Field label="Banksaldo (kr)">
          <TextInput
            inputMode="decimal"
            value={bankBalance}
            onChange={(e) => setBankBalance(e.target.value)}
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Momssats (%)">
            <TextInput value={vatRate} onChange={(e) => setVatRate(e.target.value)} />
          </Field>
          <Field label="Momsperiod">
            <SelectInput
              value={vatPeriod}
              onChange={(e) =>
                setVatPeriod(e.target.value as "manad" | "kvartal")
              }
            >
              <option value="manad">Månad</option>
              <option value="kvartal">Kvartal</option>
            </SelectInput>
          </Field>
          <Field label="Arbetsgivaravgift (%)">
            <TextInput
              value={employerFee}
              onChange={(e) => setEmployerFee(e.target.value)}
            />
          </Field>
          <Field label="Semesteravsättning (%)">
            <TextInput
              value={vacation}
              onChange={(e) => setVacation(e.target.value)}
            />
          </Field>
          <Field label="Beräknad personalskatt (%)">
            <TextInput
              value={employeeTax}
              onChange={(e) => setEmployeeTax(e.target.value)}
            />
          </Field>
          <Field label="Bilavgift per mil/km (kr)">
            <TextInput
              value={mileage}
              onChange={(e) => setMileage(e.target.value)}
            />
          </Field>
        </div>
        {error ? (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
        {message ? <p className="text-sm text-ok">{message}</p> : null}
        <PrimaryButton type="submit">Spara ändringar</PrimaryButton>
      </form>

      <section className="mt-8">
        <h2 className="display text-xl font-semibold">Historik</h2>
        <p className="mt-1 text-sm text-ink-muted">
          Viktiga ändringar loggas. Ekonomiska poster raderas inte permanent.
        </p>
        <ul className="mt-3 divide-y divide-border rounded-[var(--radius)] border border-border bg-surface">
          {data.auditLogs.map((log) => (
            <li key={log.id} className="px-4 py-3 text-sm">
              <p className="font-medium text-ink">{log.changeType}</p>
              <p className="text-ink-muted">
                {formatDateSv(log.createdAt.slice(0, 10))} · {log.userName}
              </p>
              <p className="mt-1 text-ink-muted">
                Före: {log.valueBefore} → Efter: {log.valueAfter}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8 rounded-[var(--radius)] border border-border bg-surface p-5">
        <h2 className="display text-xl font-semibold">Demodata</h2>
        <p className="mt-1 text-sm text-ink-muted">
          Återställ demo-företaget om du vill börja om med testdata.
        </p>
        <SecondaryButton
          type="button"
          className="mt-3"
          onClick={() => setConfirmReset(true)}
        >
          Återställ demodata
        </SecondaryButton>
      </section>

      <ConfirmDialog
        open={confirmRates}
        title="Spara nya satser?"
        description="Ändrade procentsatser påverkar fria pengar, personal och moms direkt."
        confirmLabel="Spara"
        onCancel={() => setConfirmRates(false)}
        onConfirm={save}
      />
      <ConfirmDialog
        open={confirmReset}
        title="Återställ demodata?"
        description="Dina lokala ändringar ersätts med standardföretaget Elja Bygg & Snickeri."
        confirmLabel="Återställ"
        danger
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          resetDemoData();
          setConfirmReset(false);
          setMessage("Demodata återställd.");
        }}
      />
    </div>
  );
}
