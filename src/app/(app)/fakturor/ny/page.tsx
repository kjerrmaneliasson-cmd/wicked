"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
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
import type { InvoiceStatus } from "@/types";

export default function NewInvoicePage() {
  const router = useRouter();
  const { data, addCustomerInvoice } = useAppStore();
  const [customerId, setCustomerId] = useState(data.customers[0]?.id ?? "");
  const [projectId, setProjectId] = useState(data.projects[0]?.id ?? "");
  const [invoiceNumber, setInvoiceNumber] = useState("2026-016");
  const [invoiceDate, setInvoiceDate] = useState(todayIso());
  const [dueDate, setDueDate] = useState(addDaysIso(todayIso(), 30));
  const [amountExVat, setAmountExVat] = useState("25000");
  const [status, setStatus] = useState<InvoiceStatus>("skickad");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const amount = Number(amountExVat.replace(",", "."));
    if (!customerId || !invoiceNumber.trim()) {
      setError("Välj kund och ange fakturanummer.");
      return;
    }
    if (Number.isNaN(amount) || amount <= 0) {
      setError("Belopp exklusive moms måste vara ett positivt tal.");
      return;
    }

    addCustomerInvoice({
      customerId,
      projectId: projectId || null,
      invoiceNumber: invoiceNumber.trim(),
      invoiceDate,
      dueDate,
      amountExVat: amount,
      status,
      notes: notes.trim() || undefined,
    });
    router.push("/fakturor");
  }

  return (
    <div>
      <PageHeader
        title="Ny kundfaktura"
        description="Fyll i det viktigaste. Moms räknas automatiskt utifrån dina inställningar."
      />
      <form
        onSubmit={onSubmit}
        className="max-w-2xl space-y-4 rounded-[var(--radius)] border border-border bg-surface p-5"
      >
        <Field label="Kund">
          <SelectInput
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            required
          >
            {data.customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </SelectInput>
        </Field>
        <Field label="Projekt">
          <SelectInput
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
          >
            <option value="">Inget projekt</option>
            {data.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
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
          <Field label="Status">
            <SelectInput
              value={status}
              onChange={(e) => setStatus(e.target.value as InvoiceStatus)}
            >
              <option value="utkast">Utkast</option>
              <option value="skickad">Skickad</option>
              <option value="delbetald">Delvis betald</option>
              <option value="betald">Betald</option>
              <option value="forfallen">Förfallen</option>
              <option value="bestridd">Bestridd</option>
            </SelectInput>
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Fakturadatum">
            <TextInput
              type="date"
              value={invoiceDate}
              onChange={(e) => setInvoiceDate(e.target.value)}
              required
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
        <Field
          label="Belopp exklusive moms (kr)"
          hint={`Moms ${data.settings.vatRatePercent} % läggs på automatiskt.`}
        >
          <TextInput
            inputMode="decimal"
            value={amountExVat}
            onChange={(e) => setAmountExVat(e.target.value)}
            required
          />
        </Field>
        <Field label="Anteckningar">
          <TextArea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Valfritt"
          />
        </Field>
        {error ? (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <div className="flex sticky bottom-20 z-10 gap-2 bg-surface py-2 md:static md:bottom-auto">
          <PrimaryButton type="submit">Spara faktura</PrimaryButton>
          <Link href="/fakturor">
            <SecondaryButton type="button">Avbryt</SecondaryButton>
          </Link>
        </div>
      </form>
    </div>
  );
}
