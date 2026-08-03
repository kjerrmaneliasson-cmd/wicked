"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BankCsvReminderBanner } from "@/components/bank/BankCsvReminderBanner";
import { BankLinksPanel } from "@/components/bank/BankLinksPanel";
import { BankTransactionBrowser } from "@/components/bank/BankTransactionBrowser";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  PrimaryButton,
  SecondaryButton,
} from "@/components/ui/FormField";
import { Money } from "@/components/ui/Money";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useAppStore } from "@/data/store";
import { analyzeBankTransactions } from "@/lib/bank/analyze";
import { bankTransactionFingerprint } from "@/lib/bank/categorize";
import { readCsvFileText } from "@/lib/bank/csv";
import { detectAndParseBankCsv } from "@/lib/bank/detect";
import { clearBankCsvReminderDismiss } from "@/lib/bank/reminder";
import { formatDateSv, formatSek } from "@/lib/format";
import type { BankParseResult } from "@/lib/bank/detect";

export default function BankPage() {
  const {
    data,
    importBankTransactions,
    syncBankAutomations,
    clearBankTransactions,
  } = useAppStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [preview, setPreview] = useState<BankParseResult | null>(null);
  const [updateBalance, setUpdateBalance] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const transactions = data.bankTransactions ?? [];
  const existingFingerprints = useMemo(
    () =>
      new Set(
        transactions.map((t) =>
          bankTransactionFingerprint({
            bookedDate: t.bookedDate,
            amount: t.amount,
            reference: t.reference,
            text: t.text,
            transactionDate: t.transactionDate,
            valueDate: t.valueDate,
          }),
        ),
      ),
    [transactions],
  );
  const previewStats = useMemo(() => {
    if (!preview) return null;
    let neu = 0;
    let known = 0;
    for (const row of preview.rows) {
      if (existingFingerprints.has(row.fingerprint)) known += 1;
      else neu += 1;
    }
    return { neu, known, total: preview.rows.length };
  }, [preview, existingFingerprints]);
  const analysis = useMemo(
    () => analyzeBankTransactions(transactions),
    [transactions],
  );

  async function onFile(file: File | null) {
    if (!file) return;
    setError("");
    setInfo("");
    setPreview(null);
    setBusy(true);
    try {
      const text = await readCsvFileText(file);
      const parsed = detectAndParseBankCsv(text);
      setPreview(parsed);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kunde inte läsa filen.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function confirmImport() {
    if (!preview) return;
    const { added, skipped, recurringAdded, paymentsApplied } =
      importBankTransactions({
        rows: preview.rows,
        updateBalance,
        latestBalance: preview.latestBalance,
      });
    clearBankCsvReminderDismiss();
    const autoBits = [
      recurringAdded
        ? `${recurringAdded} återkommande till kassaflödet`
        : null,
      paymentsApplied
        ? `${paymentsApplied} säkra fakturabetalningar`
        : null,
    ].filter(Boolean);
    setInfo(
      `Importerade ${added} nya poster` +
        (skipped ? ` (${skipped} fanns redan)` : "") +
        (updateBalance && preview.latestBalance != null
          ? `. Kontosaldo uppdaterat till ${formatSek(preview.latestBalance)}`
          : "") +
        (autoBits.length ? `. Auto: ${autoBits.join(", ")}` : ".") +
        " Justera manuellt under Kassaflöde eller Bank om något ska ändras.",
    );
    setPreview(null);
  }

  useEffect(() => {
    if ((data.bankTransactions ?? []).length === 0) return;
    const r = syncBankAutomations();
    if (r.recurringAdded || r.paymentsApplied) {
      setInfo(
        `Auto från bank: ${r.recurringAdded} återkommande` +
          (r.paymentsApplied
            ? `, ${r.paymentsApplied} fakturabetalningar`
            : "") +
          ". Du kan justera under Kassaflöde / Fakturor.",
      );
    }
    // Kör en gång när sidan öppnas med befintlig bankdata
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <PageHeader
        title="Bank"
        description="Ladda upp CSV — Wicked uppdaterar saldo, lägger återkommande kostnader i kassaflödet och matchar säkra fakturabetalningar automatiskt. Justera manuellt när du vill."
      />

      <BankCsvReminderBanner />

      <div className="mb-6 rounded-[var(--radius)] border border-dashed border-border bg-surface px-4 py-5">
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => void onFile(e.target.files?.[0] ?? null)}
        />
        <p className="text-sm font-medium text-ink">
          Importera transaktioner (CSV)
        </p>
        <p className="mt-1 text-xs text-ink-muted">
          I internetbanken: konto → Ladda ner → Exportera csv. Poster som redan
          finns hoppas över — bara nya läggs till. Just nu: Swedbank/Sparbanken.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <PrimaryButton
            type="button"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
          >
            {busy ? "Läser…" : "Välj CSV-fil"}
          </PrimaryButton>
          {transactions.length > 0 ? (
            <SecondaryButton
              type="button"
              onClick={() => setConfirmClear(true)}
            >
              Rensa importerade
            </SecondaryButton>
          ) : null}
        </div>
        {error ? (
          <p className="mt-3 text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
        {info ? (
          <p className="mt-3 text-sm text-ok" role="status">
            {info}
          </p>
        ) : null}
      </div>

      {preview ? (
        <div className="mb-6 space-y-4 rounded-[var(--radius)] border border-accent/30 bg-accent-soft/40 px-4 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge label={preview.sourceLabel} tone="ok" />
            <p className="text-sm text-ink-muted">
              {previewStats
                ? `${previewStats.neu} nya · ${previewStats.known} fanns redan · ${previewStats.total} i filen`
                : `${preview.rows.length} poster`}
              {preview.periodHint ? ` · ${preview.periodHint}` : ""}
              {preview.latestBalance != null
                ? ` · saldo ${formatSek(preview.latestBalance)}`
                : ""}
            </p>
          </div>
          {previewStats && previewStats.known > 0 ? (
            <p className="text-sm text-ink-muted">
              Befintliga poster skrivs inte över — bara de {previewStats.neu}{" "}
              nya importeras.
            </p>
          ) : null}
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              className="mt-1 h-5 w-5 accent-[var(--accent)]"
              checked={updateBalance}
              onChange={(e) => setUpdateBalance(e.target.checked)}
            />
            <span className="text-sm text-ink">
              Uppdatera kontosaldo i Inställningar
              {preview.latestBalance != null
                ? ` till ${formatSek(preview.latestBalance)}`
                : ""}
            </span>
          </label>
          <div className="max-h-48 overflow-auto rounded border border-border bg-surface text-sm">
            <table className="w-full text-left">
              <thead className="sticky top-0 bg-surface-muted text-xs text-ink-muted">
                <tr>
                  <th className="px-2 py-1.5">Datum</th>
                  <th className="px-2 py-1.5">Referens</th>
                  <th className="px-2 py-1.5 text-right">Belopp</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.slice(0, 8).map((r) => (
                  <tr key={r.fingerprint} className="border-t border-border">
                    <td className="px-2 py-1.5 whitespace-nowrap">
                      {r.bookedDate}
                    </td>
                    <td className="px-2 py-1.5 truncate max-w-[12rem]">
                      {r.reference || r.text}
                    </td>
                    <td className="px-2 py-1.5 text-right tabular">
                      {formatSek(r.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {preview.rows.length > 8 ? (
              <p className="border-t border-border px-2 py-1.5 text-xs text-ink-muted">
                …och {preview.rows.length - 8} till
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2">
            <PrimaryButton
              type="button"
              onClick={confirmImport}
              disabled={previewStats != null && previewStats.neu === 0}
            >
              {previewStats && previewStats.neu === 0
                ? "Inga nya poster"
                : previewStats
                  ? `Importera ${previewStats.neu} nya`
                  : "Importera"}
            </PrimaryButton>
            <SecondaryButton type="button" onClick={() => setPreview(null)}>
              Avbryt
            </SecondaryButton>
          </div>
        </div>
      ) : null}

      {transactions.length === 0 && !preview ? (
        <p className="text-sm text-ink-muted">
          Inga banktransaktioner importerade ännu.
        </p>
      ) : null}

      {transactions.length > 0 ? (
        <div className="space-y-6">
          <BankLinksPanel />

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat
              label="På kontot (senaste i fil)"
              amount={analysis.latestBalance ?? data.settings.bankBalance}
              tone={
                (analysis.latestBalance ?? data.settings.bankBalance) < 0
                  ? "danger"
                  : "default"
              }
            />
            <Stat label="In (period)" amount={analysis.totalIn} tone="ok" />
            <Stat label="Ut (period)" amount={analysis.totalOut} tone="danger" />
            <Stat
              label="Netto"
              amount={analysis.net}
              tone={analysis.net < 0 ? "danger" : "ok"}
            />
          </div>
          {analysis.fromDate && analysis.toDate ? (
            <p className="text-xs text-ink-muted">
              Period {formatDateSv(analysis.fromDate)} –{" "}
              {formatDateSv(analysis.toDate)} · {transactions.length} poster ·
              saldo i appen: {formatSek(data.settings.bankBalance)}
            </p>
          ) : null}

          <section>
            <h2 className="mb-2 text-lg font-semibold text-ink">Råd</h2>
            <ul className="space-y-2">
              {analysis.tips.map((tip) => (
                <li
                  key={tip.id}
                  className="rounded-[var(--radius)] border border-border bg-surface px-4 py-3"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge
                      label={
                        tip.priority === "high"
                          ? "Viktigt"
                          : tip.priority === "medium"
                            ? "Kolla"
                            : "Tips"
                      }
                      tone={
                        tip.priority === "high"
                          ? "danger"
                          : tip.priority === "medium"
                            ? "warn"
                            : "neutral"
                      }
                    />
                    <p className="font-medium text-ink">{tip.title}</p>
                  </div>
                  <p className="mt-1 text-sm text-ink-muted">{tip.body}</p>
                </li>
              ))}
            </ul>
          </section>

          <BankTransactionBrowser transactions={transactions} />

          <section>
            <h2 className="mb-2 text-lg font-semibold text-ink">
              Största utbetalningar
            </h2>
            <ul className="divide-y divide-border rounded-[var(--radius)] border border-border bg-surface">
              {analysis.topOutflows.map((row) => (
                <li
                  key={row.key}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{row.key}</p>
                    <p className="text-xs text-ink-muted">{row.count} ggr</p>
                  </div>
                  <Money amount={row.out} size="sm" tone="danger" />
                </li>
              ))}
            </ul>
          </section>

          {analysis.byMonth.length > 0 ? (
            <section>
              <h2 className="mb-2 text-lg font-semibold text-ink">Per månad</h2>
              <ul className="divide-y divide-border rounded-[var(--radius)] border border-border bg-surface">
                {analysis.byMonth.map((m) => (
                  <li
                    key={m.month}
                    className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-3 px-4 py-3 text-sm"
                  >
                    <span className="font-medium">{m.month}</span>
                    <Money amount={m.in} size="sm" tone="ok" />
                    <Money amount={m.out} size="sm" tone="danger" />
                    <Money
                      amount={m.net}
                      size="sm"
                      tone={m.net < 0 ? "danger" : "ok"}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmClear}
        title="Rensa bankimport?"
        description="Tar bort alla importerade banktransaktioner. Kontosaldot i Inställningar ändras inte."
        confirmLabel="Rensa"
        danger
        onConfirm={() => {
          clearBankTransactions();
          setConfirmClear(false);
          setInfo("Banktransaktioner rensade.");
        }}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
}

function Stat({
  label,
  amount,
  tone,
}: {
  label: string;
  amount: number;
  tone: "default" | "ok" | "danger";
}) {
  return (
    <div className="rounded-[var(--radius)] border border-border bg-surface px-4 py-3">
      <p className="text-xs text-ink-muted">{label}</p>
      <Money amount={amount} size="lg" tone={tone} />
    </div>
  );
}
