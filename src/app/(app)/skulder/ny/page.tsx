"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  InvoiceScanPanel,
  fieldNeedsAttention,
} from "@/components/invoices/InvoiceScanPanel";
import {
  Field,
  PrimaryButton,
  SecondaryButton,
  SelectInput,
  TextArea,
  TextInput,
} from "@/components/ui/FormField";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAppStore } from "@/data/store";
import { addDaysIso, todayIso } from "@/lib/format";
import { calcInstallmentAmount } from "@/lib/installment-plan";
import type { InvoiceScanResult } from "@/lib/invoice-scan";
import type { Priority, SupplierInvoiceStatus } from "@/types";

function attentionClass(active: boolean) {
  return active ? "ring-2 ring-warn/50 border-warn" : "";
}

export default function NewDebtPage() {
  const router = useRouter();
  const { data, addSupplierInvoice, addSupplier } = useAppStore();
  const [supplierId, setSupplierId] = useState(data.suppliers[0]?.id ?? "");
  const [newSupplierName, setNewSupplierName] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [amountExVat, setAmountExVat] = useState("");
  const [amountIncVat, setAmountIncVat] = useState("");
  const [interest, setInterest] = useState("");
  const [dueDate, setDueDate] = useState(addDaysIso(todayIso(), 14));
  const [priority, setPriority] = useState<Priority>("normal");
  const [planPayment, setPlanPayment] = useState(false);
  const [planCount, setPlanCount] = useState("");
  const [installmentsPaid, setInstallmentsPaid] = useState("0");
  const [installment, setInstallment] = useState("");
  const [nextPaymentDate, setNextPaymentDate] = useState("");
  const [status, setStatus] = useState<SupplierInvoiceStatus>("obeslutad");

  function syncInstallmentFromPlan(
    amountRaw: string,
    countRaw: string,
    paidRaw: string,
  ) {
    const remaining = Number(amountRaw.replace(",", "."));
    const count = Number(countRaw);
    const paid = Number(paidRaw);
    const next = calcInstallmentAmount(remaining, count, paid);
    if (next != null) {
      setInstallment(String(next).replace(".", ","));
    }
  }
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);

  function applyScan(result: InvoiceScanResult) {
    setMissingFields(result.missingFields);
    setWarnings(result.warnings);
    setError("");

    if (result.supplierName) {
      const existing = data.suppliers.find(
        (s) =>
          s.name.trim().toLowerCase() ===
          result.supplierName!.trim().toLowerCase(),
      );
      if (existing) {
        setSupplierId(existing.id);
        setNewSupplierName("");
      } else {
        setSupplierId("");
        setNewSupplierName(result.supplierName);
      }
    }

    if (result.invoiceNumber) setInvoiceNumber(result.invoiceNumber);
    if (result.dueDate) {
      setDueDate(result.dueDate);
    } else if (result.invoiceDate) {
      setDueDate(result.invoiceDate);
    }

    const vatRate = (data.settings.vatRatePercent || 25) / 100;
    let ex = result.amountExVat;
    let inc = result.amountIncVat;

    if (ex == null && inc != null) {
      ex = Math.round((inc / (1 + vatRate)) * 100) / 100;
    }
    if (inc == null && ex != null) {
      inc = Math.round(ex * (1 + vatRate) * 100) / 100;
    }
    if (ex != null && inc == null && result.vatAmount != null) {
      inc = Math.round((ex + result.vatAmount) * 100) / 100;
    }

    if (ex != null) setAmountExVat(String(ex).replace(".", ","));
    if (inc != null) setAmountIncVat(String(inc).replace(".", ","));
    if (ex != null || inc != null) setInstallment("");
    if (result.notes) setNotes(result.notes);
  }

  function syncFromExVat(raw: string) {
    setAmountExVat(raw);
    setMissingFields((m) =>
      m.filter((f) => f !== "amountExVat" && f !== "amountIncVat"),
    );
    const ex = Number(raw.replace(",", "."));
    const rate = (data.settings.vatRatePercent || 25) / 100;
    if (!Number.isNaN(ex) && ex > 0) {
      setAmountIncVat(String(Math.round(ex * (1 + rate) * 100) / 100).replace(".", ","));
    }
  }

  function syncFromIncVat(raw: string) {
    setAmountIncVat(raw);
    setMissingFields((m) =>
      m.filter((f) => f !== "amountExVat" && f !== "amountIncVat"),
    );
    const inc = Number(raw.replace(",", "."));
    const rate = (data.settings.vatRatePercent || 25) / 100;
    if (!Number.isNaN(inc) && inc > 0) {
      setAmountExVat(
        String(Math.round((inc / (1 + rate)) * 100) / 100).replace(".", ","),
      );
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const originalAmount = Number(amountIncVat.replace(",", "."));
    const interestAmount = Number(interest.replace(",", ".")) || 0;

    let resolvedSupplierId = supplierId;
    if (!resolvedSupplierId) {
      if (!newSupplierName.trim()) {
        setError("Lägg till eller välj en leverantör.");
        return;
      }
      resolvedSupplierId = addSupplier(newSupplierName.trim());
    }

    if (!invoiceNumber.trim()) {
      setError("Ange fakturanummer.");
      return;
    }
    if (Number.isNaN(originalAmount) || originalAmount <= 0) {
      setError("Belopp inklusive moms måste vara ett positivt tal.");
      return;
    }

    let installmentAmount = 0;
    let paymentDate: string | null = null;
    let installmentPlanCount: number | null = null;
    let paidCount: number | null = null;
    if (planPayment) {
      const count = Number(planCount);
      const paid = Number(installmentsPaid || "0");
      if (!Number.isInteger(count) || count < 1) {
        setError("Ange hur många delbetalningar totalt (heltal, minst 1).");
        return;
      }
      if (!Number.isInteger(paid) || paid < 0 || paid >= count) {
        setError(
          "Ange hur många delbetalningar som är betalda (0 till totalt − 1).",
        );
        return;
      }
      installmentPlanCount = count;
      paidCount = paid;
      installmentAmount = Number(
        (installment || amountIncVat).replace(",", "."),
      );
      if (Number.isNaN(installmentAmount) || installmentAmount <= 0) {
        setError("Ange ett giltigt avbetalningsbelopp.");
        return;
      }
      if (!nextPaymentDate) {
        setError("Ange nästa betalningsdatum för avbetalningen.");
        return;
      }
      paymentDate = nextPaymentDate;
    }

    addSupplierInvoice({
      supplierId: resolvedSupplierId,
      invoiceNumber: invoiceNumber.trim(),
      originalAmount,
      remainingDebt: originalAmount,
      interest: interestAmount,
      dueDate,
      priority,
      installmentAmount,
      nextPaymentDate: paymentDate,
      installmentPlanCount,
      installmentsPaid: paidCount,
      status: planPayment && status === "obeslutad" ? "planerad" : status,
      notes: notes.trim() || undefined,
    });
    router.push("/skulder");
  }

  const needs = (field: string) => fieldNeedsAttention(field, missingFields);

  return (
    <div>
      <PageHeader
        title="Ny leverantörsskuld"
        description="Fota leverantörsfakturan eller fyll i manuellt. Du kan ha flera fakturor till samma leverantör."
      />

      <div className="mb-4 max-w-2xl">
        <InvoiceScanPanel kind="supplier" onParsed={applyScan} />
      </div>

      {warnings.length > 0 ? (
        <div className="mb-4 max-w-2xl rounded-[var(--radius)] border border-warn/30 bg-warn-soft px-4 py-3 text-sm text-ink">
          <p className="font-medium">Jag var osäker på en del:</p>
          <ul className="mt-1 list-disc pl-5 text-ink-muted">
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <form
        onSubmit={onSubmit}
        className="max-w-2xl space-y-4 rounded-[var(--radius)] border border-border bg-surface p-5"
      >
        {data.suppliers.length > 0 ? (
          <Field label="Leverantör">
            <SelectInput
              value={supplierId}
              onChange={(e) => {
                setSupplierId(e.target.value);
                setMissingFields((m) => m.filter((f) => f !== "supplierName"));
              }}
              className={attentionClass(needs("supplierName") && !supplierId)}
            >
              <option value="">Välj leverantör…</option>
              {data.suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </SelectInput>
          </Field>
        ) : null}
        {!supplierId ? (
          <Field
            label={
              data.suppliers.length > 0 ? "Eller ny leverantör" : "Leverantör"
            }
            error={
              needs("supplierName") && !newSupplierName
                ? "Saknas från fotot"
                : undefined
            }
          >
            <TextInput
              value={newSupplierName}
              onChange={(e) => {
                setNewSupplierName(e.target.value);
                setMissingFields((m) => m.filter((f) => f !== "supplierName"));
              }}
              placeholder="t.ex. Byggmaterial AB"
              className={attentionClass(needs("supplierName"))}
            />
          </Field>
        ) : null}

        <Field
          label="Fakturanummer"
          error={
            needs("invoiceNumber") && !invoiceNumber
              ? "Saknas från fotot"
              : undefined
          }
        >
          <TextInput
            value={invoiceNumber}
            onChange={(e) => {
              setInvoiceNumber(e.target.value);
              setMissingFields((m) => m.filter((f) => f !== "invoiceNumber"));
            }}
            required
            className={attentionClass(needs("invoiceNumber"))}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Belopp exklusive moms (kr)"
            error={
              needs("amountExVat") && !amountExVat
                ? "Saknas eller osäkert från fotot"
                : undefined
            }
          >
            <TextInput
              inputMode="decimal"
              value={amountExVat}
              onChange={(e) => syncFromExVat(e.target.value)}
              placeholder="t.ex. 33600"
              className={attentionClass(needs("amountExVat"))}
            />
          </Field>
          <Field
            label="Belopp inklusive moms (kr)"
            hint={`Det du betalar. Moms ${data.settings.vatRatePercent || 25} % räknas om när du ändrar något fält.`}
            error={
              needs("amountIncVat") && !amountIncVat
                ? "Saknas eller osäkert från fotot"
                : undefined
            }
          >
            <TextInput
              inputMode="decimal"
              value={amountIncVat}
              onChange={(e) => syncFromIncVat(e.target.value)}
              placeholder="t.ex. 42000"
              required
              className={attentionClass(
                needs("amountIncVat") ||
                  (needs("amountExVat") && !amountIncVat),
              )}
            />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Ränta (kr)">
            <TextInput
              inputMode="decimal"
              value={interest}
              onChange={(e) => setInterest(e.target.value)}
              placeholder="t.ex. 0"
            />
          </Field>
          <Field
            label="Förfallodatum"
            error={needs("dueDate") ? "Kontrollera datumet" : undefined}
          >
            <TextInput
              type="date"
              value={dueDate}
              onChange={(e) => {
                setDueDate(e.target.value);
                setMissingFields((m) => m.filter((f) => f !== "dueDate"));
              }}
              required
              className={attentionClass(needs("dueDate"))}
            />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Prioritet">
            <SelectInput
              value={priority}
              onChange={(e) => setPriority(e.target.value as Priority)}
            >
              <option value="kritisk">Kritisk</option>
              <option value="hog">Hög</option>
              <option value="normal">Normal</option>
              <option value="lag">Låg</option>
            </SelectInput>
          </Field>
          <Field label="Status">
            <SelectInput
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as SupplierInvoiceStatus)
              }
            >
              <option value="obeslutad">Ej planerad</option>
              <option value="planerad">Planerad</option>
              <option value="delbetald">Delvis betald</option>
              <option value="betald">Betald</option>
              <option value="forfallen">Förfallen</option>
            </SelectInput>
          </Field>
        </div>
        <div className="rounded-[var(--radius)] border border-border bg-surface-muted/40 px-4 py-3">
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              className="mt-1 h-5 w-5 accent-[var(--accent)]"
              checked={planPayment}
              onChange={(e) => {
                const on = e.target.checked;
                setPlanPayment(on);
                if (on) {
                  if (!nextPaymentDate) setNextPaymentDate(dueDate || todayIso());
                  if (!planCount) setPlanCount("4");
                  if (!installmentsPaid) setInstallmentsPaid("0");
                  syncInstallmentFromPlan(
                    amountIncVat,
                    planCount || "4",
                    installmentsPaid || "0",
                  );
                  if (status === "obeslutad") setStatus("planerad");
                } else {
                  setNextPaymentDate("");
                  setInstallment("");
                  setPlanCount("");
                  setInstallmentsPaid("0");
                }
              }}
            />
            <span>
              <span className="block text-sm font-medium text-ink">
                Planera avbetalning / återkommande betalning
              </span>
              <span className="mt-0.5 block text-xs text-ink-muted">
                Ange antal delar (t.ex. 4) och hur många som är betalda (t.ex.
                1 → 1/4). Beloppet räknas ut automatiskt.
              </span>
            </span>
          </label>
          {planPayment ? (
            <div className="mt-3 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Antal delbetalningar totalt"
                  hint="t.ex. 4 om skulden delas i fyra"
                >
                  <TextInput
                    inputMode="numeric"
                    value={planCount}
                    onChange={(e) => {
                      const v = e.target.value;
                      setPlanCount(v);
                      syncInstallmentFromPlan(
                        amountIncVat,
                        v,
                        installmentsPaid,
                      );
                    }}
                    placeholder="4"
                  />
                </Field>
                <Field
                  label="Redan betalda"
                  hint={
                    planCount && installmentsPaid !== ""
                      ? `${installmentsPaid || "0"}/${planCount} betalda · nästa är del ${Number(installmentsPaid || "0") + 1}`
                      : "t.ex. 1 om en del redan är betald"
                  }
                >
                  <TextInput
                    inputMode="numeric"
                    value={installmentsPaid}
                    onChange={(e) => {
                      const v = e.target.value;
                      setInstallmentsPaid(v);
                      syncInstallmentFromPlan(amountIncVat, planCount, v);
                    }}
                    placeholder="0"
                  />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Avbetalningsbelopp (kr)"
                  hint="Räknas från kvarvarande / kvarvarande delar — kan ändras"
                >
                  <TextInput
                    inputMode="decimal"
                    value={installment}
                    onChange={(e) => setInstallment(e.target.value)}
                    placeholder="t.ex. 12500"
                  />
                </Field>
                <Field label="Nästa betalningsdatum">
                  <TextInput
                    type="date"
                    value={nextPaymentDate}
                    onChange={(e) => setNextPaymentDate(e.target.value)}
                  />
                </Field>
              </div>
            </div>
          ) : null}
        </div>
        <Field label="Anteckningar">
          <TextArea value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        {error ? (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <div className="sticky bottom-20 z-10 flex gap-2 bg-surface py-2 md:static">
          <PrimaryButton type="submit">Spara skuld</PrimaryButton>
          <Link href="/skulder">
            <SecondaryButton type="button">Avbryt</SecondaryButton>
          </Link>
        </div>
      </form>
    </div>
  );
}
