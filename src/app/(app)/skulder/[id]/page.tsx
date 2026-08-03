"use client";

import { use, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
import { todayIso } from "@/lib/format";
import { calcInstallmentAmount } from "@/lib/installment-plan";
import type { Priority, SupplierInvoiceStatus } from "@/types";

export default function EditDebtPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { data, updateSupplierInvoice, addSupplier } = useAppStore();
  const invoice = data.supplierInvoices.find(
    (i) => i.id === id && !i.archivedAt && !i.voidedAt,
  );

  const [supplierId, setSupplierId] = useState(invoice?.supplierId ?? "");
  const [newSupplierName, setNewSupplierName] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState(
    invoice?.invoiceNumber ?? "",
  );
  const [remainingDebt, setRemainingDebt] = useState(
    invoice ? String(invoice.remainingDebt).replace(".", ",") : "",
  );
  const [interest, setInterest] = useState(
    invoice ? String(invoice.interest || "").replace(".", ",") : "",
  );
  const [dueDate, setDueDate] = useState(invoice?.dueDate ?? todayIso());
  const [priority, setPriority] = useState<Priority>(
    invoice?.priority ?? "normal",
  );
  const [planPayment, setPlanPayment] = useState(
    Boolean(invoice?.nextPaymentDate && invoice.installmentAmount > 0),
  );
  const [planCount, setPlanCount] = useState(
    invoice?.installmentPlanCount != null
      ? String(invoice.installmentPlanCount)
      : "",
  );
  const [installmentsPaid, setInstallmentsPaid] = useState(
    invoice?.installmentsPaid != null ? String(invoice.installmentsPaid) : "0",
  );
  const [installment, setInstallment] = useState(
    invoice?.installmentAmount
      ? String(invoice.installmentAmount).replace(".", ",")
      : "",
  );
  const [nextPaymentDate, setNextPaymentDate] = useState(
    invoice?.nextPaymentDate ?? "",
  );
  const [status, setStatus] = useState<SupplierInvoiceStatus>(
    invoice?.status ?? "obeslutad",
  );
  const [notes, setNotes] = useState(invoice?.notes ?? "");
  const [error, setError] = useState("");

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

  if (!invoice) {
    return (
      <div>
        <PageHeader title="Skuld hittades inte" />
        <p className="text-sm text-ink-muted">
          Posten finns inte eller är arkiverad.
        </p>
        <Link href="/skulder" className="mt-4 inline-block text-accent underline">
          Tillbaka till skulder
        </Link>
      </div>
    );
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const debt = Number(remainingDebt.replace(",", "."));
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
    if (Number.isNaN(debt) || debt < 0) {
      setError("Kvarvarande skuld måste vara ett giltigt belopp.");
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
        (installment || remainingDebt).replace(",", "."),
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

    updateSupplierInvoice(id, {
      supplierId: resolvedSupplierId,
      invoiceNumber: invoiceNumber.trim(),
      remainingDebt: debt,
      interest: interestAmount,
      dueDate,
      priority,
      installmentAmount,
      nextPaymentDate: paymentDate,
      installmentPlanCount,
      installmentsPaid: paidCount,
      status:
        planPayment && status === "obeslutad" ? "planerad" : status,
      notes: notes.trim() || undefined,
    });
    router.push("/skulder");
  }

  return (
    <div>
      <PageHeader
        title="Ändra skuld"
        description="Uppdatera belopp, datum eller avbetalning."
      />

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
                setNewSupplierName("");
              }}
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
          <Field label="Ny leverantör">
            <TextInput
              value={newSupplierName}
              onChange={(e) => setNewSupplierName(e.target.value)}
              placeholder="t.ex. Beijer Bygg"
            />
          </Field>
        ) : null}

        <Field label="Fakturanummer">
          <TextInput
            value={invoiceNumber}
            onChange={(e) => setInvoiceNumber(e.target.value)}
            required
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Kvarvarande skuld (kr inkl. moms)">
            <TextInput
              inputMode="decimal"
              value={remainingDebt}
              onChange={(e) => {
                const v = e.target.value;
                setRemainingDebt(v);
                if (planPayment && planCount) {
                  syncInstallmentFromPlan(v, planCount, installmentsPaid);
                }
              }}
              required
            />
          </Field>
          <Field label="Ränta / avgift (kr)">
            <TextInput
              inputMode="decimal"
              value={interest}
              onChange={(e) => setInterest(e.target.value)}
            />
          </Field>
        </div>

        <Field label="Förfallodatum">
          <TextInput
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            required
          />
        </Field>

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
                  if (!nextPaymentDate) {
                    setNextPaymentDate(dueDate || todayIso());
                  }
                  const count = planCount || "4";
                  const paid = installmentsPaid || "0";
                  if (!planCount) setPlanCount(count);
                  if (!installmentsPaid) setInstallmentsPaid(paid);
                  syncInstallmentFromPlan(remainingDebt, count, paid);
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
                Ange antal delar och hur många som är betalda (t.ex. 1/4).
                Avmarkera för att ta bort nästa betalning från listan och
                prognosen.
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
                        remainingDebt,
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
                      syncInstallmentFromPlan(remainingDebt, planCount, v);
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

        <div className="flex flex-wrap gap-2">
          <PrimaryButton type="submit">Spara ändringar</PrimaryButton>
          <Link href="/skulder">
            <SecondaryButton type="button">Avbryt</SecondaryButton>
          </Link>
        </div>
      </form>
    </div>
  );
}
