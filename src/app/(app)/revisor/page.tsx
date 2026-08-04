"use client";

import Link from "next/link";
import {
  Children,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  PrimaryButton,
  SecondaryButton,
} from "@/components/ui/FormField";
import { Money } from "@/components/ui/Money";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useAppStore } from "@/data/store";
import {
  copyAccountantSummary,
  downloadAccountantCsv,
  printAccountantPack,
} from "@/lib/accountant-export";
import { buildAccountantPack } from "@/lib/accountant-pack";
import {
  buildPeriod,
  currentPeriod,
  shiftPeriod,
  type AccountantPeriod,
  type PeriodKind,
} from "@/lib/accountant-period";
import {
  formatDateSv,
  formatOrganizationNumber,
  formatSekExact,
} from "@/lib/format";

type TabId =
  | "oversikt"
  | "moms"
  | "fakturor"
  | "betalningar"
  | "bank"
  | "skattekonto";

const TABS: { id: TabId; label: string }[] = [
  { id: "oversikt", label: "Översikt" },
  { id: "moms", label: "Moms" },
  { id: "fakturor", label: "Fakturor" },
  { id: "betalningar", label: "Betalningar" },
  { id: "bank", label: "Bank" },
  { id: "skattekonto", label: "Skattekonto" },
];

function kindLabel(kind: PeriodKind): string {
  if (kind === "manad") return "Månad";
  if (kind === "kvartal") return "Kvartal";
  return "År";
}

function ScoreRing({ score }: { score: number }) {
  const r = 36;
  const c = 2 * Math.PI * r;
  const offset = c - (score / 100) * c;
  const tone =
    score >= 85 ? "var(--ok)" : score >= 60 ? "var(--warn)" : "var(--danger)";

  return (
    <div className="relative h-24 w-24 shrink-0">
      <svg viewBox="0 0 88 88" className="h-full w-full -rotate-90">
        <circle
          cx="44"
          cy="44"
          r={r}
          fill="none"
          stroke="var(--border)"
          strokeWidth="7"
        />
        <circle
          cx="44"
          cy="44"
          r={r}
          fill="none"
          stroke={tone}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="tabular text-xl font-semibold text-ink">{score}</span>
        <span className="text-[10px] text-ink-muted">%</span>
      </div>
    </div>
  );
}

function Kpi({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <div className="rounded-[var(--radius)] border border-border bg-surface px-4 py-3">
      <p className="text-[11px] font-medium tracking-wide text-ink-muted uppercase">
        {label}
      </p>
      <div className="mt-1.5">{children}</div>
      {hint ? <p className="mt-1 text-xs text-ink-muted">{hint}</p> : null}
    </div>
  );
}

