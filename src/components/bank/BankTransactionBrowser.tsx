"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { SecondaryButton, TextInput } from "@/components/ui/FormField";
import { Money } from "@/components/ui/Money";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { bankCategoryLabel } from "@/lib/bank/categorize";
import { formatDateSv, formatSek } from "@/lib/format";
import { useBodyScrollLock } from "@/lib/use-body-scroll-lock";
import type { BankCategory, BankTransaction } from "@/types";

const MAX_PANELS = 3;

/** Nyckel för “samma slag” — t.ex. alla APPLE.COM/BILL. */
export function sameKindKey(tx: BankTransaction): string {
  const ref = tx.reference.trim().toLowerCase().replace(/\s+/g, " ");
  if (ref && !/^\d{4,}$/.test(ref.replace(/\s/g, ""))) {
    return `${tx.category}|${ref}`;
  }
  const text = tx.text.trim().toLowerCase().replace(/\s+/g, " ");
  return `${tx.category}|${text}|${ref || "-"}`;
}

function sameKindLabel(tx: BankTransaction): string {
  return tx.reference.trim() || tx.text.trim() || bankCategoryLabel(tx.category);
}

function matchesQuery(tx: BankTransaction, q: string): boolean {
  if (!q) return true;
  const hay = [
    tx.bookedDate,
    tx.transactionDate ?? "",
    tx.valueDate ?? "",
    tx.reference,
    tx.text,
    bankCategoryLabel(tx.category),
    tx.category,
    String(tx.amount),
    String(tx.amount).replace(".", ","),
    formatSek(tx.amount),
    formatDateSv(tx.bookedDate),
  ]
    .join(" ")
    .toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((part) => hay.includes(part));
}

function TxRow({
  tx,
  onOpen,
}: {
  tx: BankTransaction;
  onOpen: (tx: BankTransaction) => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(tx)}
        className="flex w-full flex-col gap-1 px-4 py-2.5 text-left text-sm transition hover:bg-surface-muted/70 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-ink-muted">{formatDateSv(tx.bookedDate)}</span>
            {tx.linkedEntityType ? (
              <StatusBadge label="Kopplad" tone="ok" />
            ) : null}
          </div>
          <p className="truncate font-medium text-ink">
            {tx.reference || tx.text}
          </p>
          {tx.reference && tx.text ? (
            <p className="truncate text-xs text-ink-muted">{tx.text}</p>
          ) : null}
        </div>
        <Money
          amount={tx.amount}
          size="sm"
          tone={tx.amount < 0 ? "danger" : "ok"}
        />
      </button>
    </li>
  );
}

