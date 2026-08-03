"use client";

import Link from "next/link";
import { useMemo, useState, startTransition } from "react";
import {
  PrimaryButton,
  SecondaryButton,
  TextInput,
} from "@/components/ui/FormField";
import {
  buildLocalCashTips,
  type CashAdvicePayload,
  type CashTip,
} from "@/lib/cash-tips";

function adviceKey(payload: CashAdvicePayload) {
  const s = payload.summary;
  return [
    s.freeMoney,
    s.roomToAct,
    s.bankBalance,
    s.customerReceivables,
    s.overdueCustomerInvoices,
    s.supplierDebtTotal,
    s.creditAvailable,
    s.vatToReserve,
    s.paymentsNext30Days,
    payload.openInvoiceCount,
    payload.draftInvoiceCount,
    payload.unpaidDiaryHint ? 1 : 0,
    payload.lastBankImportAt ?? "",
    payload.bankTransactionCount ?? 0,
  ].join("|");
}

function priorityLabel(priority: CashTip["priority"]) {
  if (priority === "high") return "Gör först";
  if (priority === "medium") return "Bra nästa steg";
  return "Håll rutinen";
}

function priorityClass(priority: CashTip["priority"]) {
  if (priority === "high") return "bg-danger-soft text-danger";
  if (priority === "medium") return "bg-warn-soft text-warn";
  return "bg-ok-soft text-ok";
}

export function CashAdvicePanel({ payload }: { payload: CashAdvicePayload }) {
  const key = adviceKey(payload);
  const localTips = useMemo(
    () => buildLocalCashTips(payload),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );

  const [open, setOpen] = useState(false);
  const [aiTips, setAiTips] = useState<CashTip[] | null>(null);
  const [aiKey, setAiKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [question, setQuestion] = useState("");

  const tips = aiTips && aiKey === key ? aiTips : localTips;
  const source = aiTips && aiKey === key ? "ai" : "local";
  const highCount = tips.filter((t) => t.priority === "high").length;
  const preview = tips[0]?.title ?? "Inga råd just nu";

  async function fetchAdvice(ask?: string) {
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/cash-advice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          question: ask?.trim() || undefined,
        }),
      });
      if (!res.ok) {
        throw new Error("Kunde inte hämta råd.");
      }
      const data = (await res.json()) as {
        tips: CashTip[];
        source: "local" | "ai";
      };
      startTransition(() => {
        if (data.tips?.length) {
          setAiTips(data.tips);
          setAiKey(key);
        }
        if (data.source === "local") {
          setError(
            "Visar lokala råd. Lägg OPENAI_API_KEY i .env.local för AI-förstärkta tips.",
          );
        }
      });
    } catch {
      setError("Kunde inte nå rådgivaren just nu. Lokala råd gäller tills vidare.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mt-6 overflow-hidden rounded-[var(--radius)] border border-accent/30 bg-surface shadow-[var(--shadow)]">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="smarta-rad-panel"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-start gap-3 bg-accent-soft/50 px-5 py-4 text-left transition hover:bg-accent-soft/80 md:px-6"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="display text-xl font-semibold text-ink md:text-2xl">
              Smarta råd
            </h2>
            {highCount > 0 ? (
              <span className="rounded bg-danger-soft px-2 py-0.5 text-xs font-medium text-danger">
                {highCount} att göra först
              </span>
            ) : null}
          </div>
          {!open ? (
            <p className="mt-1 truncate text-sm text-ink-muted">{preview}</p>
          ) : (
            <p className="mt-1 text-sm leading-relaxed text-ink-muted">
              Konkreta steg för att vända siffrorna — utifrån dina fria pengar,
              fakturor, skulder och kredit.
            </p>
          )}
        </div>
        <span className="mt-1 shrink-0 text-sm font-medium text-accent">
          {open ? "Stäng" : "Öppna"}
          <span aria-hidden className="ml-1 inline-block">
            {open ? "▴" : "▾"}
          </span>
        </span>
      </button>

      {open ? (
        <div id="smarta-rad-panel">
          <div className="flex items-center justify-between border-b border-border px-5 py-2 md:px-6">
            <p className="text-xs text-ink-muted">
              {source === "ai" ? "AI-råd utifrån dina siffror" : "Lokala råd"}
              {loading ? " · tänker…" : ""}
            </p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs font-medium text-ink-muted underline-offset-2 hover:text-ink hover:underline"
            >
              Stäng
            </button>
          </div>

          <ol className="divide-y divide-border">
            {tips.map((tip, index) => (
              <li key={tip.id} className="px-5 py-4 md:px-6">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-ink-muted">
                    {index + 1}.
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-xs font-medium ${priorityClass(tip.priority)}`}
                  >
                    {priorityLabel(tip.priority)}
                  </span>
                </div>
                <h3 className="mt-2 font-semibold text-ink">{tip.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink-muted">
                  {tip.body}
                </p>
                {tip.href ? (
                  <Link
                    href={tip.href}
                    className="mt-2 inline-block text-sm font-medium text-accent underline-offset-2 hover:underline"
                  >
                    {tip.hrefLabel || "Öppna"} →
                  </Link>
                ) : null}
              </li>
            ))}
          </ol>

          <div className="space-y-3 border-t border-border bg-surface-muted/40 px-5 py-4 md:px-6">
            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-ink">
                Fråga rådgivaren (valfritt)
              </span>
              <TextInput
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="t.ex. Vad ska jag göra den här veckan?"
                disabled={loading}
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <PrimaryButton
                type="button"
                disabled={loading}
                onClick={() => {
                  const q = question;
                  setQuestion("");
                  void fetchAdvice(q);
                }}
              >
                {loading ? "Tänker…" : "Förbättra med AI"}
              </PrimaryButton>
              <SecondaryButton
                type="button"
                disabled={loading || source === "local"}
                onClick={() => {
                  setAiTips(null);
                  setAiKey(null);
                  setError("");
                }}
              >
                Visa lokala råd
              </SecondaryButton>
            </div>
            {error ? (
              <p className="text-xs text-ink-muted" role="status">
                {error}
              </p>
            ) : (
              <p className="text-xs text-ink-muted">
                Uppskattning och råd — inte bokförings- eller skatterådgivning.
              </p>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
