"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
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
import {
  formatDateSv,
  formatOrganizationNumber,
  formatSek,
} from "@/lib/format";
import { normalizeSettings, parseSekInput } from "@/lib/settings";

export default function SettingsPage() {
  const {
    data,
    updateSettings,
    updateOrganization,
    updateProfileRole,
    resetAllData,
    logout,
  } = useAppStore();
  const router = useRouter();
  const settings = normalizeSettings(data.settings);

  const emptyIfZero = (n: number) => (n === 0 ? "" : String(n));
  const [bankBalance, setBankBalance] = useState(emptyIfZero(settings.bankBalance));
  const [hasCredit, setHasCredit] = useState(settings.hasCreditFacility);
  const [creditLimit, setCreditLimit] = useState(emptyIfZero(settings.creditLimit));
  const [creditAvailable, setCreditAvailable] = useState(
    emptyIfZero(settings.creditAvailable),
  );
  const [vatRate, setVatRate] = useState(emptyIfZero(settings.vatRatePercent));
  const [employerFee, setEmployerFee] = useState(
    emptyIfZero(settings.employerFeePercent),
  );
  const [vacation, setVacation] = useState(
    emptyIfZero(settings.vacationProvisionPercent),
  );
  const [employeeTax, setEmployeeTax] = useState(
    emptyIfZero(settings.employeeTaxPercent),
  );
  const [mileage, setMileage] = useState(emptyIfZero(settings.mileageRateSek));
  const [vatPeriod, setVatPeriod] = useState(settings.vatPeriod);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmRates, setConfirmRates] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("dark");

  useEffect(() => {
    const saved = localStorage.getItem("wicked-theme");
    const next = saved === "light" ? "light" : "dark";
    setTheme(next);
    if (next === "light") {
      document.documentElement.setAttribute("data-theme", "light");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
  }, []);

  const creditPreview = useMemo(() => {
    if (!hasCredit) return null;
    const limit = parseSekInput(creditLimit);
    const available = parseSekInput(creditAvailable);
    if (Number.isNaN(limit) || Number.isNaN(available)) return null;
    return {
      used: Math.max(0, limit - available),
      limit,
      available,
    };
  }, [hasCredit, creditLimit, creditAvailable]);

  function parseAll() {
    const limit = parseSekInput(creditLimit);
    const available = parseSekInput(creditAvailable);
    return {
      bankBalance: parseSekInput(bankBalance),
      hasCreditFacility: hasCredit,
      creditLimit: hasCredit ? limit : 0,
      creditAvailable: hasCredit ? available : 0,
      vatRatePercent: parseSekInput(vatRate),
      employerFeePercent: parseSekInput(employerFee),
      vacationProvisionPercent: parseSekInput(vacation),
      employeeTaxPercent: parseSekInput(employeeTax),
      mileageRateSek: parseSekInput(mileage),
      vatPeriod,
    };
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = parseAll();
    if (
      Object.entries(parsed).some(
        ([key, v]) =>
          key !== "vatPeriod" &&
          key !== "hasCreditFacility" &&
          typeof v === "number" &&
          Number.isNaN(v),
      )
    ) {
      setError("Kontrollera att alla fält är giltiga siffror.");
      return;
    }
    if (hasCredit) {
      if (parsed.creditLimit <= 0) {
        setError("Ange en kreditlimit större än 0.");
        return;
      }
      if (parsed.creditAvailable > parsed.creditLimit) {
        setError("Kvar av krediten kan inte vara större än limiten.");
        return;
      }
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
        description="Här styr du kontosaldo, byggkredit, satser, tema, roller och HDH."
      />

      <section className="mb-6 max-w-2xl space-y-4 rounded-[var(--radius)] border border-border bg-surface p-5">
        <h2 className="display text-xl font-semibold">Wicked · företag & säkerhet</h2>
        <Field label="Organisationsnummer">
          <TextInput
            value={formatOrganizationNumber(
              data.organization.organizationNumber ?? "",
            )}
            onChange={(e) =>
              updateOrganization({
                organizationNumber: formatOrganizationNumber(e.target.value),
              })
            }
            inputMode="numeric"
            autoComplete="off"
            placeholder="559xxx-xxxx"
          />
        </Field>
        <Field label="Din roll (RBAC)">
          <SelectInput
            value={data.profile.role ?? "owner"}
            onChange={(e) =>
              updateProfileRole(
                e.target.value as
                  | "owner"
                  | "admin"
                  | "finance"
                  | "project_manager"
                  | "employee"
                  | "readonly",
              )
            }
          >
            <option value="owner">Företagsägare</option>
            <option value="admin">Administratör</option>
            <option value="finance">Ekonomi</option>
            <option value="project_manager">Projektledare</option>
            <option value="employee">Medarbetare</option>
            <option value="readonly">Läsbehörighet</option>
          </SelectInput>
        </Field>
        <Field label="Tema">
          <SelectInput
            value={theme}
            onChange={(e) => {
              const v = e.target.value === "light" ? "light" : "dark";
              setTheme(v);
              localStorage.setItem("wicked-theme", v);
              if (v === "light") {
                document.documentElement.setAttribute("data-theme", "light");
              } else {
                document.documentElement.removeAttribute("data-theme");
              }
            }}
          >
            <option value="dark">Mörkt (Wicked)</option>
            <option value="light">Ljust</option>
          </SelectInput>
        </Field>
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={Boolean(data.organization.hasOffice)}
              onChange={(e) =>
                updateOrganization({ hasOffice: e.target.checked })
              }
            />
            Kontor (pixel)
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={Boolean(data.organization.hasWorkshop)}
              onChange={(e) =>
                updateOrganization({ hasWorkshop: e.target.checked })
              }
            />
            Verkstad (pixel)
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={Boolean(data.organization.hasWarehouse)}
              onChange={(e) =>
                updateOrganization({ hasWarehouse: e.target.checked })
              }
            />
            Lagerbyggnad (pixel)
          </label>
        </div>
        <fieldset className="rounded-[var(--radius)] border border-border p-3">
          <legend className="px-1 text-sm font-medium">HDH (valfritt)</legend>
          <p className="mb-2 text-xs text-ink-muted">
            HDH krävs aldrig. Automatisk synk kommer i en senare version — idag
            sparas bara dina önskemål.
          </p>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={Boolean(data.organization.hdhEnabled)}
              onChange={(e) =>
                updateOrganization({ hdhEnabled: e.target.checked })
              }
            />
            Jag använder HDH
          </label>
          {data.organization.hdhEnabled ? (
            <div className="mt-2 space-y-1 text-sm">
              {(
                [
                  ["hdhSyncCustomers", "Vill synka kunder (kommande)"],
                  ["hdhSyncProjects", "Vill synka projekt (kommande)"],
                  ["hdhSyncQuotes", "Vill synka offerter (kommande)"],
                  ["hdhSyncDocuments", "Vill synka dokument (kommande)"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(data.organization[key])}
                    onChange={(e) =>
                      updateOrganization({ [key]: e.target.checked })
                    }
                  />
                  {label}
                </label>
              ))}
            </div>
          ) : null}
        </fieldset>
      </section>

      <form
        onSubmit={onSubmit}
        className="max-w-2xl space-y-5 rounded-[var(--radius)] border border-border bg-surface p-5"
      >
        <Field
          label="Kontosaldo (kr)"
          hint="Vad kontot visar — inte kvarvarande kredit."
        >
          <TextInput
            inputMode="decimal"
            value={bankBalance}
            onChange={(e) => setBankBalance(e.target.value)}
            placeholder="t.ex. 45000"
          />
        </Field>

        <fieldset className="rounded-[var(--radius)] border border-border bg-surface-muted/40 p-4">
          <legend className="px-1 text-sm font-medium text-ink">
            Byggkredit / checkkredit
          </legend>
          <div className="mt-1 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setHasCredit(false)}
              className={`min-h-11 rounded-[var(--radius)] border px-4 text-sm font-medium ${
                !hasCredit
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-border bg-surface text-ink-muted"
              }`}
            >
              Ingen kredit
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
              Har kredit
            </button>
          </div>

          {hasCredit ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Total limit (kr)">
                <TextInput
                  inputMode="decimal"
                  value={creditLimit}
                  onChange={(e) => setCreditLimit(e.target.value)}
                  placeholder="t.ex. 100000"
                />
              </Field>
              <Field label="Kvar att utnyttja (kr)">
                <TextInput
                  inputMode="decimal"
                  value={creditAvailable}
                  onChange={(e) => setCreditAvailable(e.target.value)}
                  placeholder="t.ex. 25000"
                />
              </Field>
            </div>
          ) : null}

          {creditPreview ? (
            <p className="mt-3 text-sm text-ink-muted">
              Utnyttjat{" "}
              <span className="font-medium text-ink">
                {formatSek(creditPreview.used)}
              </span>{" "}
              av {formatSek(creditPreview.limit)}
            </p>
          ) : null}
        </fieldset>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Momssats (%)">
            <TextInput
              value={vatRate}
              onChange={(e) => setVatRate(e.target.value)}
              placeholder="t.ex. 25"
            />
          </Field>
          <Field
            label="Momsperiod"
            hint="Samma period som hos Skatteverket (månad, kvartal eller år)."
          >
            <SelectInput
              value={vatPeriod}
              onChange={(e) =>
                setVatPeriod(e.target.value as "manad" | "kvartal" | "ar")
              }
            >
              <option value="manad">Månad</option>
              <option value="kvartal">Kvartal</option>
              <option value="ar">År</option>
            </SelectInput>
          </Field>
          <Field label="Arbetsgivaravgift (%)">
            <TextInput
              value={employerFee}
              onChange={(e) => setEmployerFee(e.target.value)}
              placeholder="t.ex. 31,42"
            />
          </Field>
          <Field label="Semesteravsättning (%)">
            <TextInput
              value={vacation}
              onChange={(e) => setVacation(e.target.value)}
              placeholder="t.ex. 12"
            />
          </Field>
          <Field label="Beräknad personalskatt (%)">
            <TextInput
              value={employeeTax}
              onChange={(e) => setEmployeeTax(e.target.value)}
              placeholder="t.ex. 30"
            />
          </Field>
          <Field label="Bilavgift per mil/km (kr)">
            <TextInput
              value={mileage}
              onChange={(e) => setMileage(e.target.value)}
              placeholder="t.ex. 25"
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
        <h2 className="display text-xl font-semibold">Börja om</h2>
        <p className="mt-1 text-sm text-ink-muted">
          Rensar all lokal data och tar dig tillbaka till starten.
        </p>
        <SecondaryButton
          type="button"
          className="mt-3"
          onClick={() => setConfirmReset(true)}
        >
          Rensa all data
        </SecondaryButton>
      </section>

      <ConfirmDialog
        open={confirmRates}
        title="Spara ändringar?"
        description="Kontosaldo, kredit och satser påverkar fria pengar och handlingsutrymme direkt."
        confirmLabel="Spara"
        onCancel={() => setConfirmRates(false)}
        onConfirm={save}
      />
      <ConfirmDialog
        open={confirmReset}
        title="Rensa all data?"
        description="Allt du lagt in lokalt tas bort. Du får börja om från noll med ditt eget företag."
        confirmLabel="Rensa allt"
        danger
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          resetAllData();
          logout();
          setConfirmReset(false);
          router.push("/login");
        }}
      />
    </div>
  );
}