function DataTable({
  headers,
  children,
  empty,
}: {
  headers: string[];
  children: ReactNode;
  empty: string;
}) {
  const hasRows = Children.count(children) > 0;

  if (!hasRows) {
    return (
      <p className="rounded-[var(--radius)] border border-dashed border-border bg-surface/50 px-4 py-8 text-center text-sm text-ink-muted">
        {empty}
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-[var(--radius)] border border-border bg-surface">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr className="border-b border-border bg-surface-muted/40">
            {headers.map((h) => (
              <th
                key={h}
                className="px-3 py-2.5 text-[11px] font-semibold tracking-wide text-ink-muted uppercase"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">{children}</tbody>
      </table>
    </div>
  );
}

export default function AccountantPage() {
  const { data } = useAppStore();
  const settingsKind = (data.settings.vatPeriod ?? "kvartal") as PeriodKind;

  const [periodKind, setPeriodKind] = useState<PeriodKind>(settingsKind);
  const [period, setPeriod] = useState<AccountantPeriod>(() =>
    currentPeriod(settingsKind),
  );
  const [tab, setTab] = useState<TabId>("oversikt");
  const [flash, setFlash] = useState("");

  const pack = useMemo(
    () => buildAccountantPack(data, period),
    [data, period],
  );

  function changeKind(kind: PeriodKind) {
    setPeriodKind(kind);
    setPeriod(currentPeriod(kind));
  }

  function showFlash(msg: string) {
    setFlash(msg);
    window.setTimeout(() => setFlash(""), 2800);
  }

  const orgNr = pack.organizationNumber
    ? formatOrganizationNumber(pack.organizationNumber)
    : null;

  return (
    <div className="pb-28">
      <PageHeader
        title="Till revisorn"
        description="Periodunderlag som går att exportera och skriva ut — moms, fakturor, betalningar, bank och skattekonto. Inte bokföring."
        action={
          <div className="flex flex-wrap gap-2">
            <SecondaryButton
              type="button"
              onClick={async () => {
                try {
                  await copyAccountantSummary(pack);
                  showFlash("Sammanfattning kopierad.");
                } catch {
                  showFlash("Kunde inte kopiera — prova CSV istället.");
                }
              }}
            >
              Kopiera
            </SecondaryButton>
            <SecondaryButton
              type="button"
              onClick={() => {
                printAccountantPack(pack);
                showFlash("Utskriftsdialog öppnad — spara som PDF.");
              }}
            >
              Skriv ut / PDF
            </SecondaryButton>
            <PrimaryButton
              type="button"
              onClick={() => {
                downloadAccountantCsv(pack);
                showFlash("CSV nedladdad.");
              }}
            >
              Ladda ner CSV
            </PrimaryButton>
          </div>
        }
      />

      {flash ? (
        <p
          className="mb-4 rounded-[var(--radius)] border border-ok/30 bg-ok-soft px-4 py-2 text-sm text-ok"
          role="status"
        >
          {flash}
        </p>
      ) : null}

      {/* Period & företag */}
      <section className="mb-5 rounded-[var(--radius)] border border-border bg-surface p-4 md:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.14em] text-gold uppercase">
              Underlagspaket
            </p>
            <h2 className="display mt-1 text-2xl font-semibold text-ink">
              {pack.organizationName}
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Org.nr {orgNr ?? "saknas"} · Momsperiod i inställningar:{" "}
              {kindLabel(settingsKind).toLowerCase()}
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:items-end">
            <div className="inline-flex rounded-full border border-border bg-surface-muted/50 p-0.5">
              {(["manad", "kvartal", "ar"] as PeriodKind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => changeKind(k)}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                    periodKind === k
                      ? "bg-surface text-ink shadow-sm"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {kindLabel(k)}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <SecondaryButton
                type="button"
                onClick={() => setPeriod((p) => shiftPeriod(p, -1))}
              >
                ←
              </SecondaryButton>
              <div className="min-w-[160px] text-center">
                <p className="text-sm font-semibold text-ink">{period.label}</p>
                <p className="text-xs text-ink-muted">
                  {formatDateSv(period.start)} – {formatDateSv(period.end)}
                </p>
              </div>
              <SecondaryButton
                type="button"
                onClick={() => setPeriod((p) => shiftPeriod(p, 1))}
              >
                →
              </SecondaryButton>
              <SecondaryButton
                type="button"
                onClick={() => setPeriod(currentPeriod(periodKind))}
              >
                Nu
              </SecondaryButton>
            </div>
            {periodKind === "kvartal" ? (
              <div className="flex flex-wrap justify-end gap-1">
                {[1, 2, 3, 4].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() =>
                      setPeriod(buildPeriod("kvartal", period.year, q))
                    }
                    className={`rounded-md px-2 py-1 text-xs ${
                      period.index === q && period.kind === "kvartal"
                        ? "bg-accent-soft text-gold"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    K{q}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* Completeness */}
      <section className="mb-5 flex flex-col gap-4 rounded-[var(--radius)] border border-border bg-surface p-4 md:flex-row md:items-center md:p-5">
        <ScoreRing score={pack.completeness.score} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">
            {pack.completeness.readyLabel}
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            Kontrollista innan du skickar till revisorn. Grönt = klart nog för
            perioden.
          </p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {pack.completeness.items.map((item) => (
              <li key={item.id}>
                {item.href && !item.ok ? (
                  <Link
                    href={item.href}
                    className="flex items-start gap-2 rounded-lg border border-border/80 bg-black/15 px-3 py-2 transition hover:border-gold/40"
                  >
                    <StatusBadge
                      label={item.ok ? "OK" : "Saknas"}
                      tone={item.ok ? "ok" : "warn"}
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-ink">
                        {item.label}
                      </span>
                      <span className="block text-xs text-ink-muted">
                        {item.detail}
                      </span>
                    </span>
                  </Link>
                ) : (
                  <div className="flex items-start gap-2 rounded-lg border border-border/80 bg-black/15 px-3 py-2">
                    <StatusBadge
                      label={item.ok ? "OK" : "Saknas"}
                      tone={item.ok ? "ok" : "warn"}
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-ink">
                        {item.label}
                      </span>
                      <span className="block text-xs text-ink-muted">
                        {item.detail}
                      </span>
                    </span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Tabs */}
      <div className="mb-4 flex gap-1 overflow-x-auto border-b border-border pb-px">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`shrink-0 border-b-2 px-3 py-2.5 text-sm font-medium transition ${
              tab === t.id
                ? "border-gold text-gold"
                : "border-transparent text-ink-muted hover:text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "oversikt" ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi label="Utgående moms" hint="I perioden">
              <Money amount={pack.moms.outgoing} size="lg" />
            </Kpi>
            <Kpi label="Ingående moms" hint="I perioden">
              <Money amount={pack.moms.incoming} size="lg" />
            </Kpi>
            <Kpi label="Netto moms" hint="Preliminärt att betala">
              <Money
                amount={pack.moms.netToPay}
                size="lg"
                tone={pack.moms.netToPay > 0 ? "warn" : "ok"}
              />
            </Kpi>
            <Kpi
              label="Omvänd underlag"
              hint={`${pack.moms.reverseChargeCount} fakturor`}
            >
              <Money amount={pack.moms.reverseChargeBase} size="lg" />
            </Kpi>
          </div>
          {pack.moms.rotCount > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <Kpi
                label="ROT-fakturor"
                hint={`${pack.moms.rotCount} st totalt`}
              >
                <Money amount={pack.moms.rotBase} size="lg" />
              </Kpi>
              <Kpi label="Arbetskostnad (underlag)" hint="Endast arbete">
                <Money amount={pack.moms.rotLaborExVat} size="lg" />
              </Kpi>
              <Kpi
                label="Eventuellt ROT (~30 %)"
                hint="Uppskattning — ej SKV-beslut"
              >
                <Money amount={pack.moms.rotEstimate} size="lg" tone="warn" />
              </Kpi>
            </div>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi label="Fakturerat exkl. moms">
              <Money amount={pack.totals.customerInvoicedExVat} size="md" />
            </Kpi>
            <Kpi label="Inbetalt från kunder">
              <Money
                amount={pack.totals.customerPaidInPeriod}
                size="md"
                tone="ok"
              />
            </Kpi>
            <Kpi label="Betalt till leverantörer">
              <Money amount={pack.totals.supplierPaidInPeriod} size="md" />
            </Kpi>
            <Kpi
              label="Bank i perioden"
              hint={`${pack.bank.linkedCount} kopplade · ${pack.bank.unlinkedCount} fakturaliknande · ${pack.bank.otherCount} övriga`}
            >
              <span className="tabular text-2xl font-semibold text-ink">
                {pack.bank.count}
              </span>
              <span className="ml-2 text-sm text-ink-muted">poster</span>
            </Kpi>
          </div>
          <p className="rounded-[var(--radius)] border border-border bg-surface-muted/30 px-4 py-3 text-sm leading-relaxed text-ink-muted">
            Tips till dig och revisorn: exportera CSV till Excel, eller skriv ut
            till PDF och mejla. Öppna kundfordringar kvar totalt:{" "}
            <span className="text-ink">
              {formatSekExact(pack.totals.openCustomerRemaining)}
            </span>
            . Leverantörsskuld kvar:{" "}
            <span className="text-ink">
              {formatSekExact(pack.totals.openSupplierRemaining)}
            </span>
            .
          </p>
        </div>
      ) : null}

      {tab === "moms" ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Kpi label="Utgående">
              <Money amount={pack.moms.outgoing} />
            </Kpi>
            <Kpi label="Ingående">
              <Money amount={pack.moms.incoming} />
            </Kpi>
            <Kpi label="Omvänd underlag exkl.">
              <Money amount={pack.moms.reverseChargeBase} />
            </Kpi>
          </div>
          <DataTable
            headers={[
              "Datum",
              "Typ",
              "Beskrivning",
              "Motpart",
              "Nr",
              "Underlag",
              "Moms",
            ]}
            empty="Inga momsrader i perioden. Lägg in momsposter eller fakturera med omvänd moms."
          >
            {pack.moms.rows.map((r) => (
              <tr key={r.id} className="hover:bg-surface-muted/30">
                <td className="px-3 py-2.5 text-ink-muted">
                  {formatDateSv(r.date)}
                </td>
                <td className="px-3 py-2.5">
                  <StatusBadge
                    label={
                      r.kind === "utgaende"
                        ? "Utgående"
                        : r.kind === "ingaende"
                          ? "Ingående"
                          : "Omvänd"
                    }
                    tone={
                      r.kind === "omvand"
                        ? "warn"
                        : r.kind === "utgaende"
                          ? "ok"
                          : "neutral"
                    }
                  />
                </td>
                <td className="px-3 py-2.5 text-ink">{r.description}</td>
                <td className="px-3 py-2.5 text-ink-muted">{r.counterparty}</td>
                <td className="px-3 py-2.5 text-ink-muted">{r.invoiceNumber}</td>
                <td className="px-3 py-2.5 text-right tabular text-ink">
                  {formatSekExact(r.baseExVat)}
                </td>
                <td className="px-3 py-2.5 text-right tabular text-ink">
                  {formatSekExact(r.vatAmount)}
                </td>
              </tr>
            ))}
          </DataTable>
        </div>
      ) : null}

      {tab === "fakturor" ? (
        <div className="space-y-6">
          <div>
            <h3 className="mb-2 text-sm font-semibold text-ink">
              Kundfakturor i perioden
            </h3>
            <DataTable
              headers={[
                "Datum",
                "Nr",
                "Kund",
                "Exkl.",
                "Moms",
                "Läge",
                "ROT ~30 %",
                "Status",
                "Kvar",
              ]}
              empty="Inga kundfakturor med fakturadatum i perioden."
            >
              {pack.customerInvoices.map((i) => (
                <tr key={i.id} className="hover:bg-surface-muted/30">
                  <td className="px-3 py-2.5 text-ink-muted">
                    {formatDateSv(i.date)}
                  </td>
                  <td className="px-3 py-2.5">
                    <Link
                      href={`/fakturor/${i.id}`}
                      className="font-medium text-gold hover:underline"
                    >
                      {i.number}
                    </Link>
                  </td>
                  <td className="px-3 py-2.5 text-ink">{i.counterparty}</td>
                  <td className="px-3 py-2.5 text-right tabular">
                    {formatSekExact(i.amountExVat)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular">
                    {formatSekExact(i.vatAmount)}
                  </td>
                  <td className="px-3 py-2.5">
                    {i.taxMode === "rot" || i.taxMode === "rut" ? (
                      <StatusBadge
                        label={
                          i.rotLabel ?? (i.taxMode === "rut" ? "RUT" : "ROT")
                        }
                        tone="warn"
                      />
                    ) : i.reverseCharge ? (
                      <StatusBadge label="Omvänd" tone="neutral" />
                    ) : (
                      <span className="text-ink-muted">Vanlig</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular text-warn">
                    {i.rotEstimate != null
                      ? formatSekExact(i.rotEstimate)
                      : "—"}
                  </td>
                  <td className="px-3 py-2.5 text-ink-muted">{i.status}</td>
                  <td className="px-3 py-2.5 text-right tabular text-ink">
                    {formatSekExact(i.remaining)}
                  </td>
                </tr>
              ))}
            </DataTable>
          </div>
          <div>
            <h3 className="mb-2 text-sm font-semibold text-ink">
              Leverantörsskulder (förfall / betalning i perioden)
            </h3>
            <DataTable
              headers={[
                "Förfaller",
                "Nr",
                "Leverantör",
                "Ursprung",
                "Kvar",
                "Status",
              ]}
              empty="Inga relevanta leverantörsskulder i perioden."
            >
              {pack.supplierInvoices.map((s) => (
                <tr key={s.id} className="hover:bg-surface-muted/30">
                  <td className="px-3 py-2.5 text-ink-muted">
                    {formatDateSv(s.dueDate)}
                  </td>
                  <td className="px-3 py-2.5 font-medium text-ink">{s.number}</td>
                  <td className="px-3 py-2.5 text-ink">{s.supplier}</td>
                  <td className="px-3 py-2.5 text-right tabular">
                    {formatSekExact(s.original)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular">
                    {formatSekExact(s.remaining)}
                  </td>
                  <td className="px-3 py-2.5 text-ink-muted">{s.status}</td>
                </tr>
              ))}
            </DataTable>
          </div>
        </div>
      ) : null}

      {tab === "betalningar" ? (
        <div className="space-y-6">
          <div>
            <h3 className="mb-2 text-sm font-semibold text-ink">
              In från kunder ·{" "}
              <span className="font-normal text-ink-muted">
                {formatSekExact(pack.totals.customerPaidInPeriod)}
              </span>
            </h3>
            <DataTable
              headers={["Datum", "Faktura", "Kund", "Belopp", "Bank"]}
              empty="Inga kundinbetalningar registrerade i perioden."
            >
              {pack.customerPayments.map((p) => (
                <tr key={p.id} className="hover:bg-surface-muted/30">
                  <td className="px-3 py-2.5 text-ink-muted">
                    {formatDateSv(p.paidAt)}
                  </td>
                  <td className="px-3 py-2.5 text-ink">{p.invoiceNumber}</td>
                  <td className="px-3 py-2.5 text-ink">{p.counterparty}</td>
                  <td className="px-3 py-2.5 text-right tabular text-ok">
                    {formatSekExact(p.amount)}
                  </td>
                  <td className="px-3 py-2.5">
                    <StatusBadge
                      label={p.bankLinked ? "Kopplad" : "Manuell"}
                      tone={p.bankLinked ? "ok" : "neutral"}
                    />
                  </td>
                </tr>
              ))}
            </DataTable>
          </div>
          <div>
            <h3 className="mb-2 text-sm font-semibold text-ink">
              Ut till leverantörer ·{" "}
              <span className="font-normal text-ink-muted">
                {formatSekExact(pack.totals.supplierPaidInPeriod)}
              </span>
            </h3>
            <DataTable
              headers={["Datum", "Faktura", "Leverantör", "Belopp", "Bank"]}
              empty="Inga leverantörsutbetalningar i perioden."
            >
              {pack.supplierPayments.map((p) => (
                <tr key={p.id} className="hover:bg-surface-muted/30">
                  <td className="px-3 py-2.5 text-ink-muted">
                    {formatDateSv(p.paidAt)}
                  </td>
                  <td className="px-3 py-2.5 text-ink">{p.invoiceNumber}</td>
                  <td className="px-3 py-2.5 text-ink">{p.counterparty}</td>
                  <td className="px-3 py-2.5 text-right tabular">
                    {formatSekExact(p.amount)}
                  </td>
                  <td className="px-3 py-2.5">
                    <StatusBadge
                      label={p.bankLinked ? "Kopplad" : "Manuell"}
                      tone={p.bankLinked ? "ok" : "neutral"}
                    />
                  </td>
                </tr>
              ))}
            </DataTable>
          </div>
        </div>
      ) : null}

      {tab === "bank" ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Kpi label="In">
              <Money amount={pack.bank.inflow} tone="ok" />
            </Kpi>
            <Kpi label="Ut">
              <Money amount={pack.bank.outflow} />
            </Kpi>
            <Kpi label="Koppling">
              <p className="text-sm text-ink">
                {pack.bank.linkedCount} faktura-kopplade ·{" "}
                {pack.bank.unlinkedCount} att kolla · {pack.bank.otherCount}{" "}
                övriga
              </p>
            </Kpi>
          </div>
          <p className="text-xs text-ink-muted">
            “Okopplad” gäller bara kundinbetalning / leverantör / okänt. Lön,
            bränsle, skatt och abonnemang behöver inte kopplas till faktura.
          </p>
          <DataTable
            headers={["Datum", "Text", "Kategori", "Belopp", "Koppling"]}
            empty="Ingen bankimport i perioden. Gå till Bank och ladda upp CSV."
          >
            {pack.bank.rows.map((b) => (
              <tr key={b.id} className="hover:bg-surface-muted/30">
                <td className="px-3 py-2.5 text-ink-muted">
                  {formatDateSv(b.date)}
                </td>
                <td className="max-w-[220px] truncate px-3 py-2.5 text-ink">
                  {b.label}
                </td>
                <td className="px-3 py-2.5 text-ink-muted">{b.category}</td>
                <td
                  className={`px-3 py-2.5 text-right tabular ${
                    b.amount >= 0 ? "text-ok" : "text-ink"
                  }`}
                >
                  {formatSekExact(b.amount)}
                </td>
                <td className="px-3 py-2.5">
                  {b.linked ? (
                    <span className="text-sm text-ink">{b.linkLabel}</span>
                  ) : b.ignored ? (
                    <StatusBadge label="Ignorerad" tone="neutral" />
                  ) : b.needsLink ? (
                    <StatusBadge label="Kolla" tone="warn" />
                  ) : (
                    <StatusBadge label="Övrig" tone="neutral" />
                  )}
                </td>
              </tr>
            ))}
          </DataTable>
          {pack.bank.unlinkedCount > 0 ? (
            <p className="text-sm text-ink-muted">
              {pack.bank.unlinkedCount} fakturaliknande poster saknar koppling —
              öppna{" "}
              <Link href="/bank" className="text-gold hover:underline">
                Bank
              </Link>
              .
            </p>
          ) : null}
        </div>
      ) : null}

      {tab === "skattekonto" ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <Kpi label="Skattekontosaldo (info)">
              {pack.taxAccount.balanceInfo == null ? (
                <span className="text-sm text-ink-muted">Ej angivet</span>
              ) : (
                <Money amount={pack.taxAccount.balanceInfo} />
              )}
            </Kpi>
            <Kpi label="Momsreserv">
              <Money amount={pack.reserves.moms} />
            </Kpi>
            <Kpi label="AG-reserv">
              <Money amount={pack.reserves.arbetsgivaravgift} />
            </Kpi>
            <Kpi label="Personalskatt">
              <Money amount={pack.reserves.personalskatt} />
            </Kpi>
            <Kpi label="Semester">
              <Money amount={pack.reserves.semester} />
            </Kpi>
          </div>
          <DataTable
            headers={["Datum", "Typ", "Beskrivning", "Belopp", "Kadens"]}
            empty="Inga skattekonto-poster i perioden. Lägg till under Moms."
          >
            {pack.taxAccount.rows.map((t) => (
              <tr key={t.id} className="hover:bg-surface-muted/30">
                <td className="px-3 py-2.5 text-ink-muted">
                  {formatDateSv(t.date)}
                </td>
                <td className="px-3 py-2.5 text-ink">{t.kind}</td>
                <td className="px-3 py-2.5 text-ink-muted">{t.description}</td>
                <td className="px-3 py-2.5 text-right tabular">
                  {formatSekExact(t.amount)}
                </td>
                <td className="px-3 py-2.5 text-ink-muted">{t.cadence}</td>
              </tr>
            ))}
          </DataTable>
        </div>
      ) : null}

      {/* Sticky mobile/desktop export bar */}
      <div className="fixed inset-x-0 bottom-16 z-30 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur md:bottom-0">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-ink-muted md:text-sm">
            <span className="font-medium text-ink">{period.label}</span>
            {" · "}
            Kvalitet {pack.completeness.score}% · Redo att skicka
          </p>
          <div className="flex flex-wrap gap-2">
            <SecondaryButton
              type="button"
              onClick={() => printAccountantPack(pack)}
            >
              PDF
            </SecondaryButton>
            <PrimaryButton
              type="button"
              onClick={() => {
                downloadAccountantCsv(pack);
                showFlash("CSV nedladdad.");
              }}
            >
              CSV till revisorn
            </PrimaryButton>
          </div>
        </div>
      </div>
    </div>
  );
}
