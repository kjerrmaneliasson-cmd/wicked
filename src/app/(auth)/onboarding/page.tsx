"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Field,
  PrimaryButton,
  TextInput,
} from "@/components/ui/FormField";
import { useAppStore } from "@/data/store";

export default function OnboardingPage() {
  const router = useRouter();
  const { data, completeOnboarding } = useAppStore();
  const [companyName, setCompanyName] = useState(data.organization.name);
  const [fullName, setFullName] = useState(data.profile.fullName);
  const [bankBalance, setBankBalance] = useState(String(data.settings.bankBalance));
  const [vatRate, setVatRate] = useState(String(data.settings.vatRatePercent));
  const [employerFee, setEmployerFee] = useState(
    String(data.settings.employerFeePercent),
  );
  const [vacation, setVacation] = useState(
    String(data.settings.vacationProvisionPercent),
  );
  const [error, setError] = useState("");

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const balance = Number(bankBalance.replace(",", "."));
    const vat = Number(vatRate.replace(",", "."));
    const ag = Number(employerFee.replace(",", "."));
    const sem = Number(vacation.replace(",", "."));

    if (!companyName.trim() || !fullName.trim()) {
      setError("Fyll i företagsnamn och ditt namn.");
      return;
    }
    if ([balance, vat, ag, sem].some((n) => Number.isNaN(n))) {
      setError("Kontrollera att belopp och procentsatser är siffror.");
      return;
    }

    completeOnboarding({
      companyName: companyName.trim(),
      fullName: fullName.trim(),
      bankBalance: balance,
      vatRatePercent: vat,
      employerFeePercent: ag,
      vacationProvisionPercent: sem,
    });
    router.push("/dashboard");
  }

  return (
    <div className="mx-auto min-h-screen w-full max-w-2xl px-4 py-10">
      <p className="text-sm font-medium text-accent">Steg 1 av 1</p>
      <h1 className="display mt-2 text-3xl font-semibold text-ink md:text-4xl">
        Kom igång på några minuter
      </h1>
      <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-muted">
        Ange det viktigaste så kan Elja räkna ut hur mycket pengar som faktiskt
        är fria att använda.
      </p>

      <form
        onSubmit={onSubmit}
        className="mt-8 space-y-4 rounded-[var(--radius)] border border-border bg-surface p-5 shadow-[var(--shadow)]"
      >
        <Field label="Företagsnamn">
          <TextInput
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            required
          />
        </Field>
        <Field label="Ditt namn">
          <TextInput
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />
        </Field>
        <Field
          label="Banksaldo just nu (kr)"
          hint="Det belopp du ser på företagskontot idag."
        >
          <TextInput
            inputMode="decimal"
            value={bankBalance}
            onChange={(e) => setBankBalance(e.target.value)}
            required
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Momssats (%)">
            <TextInput
              inputMode="decimal"
              value={vatRate}
              onChange={(e) => setVatRate(e.target.value)}
              required
            />
          </Field>
          <Field label="Arbetsgivaravgift (%)">
            <TextInput
              inputMode="decimal"
              value={employerFee}
              onChange={(e) => setEmployerFee(e.target.value)}
              required
            />
          </Field>
          <Field label="Semesteravsättning (%)">
            <TextInput
              inputMode="decimal"
              value={vacation}
              onChange={(e) => setVacation(e.target.value)}
              required
            />
          </Field>
        </div>
        {error ? (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <PrimaryButton type="submit" className="w-full sm:w-auto">
          Visa min ekonomi
        </PrimaryButton>
      </form>
    </div>
  );
}
