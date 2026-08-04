"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { DiaryProjectPicker } from "@/components/invoices/DiaryProjectPicker";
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
import type { DiaryProjectSummary } from "@/lib/diary-invoice";
import { addDaysIso, todayIso } from "@/lib/format";
import type { InvoiceScanResult } from "@/lib/invoice-scan";
import {
  deductionRateForMode,
  isPrivateDeductionMode,
  ROT_DEDUCTION_RATE,
  RUT_DEDUCTION_RATE,
} from "@/lib/customer-invoice-tax";
import { formatPercent, formatSek } from "@/lib/format";
import type { CustomerInvoiceTaxMode, InvoiceStatus } from "@/types";

function attentionClass(active: boolean) {
  return active ? "ring-2 ring-warn/50 border-warn" : "";
}

export default function NewInvoicePage() {
  const router = useRouter();
  const { data, addCustomerInvoice, addCustomer, addProject } = useAppStore();
  const [customerId, setCustomerId] = useState(data.customers[0]?.id ?? "");
  const [newCustomerName, setNewCustomerName] = useState("");
  const [projectId, setProjectId] = useState(data.projects[0]?.id ?? "");
  const [newProjectName, setNewProjectName] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(todayIso());
  const [dueDate, setDueDate] = useState(addDaysIso(todayIso(), 30));
  const [amountExVat, setAmountExVat] = useState("");
  const [taxMode, setTaxMode] = useState<CustomerInvoiceTaxMode>("reverse_charge");
  const [rotLaborExVat, setRotLaborExVat] = useState("");
  const reverseCharge = taxMode === "reverse_charge";
  const [status, setStatus] = useState<InvoiceStatus>("skickad");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [diaryImportNote, setDiaryImportNote] = useState("");
  const [diaryWorkLogIds, setDiaryWorkLogIds] = useState<string[]>([]);

  function applyDiaryProject(summary: DiaryProjectSummary, diaryNotes: string) {
    setError("");
    setDiaryWorkLogIds(summary.workLogIds);
    setDiaryImportNote(
      `Hämtade ${summary.logCount} ofakturerade poster från ${summary.projectName} (${summary.totalExVat.toLocaleString("sv-SE")} kr exkl. moms). Arbete ${summary.laborExVat.toLocaleString("sv-SE")} kr = ROT-underlag.`,
    );
    setProjectId(summary.projectId);
    setNewProjectName("");
    if (summary.customerId) {
      setCustomerId(summary.customerId);
      setNewCustomerName("");
      setMissingFields((m) => m.filter((f) => f !== "customerName"));
    }
    if (summary.totalExVat > 0) {
      setAmountExVat(String(summary.totalExVat).replace(".", ","));
      setMissingFields((m) => m.filter((f) => f !== "amountExVat"));
    }
    // ROT söks bara på arbete — inte material/bil.
    setRotLaborExVat(String(summary.laborExVat).replace(".", ","));
    setNotes((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return diaryNotes;
      if (trimmed.includes("Hämtat från byggdagbok:")) return diaryNotes;
      return `${trimmed}\n\n${diaryNotes}`;
    });
  }

  function applyScan(result: InvoiceScanResult) {
    setMissingFields(result.missingFields);
    setWarnings(result.warnings);
    setError("");

    if (result.customerName) {
      const existing = data.customers.find(
        (c) =>
          c.name.trim().toLowerCase() === result.customerName!.trim().toLowerCase(),
      );
      if (existing) {
        setCustomerId(existing.id);
        setNewCustomerName("");
      } else {
        setCustomerId("");
        setNewCustomerName(result.customerName);
      }
    }

    if (result.projectName) {
      const existing = data.projects.find(
        (p) =>
          p.name.trim().toLowerCase() === result.projectName!.trim().toLowerCase(),
      );
      if (existing) {
        setProjectId(existing.id);
        setNewProjectName("");
      } else {
        setProjectId("");
        setNewProjectName(result.projectName);
      }
    }

    if (result.invoiceNumber) setInvoiceNumber(result.invoiceNumber);
    if (result.invoiceDate) setInvoiceDate(result.invoiceDate);
    if (result.dueDate) setDueDate(result.dueDate);
    if (result.amountExVat != null) {
      setAmountExVat(String(result.amountExVat).replace(".", ","));
    }
    if (result.notes) setNotes(result.notes);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const amount = Number(amountExVat.replace(",", "."));

    let resolvedCustomerId = customerId;
    if (!resolvedCustomerId) {
      if (!newCustomerName.trim()) {
        setError("Lägg till eller välj en kund.");
        return;
      }
      resolvedCustomerId = addCustomer(newCustomerName.trim());
    }

    let resolvedProjectId: string | null = projectId || null;
    if (!resolvedProjectId && newProjectName.trim()) {
      resolvedProjectId = addProject(newProjectName.trim(), resolvedCustomerId);
    }

    if (!invoiceNumber.trim()) {
      setError("Ange fakturanummer.");
      return;
    }
    if (Number.isNaN(amount) || amount <= 0) {
      setError("Belopp exklusive moms måste vara ett positivt tal.");
      return;
    }

    addCustomerInvoice(
      {
        customerId: resolvedCustomerId,
        projectId: resolvedProjectId,
        invoiceNumber: invoiceNumber.trim(),
        invoiceDate,
        dueDate,
        amountExVat: amount,
        reverseCharge,
        taxMode,
        rotApplicationStatus: isPrivateDeductionMode(taxMode)
          ? "skickad"
          : null,
        rotLaborExVat: isPrivateDeductionMode(taxMode)
          ? (() => {
              const labor = Number(
                (rotLaborExVat || String(amount)).replace(",", "."),
              );
              return Number.isNaN(labor)
                ? amount
                : Math.min(amount, Math.max(0, labor));
            })()
          : null,
        status,
        notes: notes.trim() || undefined,
      },
      diaryWorkLogIds.length > 0
        ? { workLogIds: diaryWorkLogIds }
        : undefined,
    );
    router.push("/fakturor");
  }

  const needs = (field: string) => fieldNeedsAttention(field, missingFields);
  const vatRate = data.settings.vatRatePercent || 25;
  const amountValue = Number(amountExVat.replace(",", ".")) || 0;
  const previewVat = reverseCharge ? 0 : amountValue * (vatRate / 100);
  const previewTotal = amountValue + previewVat;
  const previewRotLabor = (() => {
    if (!isPrivateDeductionMode(taxMode) || amountValue <= 0) return 0;
    const raw = rotLaborExVat.trim()
      ? Number(rotLaborExVat.replace(",", "."))
      : amountValue;
    if (Number.isNaN(raw)) return amountValue;
    return Math.min(amountValue, Math.max(0, raw));
  })();
  const deductionRate = deductionRateForMode(taxMode);
  const previewRot = Math.round(previewRotLabor * deductionRate * 100) / 100;

  return (
    <div>
      <PageHeader
        title="Ny kundfaktura"
        description="Mellan byggföretag gäller ofta omvänd moms. Belopp anges exkl. moms."
      />

      <div className="mb-4 max-w-2xl space-y-3">
        <DiaryProjectPicker data={data} onImport={applyDiaryProject} />
        <InvoiceScanPanel kind="customer" onParsed={applyScan} />
      </div>

      {diaryImportNote ? (
        <div
          className="mb-4 max-w-2xl rounded-[var(--radius)] border border-accent/25 bg-accent-soft/40 px-4 py-3 text-sm text-ink"
          role="status"
        >
          {diaryImportNote}
        </div>
      ) : null}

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
        {data.customers.length > 0 ? (
          <Field label="Kund">
            <SelectInput
              value={customerId}
              onChange={(e) => {
                setCustomerId(e.target.value);
                setMissingFields((m) => m.filter((f) => f !== "customerName"));
              }}
              className={attentionClass(needs("customerName") && !customerId)}
            >
              <option value="">Välj kund…</option>
              {data.customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </SelectInput>
          </Field>
        ) : null}
        {!customerId ? (
          <Field
            label={data.customers.length > 0 ? "Eller ny kund" : "Kund"}
            hint={
              needs("customerName")
                ? "Kunde inte läsas från bilden — fyll i kundnamnet."
                : "Skriv namnet på kunden du fakturerar."
            }
            error={
              needs("customerName") && !newCustomerName
                ? "Saknas från fotot"
                : undefined
            }
          >
            <TextInput
              value={newCustomerName}
              onChange={(e) => {
                setNewCustomerName(e.target.value);
                setMissingFields((m) => m.filter((f) => f !== "customerName"));
              }}
              placeholder="t.ex. Villa Andersson"
              className={attentionClass(needs("customerName"))}
            />
          </Field>
        ) : null}

        {data.projects.length > 0 ? (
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
        ) : null}
        {!projectId ? (
          <Field
            label={
              data.projects.length > 0 ? "Eller nytt projekt" : "Projekt (valfritt)"
            }
          >
            <TextInput
              value={newProjectName}
              onChange={(e) => setNewProjectName(e.target.value)}
              placeholder="t.ex. Kök & tillbyggnad"
            />
          </Field>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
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
              placeholder="t.ex. 2026-001"
              required
              className={attentionClass(needs("invoiceNumber"))}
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
          <Field
            label="Fakturadatum"
            error={needs("invoiceDate") ? "Kontrollera datumet" : undefined}
          >
            <TextInput
              type="date"
              value={invoiceDate}
              onChange={(e) => {
                setInvoiceDate(e.target.value);
                setMissingFields((m) => m.filter((f) => f !== "invoiceDate"));
              }}
              required
              className={attentionClass(needs("invoiceDate"))}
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
        <Field
          label="Belopp exklusive moms (kr)"
          hint={
            reverseCharge
              ? "Omvänd moms: kunden redovisar momsen — du tar inte ut moms på fakturan."
              : `Moms ${vatRate} % läggs på automatiskt.`
          }
          error={
            needs("amountExVat") && !amountExVat
              ? "Saknas eller osäkert från fotot"
              : undefined
          }
        >
          <TextInput
            inputMode="decimal"
            value={amountExVat}
            onChange={(e) => {
              setAmountExVat(e.target.value);
              setMissingFields((m) => m.filter((f) => f !== "amountExVat"));
            }}
            placeholder="t.ex. 25000"
            required
            className={attentionClass(needs("amountExVat"))}
          />
        </Field>

        <Field
          label="Moms / ROT / RUT"
          hint={`Omvänd = B2B. ROT ≈ ${formatPercent(ROT_DEDUCTION_RATE * 100)} och RUT ≈ ${formatPercent(RUT_DEDUCTION_RATE * 100)} av arbetskostnaden (privatperson).`}
        >
          <SelectInput
            value={taxMode}
            onChange={(e) =>
              setTaxMode(e.target.value as CustomerInvoiceTaxMode)
            }
          >
            <option value="reverse_charge">Omvänd moms (B2B)</option>
            <option value="rot">ROT (privatperson)</option>
            <option value="rut">RUT (privatperson)</option>
            <option value="standard">Vanlig moms</option>
          </SelectInput>
        </Field>

        {isPrivateDeductionMode(taxMode) ? (
          <Field
            label="Arbetskostnad exkl. moms"
            hint="Bara arbetskraft. Tomt = hela beloppet räknas som arbete."
          >
            <TextInput
              inputMode="decimal"
              value={rotLaborExVat}
              onChange={(e) => setRotLaborExVat(e.target.value)}
              placeholder={amountExVat || "Samma som fakturabelopp"}
            />
          </Field>
        ) : null}

        {amountValue > 0 ? (
          <p className="text-sm text-ink-muted">
            {reverseCharge ? (
              <>
                Att betala:{" "}
                <span className="font-medium text-ink">
                  {previewTotal.toLocaleString("sv-SE")} kr
                </span>{" "}
                (ingen moms på fakturan)
              </>
            ) : isPrivateDeductionMode(taxMode) ? (
              <>
                Moms {formatSek(previewVat)} · Totalt {formatSek(previewTotal)}
                {" · "}
                Eventuellt {taxMode === "rut" ? "RUT" : "ROT"} (
                {formatPercent(deductionRate * 100)} av arbete):{" "}
                <span className="font-medium text-warn">
                  {formatSek(previewRot)}
                </span>
              </>
            ) : (
              <>
                Moms {previewVat.toLocaleString("sv-SE")} kr · Totalt inkl. moms{" "}
                <span className="font-medium text-ink">
                  {previewTotal.toLocaleString("sv-SE")} kr
                </span>
              </>
            )}
          </p>
        ) : null}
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
        <div className="sticky bottom-20 z-10 flex gap-2 bg-surface py-2 md:static md:bottom-auto">
          <PrimaryButton type="submit">Spara faktura</PrimaryButton>
          <Link href="/fakturor">
            <SecondaryButton type="button">Avbryt</SecondaryButton>
          </Link>
        </div>
      </form>
    </div>
  );
}
