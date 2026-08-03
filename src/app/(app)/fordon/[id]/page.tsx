"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import {
  Field,
  PrimaryButton,
  SecondaryButton,
  SelectInput,
  TextArea,
  TextInput,
} from "@/components/ui/FormField";
import { Money } from "@/components/ui/Money";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAppStore } from "@/data/store";
import { formatDateSv, formatSek, todayIso } from "@/lib/format";
import type { VehicleCostCategory, VehicleStatus } from "@/types";

const COST_LABELS: Record<VehicleCostCategory, string> = {
  bransle: "Bränsle",
  service: "Service",
  besiktning: "Besiktning",
  deck: "Däck",
  parkering: "Parkering",
  forsakring: "Försäkring",
  finansiering: "Finansiering",
  ovrig: "Övrigt",
};

const DOC_TAGS = [
  { value: "forsakring", label: "Försäkring" },
  { value: "servicebok", label: "Servicebok" },
  { value: "kontrakt", label: "Kontrakt / finans" },
  { value: "besiktning", label: "Besiktning" },
  { value: "ovrig", label: "Övrigt" },
] as const;

function numOrNull(raw: string): number | null {
  if (!raw.trim()) return null;
  const n = Number(raw.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

export default function VehicleDetailPage() {
  const params = useParams<{ id: string }>();
  const {
    data,
    updateVehicle,
    addVehicleCost,
    archiveVehicleCost,
    addDocument,
  } = useAppStore();

  const vehicle = (data.vehicles ?? []).find((v) => v.id === params.id);

  const costs = useMemo(
    () =>
      (data.vehicleCosts ?? [])
        .filter((c) => c.vehicleId === params.id && !c.archivedAt)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [data.vehicleCosts, params.id],
  );

  const documents = useMemo(
    () =>
      (data.documents ?? []).filter(
        (d) =>
          !d.archivedAt &&
          d.linkedEntityType === "vehicle" &&
          d.linkedEntityId === params.id,
      ),
    [data.documents, params.id],
  );

  const [savedFlash, setSavedFlash] = useState("");

  // Grund
  const [reg, setReg] = useState(vehicle?.registrationNumber ?? "");
  const [model, setModel] = useState(vehicle?.model ?? "");
  const [status, setStatus] = useState<VehicleStatus>(vehicle?.status ?? "aktiv");
  const [year, setYear] = useState(
    vehicle?.year != null ? String(vehicle.year) : "",
  );
  const [mileage, setMileage] = useState(
    vehicle?.mileage != null ? String(vehicle.mileage) : "",
  );
  const [vin, setVin] = useState(vehicle?.vin ?? "");
  const [color, setColor] = useState(vehicle?.color ?? "");
  const [notes, setNotes] = useState(vehicle?.notes ?? "");

  // Datum
  const [serviceDue, setServiceDue] = useState(vehicle?.serviceDue ?? "");
  const [inspectionDue, setInspectionDue] = useState(
    vehicle?.inspectionDue ?? "",
  );
  const [insuranceDue, setInsuranceDue] = useState(vehicle?.insuranceDue ?? "");

  // Försäkring
  const [insuranceCompany, setInsuranceCompany] = useState(
    vehicle?.insuranceCompany ?? "",
  );
  const [insurancePolicyNumber, setInsurancePolicyNumber] = useState(
    vehicle?.insurancePolicyNumber ?? "",
  );
  const [insuranceType, setInsuranceType] = useState(
    vehicle?.insuranceType ?? "",
  );
  const [insuranceAnnualCost, setInsuranceAnnualCost] = useState(
    vehicle?.insuranceAnnualCost != null
      ? String(vehicle.insuranceAnnualCost)
      : "",
  );

  // Finans
  const [financeLender, setFinanceLender] = useState(
    vehicle?.financeLender ?? "",
  );
  const [financeRemaining, setFinanceRemaining] = useState(
    vehicle?.financeRemaining != null ? String(vehicle.financeRemaining) : "",
  );
  const [financeMonthly, setFinanceMonthly] = useState(
    vehicle?.financeMonthly != null ? String(vehicle.financeMonthly) : "",
  );
  const [financeInterest, setFinanceInterest] = useState(
    vehicle?.financeInterest != null ? String(vehicle.financeInterest) : "",
  );
  const [financeDueDate, setFinanceDueDate] = useState(
    vehicle?.financeDueDate ?? "",
  );
  const [financeNotes, setFinanceNotes] = useState(vehicle?.financeNotes ?? "");
  const [monthlyFixedCost, setMonthlyFixedCost] = useState(
    vehicle?.monthlyFixedCost != null ? String(vehicle.monthlyFixedCost) : "",
  );

  // Kostnad-form
  const [costDate, setCostDate] = useState(todayIso());
  const [costCategory, setCostCategory] =
    useState<VehicleCostCategory>("bransle");
  const [costAmount, setCostAmount] = useState("");
  const [costDescription, setCostDescription] = useState("");
  const [costError, setCostError] = useState("");

  // Dokument-form
  const [docName, setDocName] = useState("");
  const [docTag, setDocTag] = useState<(typeof DOC_TAGS)[number]["value"]>(
    "forsakring",
  );
  const [docNote, setDocNote] = useState("");
  const [docError, setDocError] = useState("");

  if (!vehicle || vehicle.archivedAt) {
    return (
      <div>
        <PageHeader title="Fordonet hittades inte" />
        <Link href="/fordon">
          <SecondaryButton type="button">Tillbaka</SecondaryButton>
        </Link>
      </div>
    );
  }

  function saveVehicle(e: FormEvent) {
    e.preventDefault();
    if (!vehicle) return;
    if (!reg.trim() || !model.trim()) return;
    updateVehicle(vehicle.id, {
      registrationNumber: reg.trim().toUpperCase(),
      model: model.trim(),
      status,
      year: numOrNull(year),
      mileage: numOrNull(mileage),
      vin: vin.trim() || null,
      color: color.trim() || null,
      notes: notes.trim(),
      serviceDue: serviceDue || null,
      inspectionDue: inspectionDue || null,
      insuranceDue: insuranceDue || null,
      insuranceCompany: insuranceCompany.trim() || null,
      insurancePolicyNumber: insurancePolicyNumber.trim() || null,
      insuranceType: insuranceType.trim() || null,
      insuranceAnnualCost: numOrNull(insuranceAnnualCost),
      financeLender: financeLender.trim() || null,
      financeRemaining: numOrNull(financeRemaining),
      financeMonthly: numOrNull(financeMonthly),
      financeInterest: numOrNull(financeInterest),
      financeDueDate: financeDueDate || null,
      financeNotes: financeNotes.trim() || null,
      monthlyFixedCost: numOrNull(monthlyFixedCost),
    });
    setSavedFlash("Sparat.");
    window.setTimeout(() => setSavedFlash(""), 2000);
  }

  function onAddCost(e: FormEvent) {
    e.preventDefault();
    if (!vehicle) return;
    const amount = numOrNull(costAmount);
    if (amount == null || amount < 0) {
      setCostError("Ange belopp.");
      return;
    }
    addVehicleCost({
      vehicleId: vehicle.id,
      date: costDate || todayIso(),
      category: costCategory,
      amount,
      description: costDescription.trim(),
    });
    setCostAmount("");
    setCostDescription("");
    setCostError("");
  }

  function onAddDoc(e: FormEvent) {
    e.preventDefault();
    if (!vehicle) return;
    if (!docName.trim()) {
      setDocError("Ange dokumentnamn.");
      return;
    }
    addDocument({
      fileName: docName.trim(),
      linkedEntityType: "vehicle",
      linkedEntityId: vehicle.id,
      tags: [docTag, ...(docNote.trim() ? [docNote.trim()] : [])],
      storageKey: null,
      origin: "manual",
    });
    setDocName("");
    setDocNote("");
    setDocError("");
  }

  const costsTotal = costs.reduce((s, c) => s + c.amount, 0);

  return (
    <div>
      <PageHeader
        title={vehicle.registrationNumber}
        description={`${vehicle.model} · bilkort`}
        action={
          <Link href="/fordon">
            <SecondaryButton type="button">Alla fordon</SecondaryButton>
          </Link>
        }
      />

      <form onSubmit={saveVehicle} className="space-y-6">
        <section className="rounded-[var(--radius)] border border-border bg-surface p-5">
          <h2 className="display text-xl font-semibold">Grunduppgifter</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Registreringsnummer">
              <TextInput value={reg} onChange={(e) => setReg(e.target.value)} />
            </Field>
            <Field label="Modell">
              <TextInput
                value={model}
                onChange={(e) => setModel(e.target.value)}
              />
            </Field>
            <Field label="Status">
              <SelectInput
                value={status}
                onChange={(e) => setStatus(e.target.value as VehicleStatus)}
              >
                <option value="aktiv">Aktiv</option>
                <option value="service">Service</option>
                <option value="avstalld">Avställd</option>
              </SelectInput>
            </Field>
            <Field label="Årsmodell">
              <TextInput
                inputMode="numeric"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="t.ex. 2021"
              />
            </Field>
            <Field label="Mätarställning (km)">
              <TextInput
                inputMode="numeric"
                value={mileage}
                onChange={(e) => setMileage(e.target.value)}
              />
            </Field>
            <Field label="Färg">
              <TextInput
                value={color}
                onChange={(e) => setColor(e.target.value)}
              />
            </Field>
            <Field label="VIN / chassinummer">
              <TextInput value={vin} onChange={(e) => setVin(e.target.value)} />
            </Field>
            <Field label="Fast månadskostnad (kr)" hint="Skatt, parkering m.m.">
              <TextInput
                inputMode="decimal"
                value={monthlyFixedCost}
                onChange={(e) => setMonthlyFixedCost(e.target.value)}
              />
            </Field>
          </div>
          <div className="mt-3">
            <Field label="Anteckningar">
              <TextArea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </Field>
          </div>
        </section>

        <section className="rounded-[var(--radius)] border border-border bg-surface p-5">
          <h2 className="display text-xl font-semibold">Viktiga datum</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <Field label="Nästa service">
              <TextInput
                type="date"
                value={serviceDue}
                onChange={(e) => setServiceDue(e.target.value)}
              />
            </Field>
            <Field label="Besiktning">
              <TextInput
                type="date"
                value={inspectionDue}
                onChange={(e) => setInspectionDue(e.target.value)}
              />
            </Field>
            <Field label="Försäkring förfaller">
              <TextInput
                type="date"
                value={insuranceDue}
                onChange={(e) => setInsuranceDue(e.target.value)}
              />
            </Field>
          </div>
        </section>

        <section className="rounded-[var(--radius)] border border-border bg-surface p-5">
          <h2 className="display text-xl font-semibold">Försäkring</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Bolag">
              <TextInput
                value={insuranceCompany}
                onChange={(e) => setInsuranceCompany(e.target.value)}
                placeholder="t.ex. If / Folksam"
              />
            </Field>
            <Field label="Policynummer">
              <TextInput
                value={insurancePolicyNumber}
                onChange={(e) => setInsurancePolicyNumber(e.target.value)}
              />
            </Field>
            <Field label="Typ">
              <TextInput
                value={insuranceType}
                onChange={(e) => setInsuranceType(e.target.value)}
                placeholder="t.ex. Halv / Hel"
              />
            </Field>
            <Field label="Årspremie (kr)">
              <TextInput
                inputMode="decimal"
                value={insuranceAnnualCost}
                onChange={(e) => setInsuranceAnnualCost(e.target.value)}
              />
            </Field>
          </div>
        </section>

        <section className="rounded-[var(--radius)] border border-border bg-surface p-5">
          <h2 className="display text-xl font-semibold">Finansiering / skuld</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Bilfinansiering eller leasing kvar att betala. Månadskostnad kan
            speglas i Kassaflöde som återkommande om du vill.
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Långivare / leasingbolag">
              <TextInput
                value={financeLender}
                onChange={(e) => setFinanceLender(e.target.value)}
              />
            </Field>
            <Field label="Kvarvarande skuld (kr)">
              <TextInput
                inputMode="decimal"
                value={financeRemaining}
                onChange={(e) => setFinanceRemaining(e.target.value)}
              />
            </Field>
            <Field label="Månadskostnad (kr)">
              <TextInput
                inputMode="decimal"
                value={financeMonthly}
                onChange={(e) => setFinanceMonthly(e.target.value)}
              />
            </Field>
            <Field label="Ränta / avgift (kr)" hint="Valfritt belopp">
              <TextInput
                inputMode="decimal"
                value={financeInterest}
                onChange={(e) => setFinanceInterest(e.target.value)}
              />
            </Field>
            <Field label="Nästa förfall">
              <TextInput
                type="date"
                value={financeDueDate}
                onChange={(e) => setFinanceDueDate(e.target.value)}
              />
            </Field>
          </div>
          <div className="mt-3">
            <Field label="Anteckning finans">
              <TextArea
                value={financeNotes}
                onChange={(e) => setFinanceNotes(e.target.value)}
              />
            </Field>
          </div>
        </section>

        <div className="flex flex-wrap items-center gap-3">
          <PrimaryButton type="submit">Spara bilkort</PrimaryButton>
          {savedFlash ? (
            <p className="text-sm text-ok" role="status">
              {savedFlash}
            </p>
          ) : null}
        </div>
      </form>

      <section className="mt-8 rounded-[var(--radius)] border border-border bg-surface p-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="display text-xl font-semibold">Kostnader</h2>
            <p className="mt-1 text-sm text-ink-muted">
              Loggade utgifter på bilen
              {costsTotal > 0 ? ` · totalt ${formatSek(costsTotal)}` : ""}.
            </p>
          </div>
        </div>

        <form onSubmit={onAddCost} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Datum">
              <TextInput
                type="date"
                value={costDate}
                onChange={(e) => setCostDate(e.target.value)}
              />
            </Field>
            <Field label="Kategori">
              <SelectInput
                value={costCategory}
                onChange={(e) =>
                  setCostCategory(e.target.value as VehicleCostCategory)
                }
              >
                {(Object.keys(COST_LABELS) as VehicleCostCategory[]).map(
                  (key) => (
                    <option key={key} value={key}>
                      {COST_LABELS[key]}
                    </option>
                  ),
                )}
              </SelectInput>
            </Field>
            <Field label="Belopp (kr)">
              <TextInput
                inputMode="decimal"
                value={costAmount}
                onChange={(e) => setCostAmount(e.target.value)}
              />
            </Field>
            <Field label="Beskrivning">
              <TextInput
                value={costDescription}
                onChange={(e) => setCostDescription(e.target.value)}
                placeholder="t.ex. Shell Circle K"
              />
            </Field>
          </div>
          {costError ? (
            <p className="text-sm text-danger" role="alert">
              {costError}
            </p>
          ) : null}
          <PrimaryButton type="submit">Lägg till kostnad</PrimaryButton>
        </form>

        <ul className="mt-4 divide-y divide-border rounded-[var(--radius)] border border-border">
          {costs.length === 0 ? (
            <li className="px-4 py-4 text-sm text-ink-muted">
              Inga kostnader registrerade ännu.
            </li>
          ) : (
            costs.map((c) => (
              <li
                key={c.id}
                className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-medium text-ink">
                    {COST_LABELS[c.category]}
                    {c.description ? ` · ${c.description}` : ""}
                  </p>
                  <p className="text-xs text-ink-muted">
                    {formatDateSv(c.date)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Money amount={c.amount} size="sm" />
                  <SecondaryButton
                    type="button"
                    onClick={() => archiveVehicleCost(c.id)}
                  >
                    Ta bort
                  </SecondaryButton>
                </div>
              </li>
            ))
          )}
        </ul>
      </section>

      <section className="mt-8 rounded-[var(--radius)] border border-border bg-surface p-5">
        <h2 className="display text-xl font-semibold">Dokumentation</h2>
        <p className="mt-1 text-sm text-ink-muted">
          Metadata för kontrakt, försäkringsbrev m.m. (fil lagras separat
          senare).
        </p>

        <form onSubmit={onAddDoc} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Dokumentnamn">
              <TextInput
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                placeholder="t.ex. forsakringsbrev-2026.pdf"
              />
            </Field>
            <Field label="Typ">
              <SelectInput
                value={docTag}
                onChange={(e) =>
                  setDocTag(e.target.value as typeof docTag)
                }
              >
                {DOC_TAGS.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </SelectInput>
            </Field>
            <Field label="Anteckning (valfritt)">
              <TextInput
                value={docNote}
                onChange={(e) => setDocNote(e.target.value)}
              />
            </Field>
          </div>
          {docError ? (
            <p className="text-sm text-danger" role="alert">
              {docError}
            </p>
          ) : null}
          <PrimaryButton type="submit">Registrera dokument</PrimaryButton>
        </form>

        <ul className="mt-4 divide-y divide-border rounded-[var(--radius)] border border-border">
          {documents.length === 0 ? (
            <li className="px-4 py-4 text-sm text-ink-muted">
              Inga dokument kopplade till fordonet.
            </li>
          ) : (
            documents.map((d) => (
              <li key={d.id} className="px-4 py-3">
                <p className="text-sm font-medium text-ink">{d.fileName}</p>
                <p className="text-xs text-ink-muted">
                  {formatDateSv(d.createdAt.slice(0, 10))}
                  {d.tags?.length ? ` · ${d.tags.join(" · ")}` : ""}
                </p>
              </li>
            ))
          )}
        </ul>
      </section>
    </div>
  );
}
