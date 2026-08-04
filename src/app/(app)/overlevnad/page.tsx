"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ForecastDisclaimer } from "@/components/ui/ForecastDisclaimer";
import { Money } from "@/components/ui/Money";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useAppStore } from "@/data/store";
import { formatDateSv, formatSek } from "@/lib/format";
import {
  buildSurvivalPlan,
  type SurvivalAction,
  type SurvivalStatus,
} from "@/lib/survival-plan";

const DONE_KEY = "elja-survival-actions-done-v1";

function statusTone(status: SurvivalStatus): "danger" | "warn" | "ok" {
  if (status === "critical") return "danger";
  if (status === "tight") return "warn";
  return "ok";
}

function statusLabel(status: SurvivalStatus) {
  if (status === "critical") return "Akut";
  if (status === "tight") return "Ansträngt";
  return "Hanterbart";
}

function horizonLabel(h: SurvivalAction["horizon"]) {
  if (h === "nu") return "Gör nu";
  return `${h} dagar`;
}

function Stat({
  label,
  amount,
  tone = "default",
  hint,
}: {
  label: string;
  amount: number;
  tone?: "default" | "ok" | "warn" | "danger";
  hint?: string;
}) {
  return (
    <div className="rounded-[var(--radius)] border border-border bg-surface px-4 py-3">
      <p className="text-xs text-ink-muted">{label}</p>
      <div className="mt-1">
        <Money amount={amount} size="lg" tone={tone} />
      </div>
      {hint ? <p className="mt-1 text-xs text-ink-muted">{hint}</p> : null}
    </div>
  );
}

