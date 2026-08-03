"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Field,
  PrimaryButton,
  SecondaryButton,
  TextInput,
} from "@/components/ui/FormField";
import { Money } from "@/components/ui/Money";
import { useAppStore } from "@/data/store";
import { formatSek } from "@/lib/format";
import { parseSekInput } from "@/lib/settings";

const STEPS = ["Företag", "Pengar", "Satser"] as const;

const DEFAULT_VAT = "25";
const DEFAULT_AG = "31,42";
const DEFAULT_VACATION = "12";

export default function OnboardingPage() {
  const router = useRouter();
  const { data, completeOnboarding } = useAppStore();
  const [step, setStep] = useState(0);
  const [companyName, setCompanyName] = useState("");
  const [fullName, setFullName] = useState(data.profile.fullName || "");
  const [bankBalance, setBankBalance] = useState("");
  const [hasCredit, setHasCredit] = useState(false);
  const [creditLimit, setCreditLimit] = useState("");
  const [creditAvailable, setCreditAvailable] = useState("");
  const [vatRate, setVatRate] = useState(DEFAULT_VAT);
  const [employerFee, setEmployerFee] = useState(DEFAULT_AG);
  const [vacation, setVacation] = useState(DEFAULT_VACATION);
  const [error, setError] = useState("");

  const creditPreview = useMemo(() => {
    const limit = parseSekInput(creditLimit);
    const available = parseSekInput(creditAvailable);
    if (
      creditLimit.trim() === "" ||
      creditAvailable.trim() === "" ||
      Number.isNaN(limit) ||
      Number.isNaN(available)
    ) {
      return null;
    }
    return {
      limit,
      available,
      used: Math.max(0, limit - available),
    };
  }, [creditLimit, creditAvailable]);

  function validateStep(current: number): boolean {
    if (current === 0) {
      if (!companyName.trim() || !fullName.trim()) {
        setError("Fyll i företagsnamn och ditt namn.");
        return false;
      }
    }
    if (current === 1) {
      const balance = parseSekInput(bankBalance);
      if (bankBalance.trim() === "" || Number.isNaN(balance)) {
        setError("Ange kontosaldo (kan vara 0).");
        return false;
      }
      if (hasCredit) {
        const limit = parseSekInput(creditLimit);
        const available = parseSekInput(creditAvailable);
        if (creditLimit.trim() === "" || Number.isNaN(limit) || limit <= 0) {
          setError("Ange kreditens totala limit.");
          return false;
        }
        if (creditAvailable.trim() === "" || Number.isNaN(available)) {
          setError("Ange hur mycket som är kvar av krediten.");
          return false;
        }
        if (available > limit) {
          setError("Kvar av krediten kan inte vara större än limiten.");
          return false;
        }
        if (available < 0) {
          setError("Kvar av krediten kan inte vara negativt.");
          return false;
        }
      }
    }
    setError("");
    return true;
  }

  function goNext() {
    if (!validateStep(step)) return;
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  }

  function goBack() {
    setError("");
    setStep((s) => Math.max(s - 1, 0));
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!validateStep(0) || !validateStep(1)) {
      setStep(0);
      return;
    }
    const balance = parseSekInput(bankBalance);
    const vat = parseSekInput(vatRate);
    const ag = parseSekInput(employerFee);
    const sem = parseSekInput(vacation);
    const limit = parseSekInput(creditLimit);
    const available = parseSekInput(creditAvailable);

    if (
      vatRate.trim() === "" ||
      employerFee.trim() === "" ||
      vacation.trim() === "" ||
      [vat, ag, sem].some((n) => Number.isNaN(n))
    ) {
      setError("Fyll i momssats, arbetsgivaravgift och semesteravsättning.");
      return;
    }

    completeOnboarding({
      companyName: companyName.trim(),
      fullName: fullName.trim(),
      bankBalance: balance,
      hasCreditFacility: hasCredit,
      creditLimit: hasCredit ? limit : 0,
      creditAvailable: hasCredit ? available : 0,
      vatRatePercent: vat,
      employerFeePercent: ag,
      vacationProvisionPercent: sem,
    });
    router.push("/dashboard");
  }

  return (
    <div className="mx-auto min-h-screen w-full max-w-2xl px-4 py-10">
      <p className="text-sm font-medium text-accent">Kom igång</p>
      <h1 className="display mt-2 text-3xl font-semibold text-ink md:text-4xl">
        Ditt företag, dina siffror
      </h1>
      <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-muted">
        Tre korta steg. Du kan ändra allt senare under Inställningar.
      </p>

      <ol className="mt-6 flex flex-wrap gap-2">
        {STEPS.map((label, i) => (
          <li
            key={label}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium ${
              i === step
                ? "border-gold bg-accent-soft text-gold"
                : i < step
                  ? "border-border bg-surface text-ink"
                  : "border-border text-ink-muted"
            }`}
          >
            {i + 1}. {label}
          </li>
        ))}
      </ol>

      <form
        onSubmit={onSubmit}
        className="mt-8 space-y-5 rounded-[var(--radius)] border border-border bg-surface p-5 shadow-[var(--shadow)]"
      >
        {step === 0 ? (
          <>
            <Field label="Företagsnamn">
              <TextInput
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="t.ex. Wickes Bygg AB"
                required
              />
            </Field>
            <Field label="Ditt namn">
              <TextInput
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="För- och efternamn"
                required
              />
            </Field>
          </>
        ) : null}

        {step === 1 ? (
          <>
            <Field
              label="Kontosaldo just nu (kr)"
              hint="Vad kontot faktiskt visar — inte kvarvarande kredit. Kan vara 0."
            >
              <TextInput
                inputMode="decimal"
                value={bankBalance}
                onChange={(e) => setBankBalance(e.target.value)}
                placeholder="t.ex. 45000"
                required
              />
            </Field>

            <fieldset className="rounded-[var(--radius)] border border-border bg-surface-muted/40 p-4">
              <legend className="px-1 text-sm font-medium text-ink">
                Byggkredit / checkkredit
              </legend>
              <p className="text-sm text-ink-muted">
                Har ni en kreditlimit hos banken som ni kan dra på?
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setHasCredit(false)}
                  className={`min-h-11 rounded-[var(--radius)] border px-4 text-sm font-medium ${
                    !hasCredit
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-border bg-surface text-ink-muted"
                  }`}
                >
                  Nej
                </button>
                <button
                  type="button"
                  onClick={() => setHasCredit(true)}
                  className={`min-h-11 rounded-[var(--radius)] border px-4 text-sm font-medium ${
                    hasCredit
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-border bg-surface text-ink-muted"
                  }`}
                >
                  Ja, vi har kredit
                </button>
              </div>

              {hasCredit ? (
                <div className="mt-4 space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Total limit (kr)">
                      <TextInput
                        inputMode="decimal"
                        value={creditLimit}
                        onChange={(e) => setCreditLimit(e.target.value)}
                        placeholder="t.ex. 100000"
                        required={hasCredit}
                      />
                    </Field>
                    <Field
                      label="Kvar att utnyttja (kr)"
                      hint="Det som fortfarande finns kvar av krediten"
                    >
                      <TextInput
                        inputMode="decimal"
                        value={creditAvailable}
                        onChange={(e) => setCreditAvailable(e.target.value)}
                        placeholder="t.ex. 25000"
                        required={hasCredit}
                      />
                    </Field>
                  </div>

                  {creditPreview ? (
                    <div className="rounded-[var(--radius)] border border-border bg-surface px-4 py-3 text-sm">
                      <p className="text-ink-muted">Sammanfattning:</p>
                      <p className="mt-2 text-ink">
                        Utnyttjat{" "}
                        <span className="font-semibold">
                          {formatSek(creditPreview.used)}
                        </span>{" "}
                        av {formatSek(creditPreview.limit)}
                      </p>
                      <p className="mt-1 text-ink-muted">
                        Kvar{" "}
                        <Money
                          amount={creditPreview.available}
                          size="sm"
                          tone="warn"
                        />{" "}
                        räknas som handlingsutrymme — inte som fria pengar.
                      </p>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </fieldset>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <p className="text-sm text-ink-muted">
              Förifyllda satser är vanliga i Sverige. Ändra om ni har andra.
            </p>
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
            <SecondaryButton
              type="button"
              onClick={() => {
                setVatRate(DEFAULT_VAT);
                setEmployerFee(DEFAULT_AG);
                setVacation(DEFAULT_VACATION);
              }}
            >
              Återställ vanliga satser
            </SecondaryButton>
          </>
        ) : null}

        {error ? (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap gap-3">
          {step > 0 ? (
            <SecondaryButton type="button" onClick={goBack}>
              Tillbaka
            </SecondaryButton>
          ) : null}
          {step < STEPS.length - 1 ? (
            <PrimaryButton type="button" onClick={goNext}>
              Nästa
            </PrimaryButton>
          ) : (
            <PrimaryButton type="submit" className="w-full sm:w-auto">
              Fortsätt till översikten
            </PrimaryButton>
          )}
        </div>
      </form>
    </div>
  );
}