function BankTxDetailPanel({
  tx,
  all,
  panelIndex,
  panelCount,
  canOpenBeside,
  onSelect,
  onOpenBeside,
  onClose,
}: {
  tx: BankTransaction;
  all: BankTransaction[];
  panelIndex: number;
  panelCount: number;
  canOpenBeside: boolean;
  onSelect: (id: string) => void;
  onOpenBeside: () => void;
  onClose: () => void;
}) {
  const key = sameKindKey(tx);
  const related = useMemo(
    () =>
      all
        .filter((t) => sameKindKey(t) === key)
        .sort((a, b) => b.bookedDate.localeCompare(a.bookedDate)),
    [all, key],
  );

  const totalIn = related.reduce((s, t) => s + (t.amount > 0 ? t.amount : 0), 0);
  const totalOut = related.reduce(
    (s, t) => s + (t.amount < 0 ? t.amount : 0),
    0,
  );
  const net = totalIn + totalOut;
  const avg =
    related.length > 0
      ? Math.round((net / related.length) * 100) / 100
      : 0;
  const from = related[related.length - 1]?.bookedDate;
  const to = related[0]?.bookedDate;
  const label = sameKindLabel(tx);
  const scrollRef = useRef<HTMLDivElement>(null);
  const compact = panelCount > 1;

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [tx.id]);

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden rounded-[var(--radius)] border border-border bg-surface shadow-[var(--shadow)]">
      <div className="shrink-0 border-b border-border px-3 py-2.5 sm:px-4">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            {compact ? (
              <p className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">
                {panelIndex + 1}/{panelCount}
              </p>
            ) : null}
            <h2
              className={`display font-semibold text-ink ${
                compact ? "truncate text-base" : "text-lg"
              }`}
              title={label}
            >
              {label}
            </h2>
            <p className="truncate text-xs text-ink-muted">
              {bankCategoryLabel(tx.category)} · {formatDateSv(tx.bookedDate)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius)] border border-border text-ink-muted transition hover:bg-surface-muted hover:text-ink"
            aria-label="Stäng fönster"
          >
            ✕
          </button>
        </div>
        {canOpenBeside ? (
          <button
            type="button"
            onClick={onOpenBeside}
            className="mt-2 w-full min-h-9 rounded-[var(--radius)] border border-accent/40 bg-accent-soft px-3 text-xs font-semibold text-accent transition hover:brightness-105"
          >
            Öppna i ett till fönster
          </button>
        ) : null}
      </div>

      <div
        ref={scrollRef}
        data-modal-scroll
        className="flex min-h-0 flex-1 flex-col overflow-hidden px-3 py-3 sm:px-4"
      >
        <div className="shrink-0 space-y-3">
          <div
            className={`grid gap-2 ${compact ? "grid-cols-1" : "grid-cols-2"}`}
          >
            <div className="rounded-[var(--radius)] border border-border px-3 py-2">
              <p className="text-xs text-ink-muted">Denna post</p>
              <Money
                amount={tx.amount}
                size={compact ? "md" : "lg"}
                tone={tx.amount < 0 ? "danger" : "ok"}
              />
            </div>
            <div className="rounded-[var(--radius)] border border-border px-3 py-2">
              <p className="text-xs text-ink-muted">
                Totalt samma slag ({related.length})
              </p>
              <Money
                amount={net}
                size={compact ? "md" : "lg"}
                tone={net < 0 ? "danger" : net > 0 ? "ok" : "default"}
              />
            </div>
          </div>

          <dl
            className={`grid gap-x-3 gap-y-2 text-sm ${
              compact ? "grid-cols-1" : "grid-cols-2"
            }`}
          >
            <div>
              <dt className="text-xs text-ink-muted">Datum</dt>
              <dd className="font-medium">{formatDateSv(tx.bookedDate)}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Typ</dt>
              <dd className="font-medium">{tx.text || "—"}</dd>
            </div>
            {!compact ? (
              <>
                <div>
                  <dt className="text-xs text-ink-muted">Referens</dt>
                  <dd className="break-words font-medium">
                    {tx.reference || "—"}
                  </dd>
                </div>
                {tx.balance != null ? (
                  <div>
                    <dt className="text-xs text-ink-muted">Saldo efter</dt>
                    <dd className="font-medium">{formatSek(tx.balance)}</dd>
                  </div>
                ) : null}
              </>
            ) : null}
            <div>
              <dt className="text-xs text-ink-muted">Snitt samma slag</dt>
              <dd className="font-medium">{formatSek(avg)}</dd>
            </div>
            {from && to ? (
              <div className={compact ? "" : "col-span-2"}>
                <dt className="text-xs text-ink-muted">Period</dt>
                <dd className="font-medium">
                  {formatDateSv(from)} – {formatDateSv(to)}
                </dd>
              </div>
            ) : null}
          </dl>
        </div>

        <div className="mt-3 flex min-h-0 flex-1 flex-col">
          <h3 className="mb-1 shrink-0 text-sm font-semibold text-ink">
            Samma slag
          </h3>
          <p className="mb-2 shrink-0 text-xs text-ink-muted">
            Tryck för att byta post i detta fönster.
          </p>
          <ul className="min-h-0 flex-1 divide-y divide-border overflow-y-auto overscroll-contain rounded-[var(--radius)] border border-border">
            {related.map((r) => {
              const selected = r.id === tx.id;
              return (
                <li
                  key={r.id}
                  className={selected ? "bg-accent-soft/60" : undefined}
                >
                  <div
                    className={`flex flex-col gap-2 px-3 py-2.5 ${
                      selected ? "" : ""
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelect(r.id)}
                      className={`flex w-full items-center justify-between gap-2 text-left text-sm transition ${
                        selected ? "" : "hover:opacity-80"
                      }`}
                    >
                      <span className="min-w-0 truncate text-ink-muted">
                        {formatDateSv(r.bookedDate)}
                        {selected ? " · vald" : ""}
                      </span>
                      <Money
                        amount={r.amount}
                        size="sm"
                        tone={r.amount < 0 ? "danger" : "ok"}
                      />
                    </button>
                    {selected && canOpenBeside ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenBeside();
                        }}
                        className="min-h-10 w-full rounded-[var(--radius)] border border-accent bg-accent px-3 text-xs font-semibold text-white transition hover:brightness-110"
                      >
                        Öppna i ett till fönster
                      </button>
                    ) : selected && !canOpenBeside ? (
                      <p className="text-xs text-ink-muted">
                        Max {MAX_PANELS} fönster öppna
                      </p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}

function BankTxCompareOverlay({
  panelIds,
  all,
  onChangePanel,
  onOpenBeside,
  onClosePanel,
  onCloseAll,
}: {
  panelIds: string[];
  all: BankTransaction[];
  onChangePanel: (index: number, id: string) => void;
  onOpenBeside: (index: number) => void;
  onClosePanel: (index: number) => void;
  onCloseAll: () => void;
}) {
  useBodyScrollLock(true);

  const panels = panelIds
    .map((id) => all.find((t) => t.id === id))
    .filter((t): t is BankTransaction => Boolean(t));

  if (panels.length === 0) return null;

  const count = panels.length;
  const gridClass =
    count === 1
      ? "mx-auto grid w-full max-w-lg grid-cols-1"
      : count === 2
        ? "grid w-full grid-cols-1 gap-3 md:grid-cols-2"
        : "grid w-full grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3";

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col overflow-hidden overscroll-none bg-ink/50"
      role="dialog"
      aria-modal="true"
      aria-label="Bankpostdetaljer"
      onClick={onCloseAll}
    >
      <div
        className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-3 sm:overflow-hidden sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium text-white">
            {count === 1 ? "Postdetalj" : `Jämför ${count} poster`}
          </p>
          <SecondaryButton type="button" onClick={onCloseAll}>
            {count > 1 ? "Stäng alla" : "Stäng"}
          </SecondaryButton>
        </div>

        <div
          className={`min-h-0 sm:flex-1 ${gridClass} ${
            count > 1 ? "sm:h-full" : ""
          }`}
        >
          {panels.map((tx, index) => (
            <div
              key={`${tx.id}-${index}`}
              className="h-[min(70vh,36rem)] min-w-0 sm:h-full sm:max-h-[calc(100vh-6rem)]"
            >
              <BankTxDetailPanel
                tx={tx}
                all={all}
                panelIndex={index}
                panelCount={count}
                canOpenBeside={panelIds.length < MAX_PANELS}
                onSelect={(id) => onChangePanel(index, id)}
                onOpenBeside={() => onOpenBeside(index)}
                onClose={() => onClosePanel(index)}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function BankTransactionBrowser({
  transactions,
}: {
  transactions: BankTransaction[];
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Set<BankCategory>>(() => new Set());
  const [panelIds, setPanelIds] = useState<string[]>([]);

  const filtered = useMemo(() => {
    const q = query.trim();
    return [...transactions]
      .filter((tx) => matchesQuery(tx, q))
      .sort((a, b) => b.bookedDate.localeCompare(a.bookedDate));
  }, [transactions, query]);

  const byCategory = useMemo(() => {
    const map = new Map<
      BankCategory,
      { txs: BankTransaction[]; in: number; out: number }
    >();
    for (const tx of filtered) {
      const row = map.get(tx.category) ?? { txs: [], in: 0, out: 0 };
      row.txs.push(tx);
      if (tx.amount > 0) row.in += tx.amount;
      else row.out += tx.amount;
      map.set(tx.category, row);
    }
    return [...map.entries()]
      .map(([category, data]) => ({
        category,
        label: bankCategoryLabel(category),
        ...data,
        count: data.txs.length,
        net: data.in + data.out,
      }))
      .sort((a, b) => a.out - b.out || b.in - a.in);
  }, [filtered]);

  function toggle(category: BankCategory) {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  }

  function openPanel(id: string) {
    setPanelIds([id]);
  }

  function changePanel(index: number, id: string) {
    setPanelIds((prev) => prev.map((p, i) => (i === index ? id : p)));
  }

  function openBeside(index: number) {
    setPanelIds((prev) => {
      if (prev.length >= MAX_PANELS) return prev;
      const id = prev[index];
      if (!id) return prev;
      // Duplicera fönstret — byt sedan post i ena för att jämföra
      return [...prev, id];
    });
  }

  function closePanel(index: number) {
    setPanelIds((prev) => prev.filter((_, i) => i !== index));
  }

  const searching = query.trim().length > 0;

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold text-ink">
          Kostnader per kategori
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Öppna kategori, sök, eller tryck på en post. På vald post: öppna i ett
          till fönster för att jämföra.
        </p>
      </div>

      <TextInput
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Sök: Visma, lön, 2026-07-28, 14985…"
        aria-label="Sök bankposter"
      />

      {searching ? (
        <p className="text-xs text-ink-muted">
          {filtered.length} träff
          {filtered.length === 1 ? "" : "ar"} av {transactions.length}
        </p>
      ) : null}

      {byCategory.length === 0 ? (
        <p className="rounded-[var(--radius)] border border-border bg-surface px-4 py-3 text-sm text-ink-muted">
          Inga poster matchar sökningen.
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-[var(--radius)] border border-border bg-surface">
          {byCategory.map((c) => {
            const isOpen = open.has(c.category) || searching;
            return (
              <li key={c.category}>
                <button
                  type="button"
                  onClick={() => toggle(c.category)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm transition hover:bg-surface-muted/60"
                  aria-expanded={isOpen}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-ink-muted" aria-hidden>
                        {isOpen ? "▾" : "▸"}
                      </span>
                      <p className="font-medium text-ink">{c.label}</p>
                    </div>
                    <p className="mt-0.5 pl-5 text-xs text-ink-muted">
                      {c.count} poster
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    {c.out < 0 ? (
                      <Money amount={c.out} size="sm" tone="danger" />
                    ) : null}
                    {c.in > 0 ? (
                      <p>
                        <Money amount={c.in} size="sm" tone="ok" />
                      </p>
                    ) : null}
                  </div>
                </button>
                {isOpen ? (
                  <ul className="border-t border-border bg-surface-muted/30">
                    {c.txs.map((tx) => (
                      <TxRow
                        key={tx.id}
                        tx={tx}
                        onOpen={(t) => openPanel(t.id)}
                      />
                    ))}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {!searching && filtered.length > 0 ? (
        <div>
          <h3 className="mb-2 text-sm font-semibold text-ink">
            Senaste poster
          </h3>
          <ul className="divide-y divide-border rounded-[var(--radius)] border border-border bg-surface">
            {filtered.slice(0, 25).map((tx) => (
              <li key={tx.id}>
                <button
                  type="button"
                  onClick={() => openPanel(tx.id)}
                  className="flex w-full flex-col gap-1 px-4 py-2.5 text-left text-sm transition hover:bg-surface-muted/60 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-ink-muted">
                        {formatDateSv(tx.bookedDate)}
                      </span>
                      <StatusBadge
                        label={bankCategoryLabel(tx.category)}
                        tone="neutral"
                      />
                    </div>
                    <p className="truncate font-medium text-ink">
                      {tx.reference || tx.text}
                    </p>
                  </div>
                  <Money
                    amount={tx.amount}
                    size="sm"
                    tone={tx.amount < 0 ? "danger" : "ok"}
                  />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {panelIds.length > 0 ? (
        <BankTxCompareOverlay
          panelIds={panelIds}
          all={transactions}
          onChangePanel={changePanel}
          onOpenBeside={openBeside}
          onClosePanel={closePanel}
          onCloseAll={() => setPanelIds([])}
        />
      ) : null}
    </section>
  );
}