export default function SurvivalPage() {
  const { data } = useAppStore();
  const plan = useMemo(() => buildSurvivalPlan(data), [data]);
  const [done, setDone] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(DONE_KEY);
      if (raw) setDone(JSON.parse(raw) as Record<string, boolean>);
    } catch {
      /* ignore */
    }
  }, []);

  function toggleDone(id: string) {
    setDone((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      localStorage.setItem(DONE_KEY, JSON.stringify(next));
      return next;
    });
  }

  const openActions = plan.actions.filter((a) => !done[a.id]);
  const doneCount = plan.actions.filter((a) => done[a.id]).length;
  const nextMove =
    openActions.find((a) => a.priority === "high") ?? openActions[0] ?? null;

  const nowActions = plan.actions.filter((a) => a.horizon === "nu");
  const d30 = plan.actions.filter((a) => a.horizon === 30);
  const d60 = plan.actions.filter((a) => a.horizon === 60);
  const d90 = plan.actions.filter((a) => a.horizon === 90);

  return (
    <div>
      <PageHeader
        title="Överlevnad"
        description="Konkret plan 30 / 60 / 90 dagar utifrån saldo, kredit, fakturor och skulder. Inte ett bokföringsbesked."
      />

      <section
        className={`rounded-[var(--radius)] border p-5 md:p-6 ${
          plan.status === "critical"
            ? "border-danger/30 bg-danger-soft/40"
            : plan.status === "tight"
              ? "border-warn/30 bg-warn-soft/50"
              : "border-ok/30 bg-ok-soft/40"
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge
            label={statusLabel(plan.status)}
            tone={statusTone(plan.status)}
          />
          <p className="text-xs text-ink-muted">
            Kreditutnyttjande {Math.round(plan.creditUsedShare * 100)} %
          </p>
        </div>
        <h2 className="display mt-3 text-2xl font-semibold text-ink md:text-3xl">
          {plan.headline}
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-ink-muted">
          {plan.summary}
        </p>
        <div className="mt-4">
          <ForecastDisclaimer
            details={[
              "Planen bygger på data i Wicked (banksaldo, fakturor, skulder, personal, moms).",
              "Det är en handlingsplan — inte insolvensrådgivning. Vid tvekan: prata med redovisare.",
            ]}
          />
        </div>
      </section>

      <section className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="På kontot"
          amount={plan.bankBalance}
          tone={plan.bankBalance < 0 ? "danger" : "default"}
        />
        <Stat
          label="Kvar på kredit"
          amount={plan.creditAvailable}
          tone={plan.creditAvailable < 15000 ? "danger" : "warn"}
          hint={`av ${formatSek(plan.creditLimit)}`}
        />
        <Stat
          label="Fria pengar"
          amount={plan.freeMoney}
          tone={plan.freeMoney < 0 ? "danger" : "ok"}
        />
        <Stat
          label="Om kunder betalar"
          amount={plan.freeMoneyIfCustomersPay}
          tone={plan.freeMoneyIfCustomersPay < 0 ? "warn" : "ok"}
          hint="Öppna fakturor inräknade"
        />
      </section>

      {plan.staffPayrollToCover > 0 ? (
        <section
          className={`mt-4 rounded-[var(--radius)] border p-4 md:p-5 ${
            plan.status === "critical" || plan.status === "tight"
              ? "border-warn/40 bg-warn-soft/40"
              : "border-border bg-surface"
          }`}
        >
          <p className="text-sm font-semibold text-ink">
            Personal att täcka (glöm inte)
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            Utifrån periodtimmar under Personal — ingår i fria pengar.
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs text-ink-muted">Nettolön ut</p>
              <p className="mt-0.5 text-lg font-semibold tabular text-ink">
                {formatSek(plan.wagesNetToPay)}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-muted">Bruttolön</p>
              <p className="mt-0.5 text-lg font-semibold tabular text-ink">
                {formatSek(plan.wagesGross)}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-muted">AG/skatt + semester</p>
              <p className="mt-0.5 text-lg font-semibold tabular text-ink">
                {formatSek(
                  Math.max(
                    0,
                    plan.staffPayrollToCover - plan.wagesNetToPay,
                  ),
                )}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-muted">Totalt att täcka</p>
              <p className="mt-0.5 text-lg font-semibold tabular text-ink">
                {formatSek(plan.staffPayrollToCover)}
              </p>
            </div>
          </div>
          <p className="mt-3 text-xs text-ink-muted">
            <Link
              href="/anstallda"
              className="font-medium text-accent underline-offset-2 hover:underline"
            >
              Öppna Personal
            </Link>{" "}
            för per person och månadsundanlägg.
          </p>
        </section>
      ) : null}

      <section className="mt-4 rounded-[var(--radius)] border border-accent/25 bg-surface p-5 md:p-6">
        <p className="text-sm font-semibold text-ink">
          För att vända till positivt
        </p>
        <p className="mt-1 text-sm text-ink-muted">
          Samla in innan ni betalar det som kan vänta. Siffrorna är mål — inte
          insolvensrådgivning.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs text-ink-muted">Till fria pengar ≥ 0</p>
            <p className="mt-1 text-lg font-semibold tabular text-ink">
              {plan.toPositiveFreeMoney > 0
                ? formatSek(plan.toPositiveFreeMoney)
                : "Redan där"}
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-muted">Till prognos 30d ≥ 0</p>
            <p className="mt-1 text-lg font-semibold tabular text-ink">
              {plan.toPositiveForecast30 > 0
                ? formatSek(plan.toPositiveForecast30)
                : "Redan där"}
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-muted">Kvar efter kundbetalning</p>
            <p className="mt-1 text-lg font-semibold tabular text-ink">
              {plan.gapAfterCustomersPay > 0
                ? formatSek(plan.gapAfterCustomersPay)
                : "Inkasso räcker"}
            </p>
            <p className="mt-0.5 text-xs text-ink-muted">
              Om alla öppna fakturor betalas
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-muted">
              {plan.breakEvenWeeks != null
                ? "Break-even i tid"
                : "Break-even i timmar"}
            </p>
            <p className="mt-1 text-lg font-semibold tabular text-ink">
              {plan.breakEvenWeeks != null
                ? `ca ${plan.breakEvenWeeks.toLocaleString("sv-SE")} veckor`
                : plan.breakEvenHours != null
                  ? `${plan.breakEvenHours.toLocaleString("sv-SE")} tim`
                  : "—"}
            </p>
            <p className="mt-0.5 text-xs text-ink-muted">
              {plan.activeStaffCount > 0
                ? `${plan.activeStaffCount} pers × 40 tim = ${plan.weeklyCapacityHours.toLocaleString("sv-SE")} tim/vecka`
                : "Lägg till personal under Företag"}
              {plan.breakEvenHours != null
                ? ` · ${plan.breakEvenHours.toLocaleString("sv-SE")} tim totalt`
                : ""}
              {plan.avgBillableRateExVat > 0
                ? ` · ca ${formatSek(plan.avgBillableRateExVat)}/tim`
                : ""}
            </p>
          </div>
        </div>

        {plan.cashToEaseCredit > 0 && plan.creditUsedShare >= 0.75 ? (
          <p className="mt-4 text-sm text-ink-muted">
            Delmål kredit: ca{" "}
            <span className="font-medium text-ink">
              {formatSek(plan.cashToEaseCredit)}
            </span>{" "}
            in eller sparat för att komma under 75 % utnyttjande.
          </p>
        ) : null}

        {nextMove ? (
          <div className="mt-5 rounded-xl border border-border bg-surface-muted/70 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">
              Nästa drag
            </p>
            <p className="mt-1 font-medium text-ink">{nextMove.title}</p>
            <p className="mt-1 text-sm text-ink-muted">{nextMove.body}</p>
            {nextMove.href ? (
              <Link
                href={nextMove.href}
                className="mt-2 inline-block text-sm font-medium text-accent underline"
              >
                {nextMove.hrefLabel || "Öppna"} →
              </Link>
            ) : null}
          </div>
        ) : (
          <p className="mt-5 text-sm text-ok">
            Alla steg i planen är ikryssade — håll rutinen.
          </p>
        )}
      </section>

      <section className="mt-8">
        <h2 className="display text-xl font-semibold text-ink">
          Horisonter 30 / 60 / 90
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          In = kundfakturor som förfaller inom perioden (inkl. redan förfallna).
          Ut = hela skulden om den förfaller inom horisonten, annars delbetalningar
          i perioden, plus återkommande kostnader (1/2/3 månader). Prognossaldo*
          bygger på samma logik + kontosaldo, övrigt kassaflöde och kredit kvar.
        </p>
        <div className="mt-4 grid gap-3 lg:grid-cols-3">
          {plan.horizons.map((h) => (
            <div
              key={h.days}
              className="rounded-[var(--radius)] border border-border bg-surface p-4"
            >
              <p className="text-sm font-semibold text-ink">{h.label}</p>
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between gap-2">
                  <dt className="text-ink-muted">In (förfaller)</dt>
                  <dd>
                    <Money amount={h.inflow} size="sm" tone="ok" />
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-ink-muted">Ut (planerat)</dt>
                  <dd>
                    <Money amount={-h.outflow} size="sm" tone="danger" />
                  </dd>
                </div>
                <div className="flex justify-between gap-2 border-t border-border pt-2">
                  <dt className="text-ink-muted">Netto period</dt>
                  <dd>
                    <Money
                      amount={h.net}
                      size="sm"
                      tone={h.net < 0 ? "danger" : "ok"}
                    />
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-ink-muted">Prognossaldo*</dt>
                  <dd>
                    <Money
                      amount={h.forecastBalance}
                      size="sm"
                      tone={h.forecastBalance < 0 ? "danger" : "default"}
                    />
                  </dd>
                </div>
                {plan.creditLimit > 0 ? (
                  <div className="flex justify-between gap-2">
                    <dt className="text-ink-muted">Kredit kvar i kalkyl</dt>
                    <dd>
                      <Money amount={h.creditLeft} size="sm" tone="warn" />
                    </dd>
                  </div>
                ) : null}
              </dl>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-ink-muted">
          *Prognossaldo kommer från kassaflödeskalkylen (förväntat scenario).
        </p>
      </section>

      <ActionBlock
        title="Gör nu"
        actions={nowActions}
        done={done}
        onToggle={toggleDone}
      />
      <ActionBlock
        title="Inom 30 dagar"
        actions={d30}
        done={done}
        onToggle={toggleDone}
      />
      <ActionBlock
        title="Inom 60 dagar"
        actions={d60}
        done={done}
        onToggle={toggleDone}
      />
      <ActionBlock
        title="Inom 90 dagar"
        actions={d90}
        done={done}
        onToggle={toggleDone}
      />

      <p className="mt-2 text-xs text-ink-muted">
        {doneCount} av {plan.actions.length} steg avklarade
        {openActions.length > 0
          ? ` · ${openActions.length} kvar`
          : " · bra jobbat"}
        .
      </p>

      <section className="mt-8 grid gap-6 lg:grid-cols-2">
        <div>
          <h2 className="display text-xl font-semibold text-ink">
            Ring dessa kunder först
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Dessa fakturor = inkassosteget ovan. Börja högst upp.
          </p>
          {plan.callCustomers.length === 0 ? (
            <p className="mt-3 text-sm text-ink-muted">
              Inga öppna kundfakturor.{" "}
              <Link href="/byggdagbok" className="text-accent underline">
                Logga tid och fakturera
              </Link>
              .
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border rounded-[var(--radius)] border border-border bg-surface">
              {plan.callCustomers.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/fakturor/${c.id}`}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-sm transition hover:bg-surface-muted/60"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink">{c.label}</p>
                      <p className="text-xs text-ink-muted">
                        {c.overdue ? "Förfallen · " : "Förfaller "}
                        {formatDateSv(c.dueDate)}
                      </p>
                    </div>
                    <Money
                      amount={c.amount}
                      size="sm"
                      tone={c.overdue ? "danger" : "ok"}
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h2 className="display text-xl font-semibold text-ink">
            Prioritera dessa skulder
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Dessa skulder = förhandlingssteget. Använd avbetalningsförslaget —
            töm inte krediten.
          </p>
          {plan.payDebts.length === 0 ? (
            <p className="mt-3 text-sm text-ink-muted">
              Inga öppna leverantörsskulder just nu.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border rounded-[var(--radius)] border border-border bg-surface">
              {plan.payDebts.map((d) => (
                <li key={d.id}>
                  <Link
                    href={`/skulder/${d.id}`}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-sm transition hover:bg-surface-muted/60"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink">{d.label}</p>
                      <p className="text-xs text-ink-muted">
                        {d.overdue ? "Förfallen · " : "Förfaller "}
                        {formatDateSv(d.dueDate)}
                        {d.nextInstallment > 0
                          ? ` · nästa del ${formatSek(d.nextInstallment)}`
                          : ""}
                      </p>
                    </div>
                    <Money
                      amount={d.amount}
                      size="sm"
                      tone={d.overdue ? "danger" : "warn"}
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

function ActionBlock({
  title,
  actions,
  done,
  onToggle,
}: {
  title: string;
  actions: SurvivalAction[];
  done: Record<string, boolean>;
  onToggle: (id: string) => void;
}) {
  if (actions.length === 0) return null;

  return (
    <section className="mt-8">
      <h2 className="display text-xl font-semibold text-ink">{title}</h2>
      <ul className="mt-3 space-y-2">
        {actions.map((a) => {
          const isDone = Boolean(done[a.id]);
          return (
            <li
              key={a.id}
              className={`rounded-[var(--radius)] border px-4 py-3 ${
                isDone
                  ? "border-border bg-surface-muted/40 opacity-70"
                  : "border-border bg-surface"
              }`}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <label className="flex min-w-0 cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    className="mt-1 h-5 w-5 accent-[var(--accent)]"
                    checked={isDone}
                    onChange={() => onToggle(a.id)}
                  />
                  <span>
                    <span className="flex flex-wrap items-center gap-2">
                      <StatusBadge
                        label={
                          a.priority === "high"
                            ? "Viktigt"
                            : a.priority === "medium"
                              ? "Nästa"
                              : "Senare"
                        }
                        tone={
                          a.priority === "high"
                            ? "danger"
                            : a.priority === "medium"
                              ? "warn"
                              : "neutral"
                        }
                      />
                      <StatusBadge
                        label={horizonLabel(a.horizon)}
                        tone="neutral"
                      />
                      <span
                        className={`font-medium text-ink ${
                          isDone ? "line-through" : ""
                        }`}
                      >
                        {a.title}
                      </span>
                    </span>
                    <span className="mt-1 block text-sm text-ink-muted">
                      {a.body}
                    </span>
                    {a.amount != null && a.amount > 0 ? (
                      <span className="mt-1 block text-sm font-medium text-ink">
                        {formatSek(a.amount)}
                      </span>
                    ) : null}
                  </span>
                </label>
                {a.href ? (
                  <Link
                    href={a.href}
                    className="shrink-0 text-sm font-medium text-accent underline"
                  >
                    {a.hrefLabel ?? "Öppna"}
                  </Link>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
