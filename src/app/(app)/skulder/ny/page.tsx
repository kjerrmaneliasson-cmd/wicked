"use client";

import { useState, type FormEvent } from "react";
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
import { addDaysIso, todayIso } from "@/lib/format";
import type { Priority, SupplierInvoiceStatus } from "@/types";

export default function NewDebtPage() {
  const router = useRouter();
  const { data, addSupplierInvoice } = useAppStore();
  const [supplierId, setSupplierId] = useState(data.suppliers[0]?.id ?? "");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [amount, setAmount] = useState("");
  const [interest, setInterest] = useState("0");
  const [dueDate, setDueDate] = useState(addDaysIso(todayIso(), 14));
  const [priority, setPriority] = useState<Priority>("normal");
  const [installment, setInstallment] = useState("");
  const [nextPaymentDate, setNextPaymentDate] = useState(
    addDaysIso(todayIso(), 14),
  );
  const [status, setStatus] = useState<SupplierInvoiceStatus>("planerad");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const originalAmount = Number(amount.replace(",", "."));
    const interestAmount = Number(interest.replace(",", ".")) || 0;
    const installmentAmount = Number(
      (installment || amount).replace(",", "."),
    );

    if (!supplierId || !invoiceNumber.trim()) {
      setError("Välj leverantör och ange fakturanummer.");
      return;
    }
    if (Number.isNaN(originalAmount) || originalAmount <= 0) {
      setError("Beloppet måste vara ett positivt tal.");
      return;
    }

    addSupplierInvoice({
      supplierId,
      invoiceNumber: invoiceNumber.trim(),
      originalAmount,
      remainingDebt: originalAmount,
      interest: interestAmount,
      dueDate,
      priority,
      installmentAmount,
      nextPaymentDate,
      status,
      notes: notes.trim() || undefined,
    });
    router.push("/skulder");
  }

  return (
    <div>
      <PageHeader
        title="Ny leverantörsskuld"
        description="Du kan ha flera fakturor till samma leverantör."
      />
      <form
        onSubmit={onSubmit}
        className="max-w-2xl space-y-4 rounded-[var(--radius)] border border-border bg-surface p-5"
      >
        <Field label="Leverantör">
          <SelectInput
            value={supplierId}
            onChange={(e) => setSupplierId(e.target.value)}
            required
          >
            {data.suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </SelectInput>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Fakturanummer">
            <TextInput
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              required
            />
          </Field>
          <Field label="Ursprungligt belopp (kr)">
            <TextInput
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Ränta (kr)">
            <TextInput
              inputMode="decimal"
              value={interest}
              onChange={(e) => setInterest(e.target.value)}
            />
          </Field>
          <Field label="Förfallodatum">
            <TextInput
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              required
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
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Avbetalningsbelopp (kr)">
            <TextInput
              inputMode="decimal"
              value={installment}
              onChange={(e) => setInstallment(e.target.value)}
              placeholder="Samma som belopp om tomt"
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
        <Field label="Anteckningar">
          <TextArea value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        {error ? (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <div className="flex sticky bottom-20 z-10 gap-2 bg-surface py-2 md:static">
          <PrimaryButton type="submit">Spara skuld</PrimaryButton>
          <Link href="/skulder">
            <SecondaryButton type="button">Avbryt</SecondaryButton>
          </Link>
        </div>
      </form>
    </div>
  );
}
