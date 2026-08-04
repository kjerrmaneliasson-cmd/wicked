"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { BankCsvReminderBanner } from "@/components/bank/BankCsvReminderBanner";
import { CashAdvicePanel } from "@/components/dashboard/CashAdvicePanel";
import { CreditFacilityCard } from "@/components/dashboard/CreditFacilityCard";
import { MoneyGuide } from "@/components/dashboard/MoneyGuide";
import { WickedHeroVisual } from "@/components/dashboard/WickedHeroVisual";
import { UpcomingJobsPanel } from "@/components/dashboard/UpcomingJobsPanel";
import { HdhPromo } from "@/components/hdh/HdhPromo";
import { ForecastDisclaimer } from "@/components/ui/ForecastDisclaimer";
import { Money } from "@/components/ui/Money";
import { useVatView } from "@/components/vat/VatViewProvider";
import { useAppStore } from "@/data/store";
import { latestBankImportAt } from "@/lib/bank/reminder";
import { calcFreeMoney } from "@/lib/free-money";
import { addDaysIso, formatDateSv, formatSek, todayIso } from "@/lib/format";
import { buildAiInsights } from "@/modules/ai";
import { calcCompanyHealth } from "@/modules/health";
import type { CompanyHealthResult } from "@/modules/health";
import { snapshotFromApp } from "@/modules/pixelworld";
import type { ProjectStatus } from "@/types";
import {
  displayFromExVat,
  displayFromIncVat,
  remainingExVat,
} from "@/lib/vat-view";

const glassPanel =
  "rounded-2xl border border-white/12 bg-black/40 px-4 py-4 shadow-lg backdrop-blur-md sm:px-5 sm:py-5";
const glassKpi =
  "rounded-2xl border border-white/12 bg-black/35 px-4 py-4 shadow-lg backdrop-blur-md transition hover:border-gold/35";

/** Kryssade dagens uppgifter — nollställs nästa kalenderdag. */
const DONE_TASKS_KEY = "wicked-dashboard-done-tasks-v1";

function loadDoneTasksForDay(day: string): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(DONE_TASKS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as { day?: string; done?: Record<string, boolean> };
    if (parsed.day !== day || !parsed.done) return {};
    return parsed.done;
  } catch {
    return {};
  }
}

function saveDoneTasksForDay(day: string, done: Record<string, boolean>) {
  try {
    localStorage.setItem(DONE_TASKS_KEY, JSON.stringify({ day, done }));
  } catch {
    /* ignore */
  }
}

const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  planerad: "Planerad",
  pagaende: "Pågående",
  pausad: "Pausad",
  avslutad: "Avslutad",
  fakturerad: "Fakturerad",
};

function greetingForNow(name: string) {
  const h = new Date().getHours();
  const part = h < 10 ? "God morgon" : h < 17 ? "God dag" : "God kväll";
  return name ? `${part}, ${name}` : part;
}

function nowStamp() {
  return new Intl.DateTimeFormat("sv-SE", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

function Panel({
  title,
  children,
  className = "",
  action,
}: {
  title: string;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
}) {
  return (
    <section className={`${glassPanel} ${className}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-wide text-ink">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function KpiCard({
  label,
  children,
  hint,
  href,
  accent,
  onClick,
  expanded,
}: {
  label: string;
  children: ReactNode;
  hint?: ReactNode;
  href?: string;
  accent?: string;
  onClick?: () => void;
  expanded?: boolean;
}) {
  const inner = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium tracking-wide text-ink-muted uppercase">
          {label}
        </p>
        {accent ? (
          <span className="text-sm" aria-hidden>
            {accent}
          </span>
        ) : null}
      </div>
      <div className="mt-2 text-2xl font-semibold tabular text-ink sm:text-3xl">
        {children}
      </div>
      {hint ? <div className="mt-1.5 text-xs text-ink-muted">{hint}</div> : null}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-expanded={expanded}
        className={`${glassKpi} w-full text-left ${expanded ? "border-gold/45" : ""}`}
      >
        {inner}
      </button>
    );
  }

  if (href) {
    return (
      <Link href={href} className={glassKpi}>
        {inner}
      </Link>
    );
  }
  return <div className={glassKpi}>{inner}</div>;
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
    <div className="rounded-xl border border-border bg-surface px-4 py-4">
      <p className="text-sm text-ink-muted">{label}</p>
      <div className="mt-2">
        <Money amount={amount} size="lg" tone={tone} />
      </div>
      {hint ? <p className="mt-2 text-xs text-ink-muted">{hint}</p> : null}
    </div>
  );
}

function prioLabel(priority: "high" | "medium" | "low"): string {
  if (priority === "high") return "Hög";
  if (priority === "medium") return "Medel";
  return "Låg";
}

function prioClass(prio: string) {
  if (prio === "Hög") return "bg-danger-soft text-danger";
  if (prio === "Medel") return "bg-warn-soft text-warn";
  return "bg-surface-muted text-ink-muted";
}

function HealthDetail({ health }: { health: CompanyHealthResult }) {
  const tone =
    health.band === "excellent" || health.band === "good"
      ? "text-ok"
      : health.band === "risk"
        ? "text-warn"
        : "text-danger";
  const followTone =
    health.followPlan.band === "excellent" || health.followPlan.band === "good"
      ? "text-ok"
      : health.followPlan.band === "risk"
        ? "text-warn"
        : "text-danger";

  return (
    <section className={`${glassPanel}`}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="text-sm font-medium text-ink-muted">Idag</p>
          <p className={`display mt-1 text-4xl font-semibold tabular ${tone}`}>
            {health.score}
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            {health.bandLabel} · 0–100
          </p>
          <div className="mt-2 h-3 w-full max-w-[10rem] overflow-hidden rounded-full bg-black/30">
            <div
              className="h-full rounded-full bg-gold transition-all"
              style={{ width: `${health.score}%` }}
            />
          </div>
        </div>
        <div className="rounded-xl border border-accent/30 bg-accent-soft/20 px-3 py-3">
          <p className="text-sm font-medium text-accent">
            Om du följer planen (90 dagar)
          </p>
          <p
            className={`display mt-1 text-4xl font-semibold tabular ${followTone}`}
          >
            {health.followPlan.score}
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            {health.followPlan.bandLabel}
            {health.followPlan.delta !== 0
              ? ` · ${health.followPlan.delta > 0 ? "+" : ""}${health.followPlan.delta}`
              : ""}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-ink-muted">
            {health.followPlan.summary}
          </p>
        </div>
      </div>
      <p className="mt-4 max-w-3xl text-sm leading-relaxed text-ink">
        {health.explanation}
      </p>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {health.factors.map((f) => (
          <li
            key={f.id}
            className="rounded-xl border border-border/70 bg-black/20 px-3 py-2"
          >
            <p className="text-xs text-ink-muted">{f.label}</p>
            <p className="tabular text-sm font-semibold text-ink">{f.score}</p>
            <p className="mt-0.5 text-xs text-ink-muted">{f.detail}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function DashboardPage() {
  const { data } = useAppStore();
  const { vatView, vatLabel } = useVatView();
  const vatRate = data.settings.vatRatePercent || 25;
  const summary = calcFreeMoney(data);
  const health = calcCompanyHealth(data);
  const insights = buildAiInsights(data).slice(0, 3);
  const pixel = snapshotFromApp(data);

  const openProjects = data.projects.filter(
    (p) => !p.archivedAt && p.status !== "avslutad" && p.status !== "fakturerad",
  );
  const activeProjects = openProjects.filter((p) => p.status === "pagaende");
  const freeTone =
    summary.freeMoney < 0 ? "danger" : summary.freeMoney < 50000 ? "warn" : "ok";
  const roomTone =
    summary.roomToAct < 0
      ? "danger"
      : summary.roomToAct < 50000
        ? "warn"
        : "ok";

  const openInvoices = data.customerInvoices.filter(
    (i) =>
      !i.archivedAt &&
      !i.voidedAt &&
      i.status !== "betald" &&
      i.status !== "utkast" &&
      i.remainingAmount > 0,
  );
  const today = todayIso();
  const overdueInvoices = openInvoices.filter((i) => i.dueDate < today);
  const draftInvoiceCount = data.customerInvoices.filter(
    (i) => !i.archivedAt && !i.voidedAt && i.status === "utkast",
  ).length;
  const diaryCutoff = addDaysIso(today, -60);
  const unpaidDiaryHint = data.workLogs.some(
    (w) =>
      !w.archivedAt && w.billableHours > 0 && w.date >= diaryCutoff,
  );
  const lastBankImport = latestBankImportAt(data.bankTransactions ?? []);

  const displayReceivables = openInvoices.reduce(
    (sum, i) =>
      sum +
      displayFromExVat(remainingExVat(i), vatView, vatRate, i.reverseCharge),
    0,
  );
  const displayOverdue = overdueInvoices.reduce(
    (sum, i) =>
      sum +
      displayFromExVat(remainingExVat(i), vatView, vatRate, i.reverseCharge),
    0,
  );

  const firstName = data.profile.fullName?.split(" ")[0] ?? "";
  const greeting = greetingForNow(firstName);

  const isWeekend = (() => {
    const dow = new Date().getDay(); // 0=sön … 6=lör
    return dow === 0 || dow === 6;
  })();

  const tasks = useMemo(() => {
    const actions = health.todayActions.slice(0, 5);
    if (!actions.length) {
      return [
        {
          text: "Inga akuta uppgifter - håll kursen.",
          priority: "low" as const,
        },
      ];
    }
    return actions.map((text, i) => {
      const matched = insights.find(
        (insight) => insight.body === text || insight.title === text,
      );
      const priority =
        matched?.priority ??
        (i === 0 ? ("high" as const) : i === 1 ? ("medium" as const) : ("low" as const));
      return { text, priority };
    });
  }, [health.todayActions, insights]);

  const [doneTasks, setDoneTasks] = useState<Record<string, boolean>>({});
  const [showEconomy, setShowEconomy] = useState(false);
  const [showHealthDetail, setShowHealthDetail] = useState(false);

  useEffect(() => {
    setDoneTasks(loadDoneTasksForDay(today));
  }, [today]);

  function toggleDoneTask(taskText: string) {
    setDoneTasks((prev) => {
      const next = { ...prev, [taskText]: !prev[taskText] };
      saveDoneTasksForDay(today, next);
      return next;
    });
  }

  const projectRows = useMemo(() => {
    const source =
      activeProjects.length > 0 ? activeProjects : openProjects.slice(0, 4);
    return source.slice(0, 4).map((p) => {
      const customer =
        data.customers.find((c) => c.id === p.customerId)?.name ?? "—";
      const status = p.status ?? "planerad";
      return {
        id: p.id,
        title: p.name,
        meta: `${customer} · ${PROJECT_STATUS_LABEL[status]}`,
      };
    });
  }, [activeProjects, openProjects, data.customers]);

  const recentEvents = useMemo(() => {
    const events: {
      id: string;
      tone: string;
      title: string;
      meta: string;
      href?: string;
    }[] = [];
    const paid = data.customerInvoices
      .filter((i) => !i.archivedAt && i.status === "betald")
      .slice(-3)
      .reverse();
    for (const inv of paid) {
      events.push({
        id: `paid-${inv.id}`,
        tone: "bg-ok",
        title: "Betalning mottagen",
        meta: `${inv.invoiceNumber || "Faktura"} · ${formatDateSv(inv.invoiceDate)}`,
        href: `/fakturor/${inv.id}`,
      });
    }
    const quotes = (data.quotes ?? [])
      .filter((q) => !q.archivedAt)
      .slice(-2)
      .reverse();
    for (const q of quotes) {
      events.push({
        id: `quote-${q.id}`,
        tone: "bg-sky",
        title: `Offert ${q.status}`,
        meta: q.title || q.quoteNumber || "Offert",
        href: "/offerter",
      });
    }
    const customers = data.customers.filter((c) => !c.archivedAt).slice(-2);
    for (const c of customers) {
      events.push({
        id: `cust-${c.id}`,
        tone: "bg-gold",
        title: "Kund i registret",
        meta: c.name,
        href: "/kunder",
      });
    }
    return events.slice(0, 5);
  }, [data.customerInvoices, data.quotes, data.customers]);

  const forecastBars = useMemo(() => {
    // Samma serie: likviditetsprognos (inte fria pengar). Minus = stapel nedåt.
    const points = [
      { label: "Nu", value: summary.forecastNow },
      { label: "30d", value: summary.forecast30 },
      { label: "60d", value: summary.forecast60 },
      { label: "90d", value: summary.forecast90 },
      { label: "120d", value: summary.forecast120 },
    ];
    const max = Math.max(...points.map((p) => Math.abs(p.value)), 1);
    return points.map((p) => ({
      ...p,
      h: Math.max(6, Math.round((Math.abs(p.value) / max) * 36)),
      pos: p.value >= 0,
    }));
  }, [
    summary.forecastNow,
    summary.forecast30,
    summary.forecast60,
    summary.forecast90,
    summary.forecast120,
  ]);

  const aiLead =
    health.band === "excellent" || health.band === "good"
      ? `Ditt företag mår ${health.bandLabel.toLowerCase()} idag.`
      : `Företagshälsan är på ${health.bandLabel.toLowerCase()}.`;

  const quickActions = [
    { href: "/kunder", label: "Ny kund" },
    { href: "/offerter", label: "Ny offert" },
    { href: "/fakturor/ny", label: "Ny faktura" },
    { href: "/revisor", label: "Till revisorn" },
    { href: "/projekt", label: "Nytt projekt" },
  ];

  return (
    <div className="space-y-5 pb-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {greeting}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {data.organization.name
              ? data.organization.name
              : "Kontrollrummet - lugn översikt."}
          </p>
        </div>
        <p className="rounded-full border border-border bg-surface/80 px-3 py-1.5 text-xs text-ink-muted tabular sm:text-sm">
          {nowStamp()}
        </p>
      </header>

      <BankCsvReminderBanner />

      <section
        className={`grid gap-3 sm:grid-cols-2 ${
          summary.hasCreditFacility ? "xl:grid-cols-5" : "xl:grid-cols-4"
        }`}
      >
        <KpiCard
          label="Företagshälsa"
          accent="*"
          hint={
            showHealthDetail
              ? "Dölj förklaring"
              : `${health.bandLabel} · plan → ${health.followPlan.score}`
          }
          expanded={showHealthDetail}
          onClick={() => setShowHealthDetail((v) => !v)}
        >
          <span
            className={
              health.band === "critical" || health.band === "risk"
                ? "text-danger"
                : "text-ok"
            }
          >
            {health.score}
          </span>
        </KpiCard>
        <KpiCard
          label="Fria pengar"
          hint="Efter skulder & reserv"
          href="/overlevnad"
        >
          <Money amount={summary.freeMoney} size="lg" tone={freeTone} />
        </KpiCard>
        {summary.hasCreditFacility ? (
          <KpiCard
            label="Handlingsutrymme"
            hint="Inkl. kvar kredit"
            href="/overlevnad"
          >
            <Money amount={summary.roomToAct} size="lg" tone={roomTone} />
          </KpiCard>
        ) : null}
        <KpiCard
          label="Fakturor"
          href="/fakturor"
          hint={
            overdueInvoices.length ? (
              <span className="text-warn">
                {overdueInvoices.length} förfallna
              </span>
            ) : (
              "obetalda"
            )
          }
        >
          {openInvoices.length}
        </KpiCard>
        <KpiCard
          label="Projekt"
          href="/projekt"
          hint={
            activeProjects.length > 0
              ? `${activeProjects.length} pågående av ${openProjects.length}`
              : `${openProjects.length} öppna`
          }
        >
          {openProjects.length}
        </KpiCard>
      </section>

      <MoneyGuide
        freeMoney={summary.freeMoney}
        roomToAct={summary.roomToAct}
        forecastNow={summary.forecastNow}
        hasCreditFacility={summary.hasCreditFacility}
        freeTone={freeTone}
        roomTone={roomTone}
      />

      {showHealthDetail ? <HealthDetail health={health} /> : null}

      <WickedHeroVisual companyName={data.organization.name} />

      <div className="grid gap-4 lg:grid-cols-12">
        <Panel title="AI-assistent" className="lg:col-span-4">
          <p className="text-sm font-medium text-ink">{aiLead}</p>
          <p className="mt-1 text-xs text-ink-muted">
            {insights.length
              ? `${insights.length} saker behöver din uppmärksamhet.`
              : "Inget akut just nu."}
          </p>
          <ul className="mt-4 space-y-2.5">
            {insights.map((insight, idx) => {
              const prio = prioLabel(insight.priority);
              const body = (
                <>
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gold/20 text-xs font-bold text-gold">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium text-ink">
                        {insight.title}
                      </p>
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-xs font-semibold tracking-wide uppercase ${prioClass(prio)}`}
                      >
                        {prio}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
                      {insight.body}
                    </p>
                  </div>
                </>
              );
              return (
                <li key={insight.id}>
                  {insight.href ? (
                    <Link
                      href={insight.href}
                      className="flex gap-3 rounded-xl border border-border/70 bg-black/20 px-3 py-2.5 transition hover:border-gold/40"
                    >
                      {body}
                    </Link>
                  ) : (
                    <div className="flex gap-3 rounded-xl border border-border/70 bg-black/20 px-3 py-2.5">
                      {body}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <Link
            href="/simulering"
            className="mt-3 inline-block text-sm font-medium text-gold hover:underline"
          >
            Simulera inköp
          </Link>
        </Panel>

        <Panel title="Dagens uppgifter" className="lg:col-span-4">
          {isWeekend ? (
            <p className="mb-2 px-2 text-sm text-ink-muted">
              Helg — fokusera det som är akut, resten måndag.
            </p>
          ) : null}
          <ul className="space-y-1">
            {tasks.map((task) => {
              const checked = Boolean(doneTasks[task.text]);
              const prio = prioLabel(task.priority);
              const taskClass = checked
                ? "block text-sm text-ink-muted line-through"
                : "block text-sm text-ink";
              return (
                <li key={task.text}>
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl px-2 py-2.5 hover:bg-black/20">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDoneTask(task.text)}
                      className="mt-1"
                      style={{ accentColor: "var(--gold)" }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className={taskClass}>{task.text}</span>
                      <span
                        className={`mt-1 inline-block rounded-md px-1.5 py-0.5 text-xs font-semibold tracking-wide uppercase ${prioClass(prio)}`}
                      >
                        {prio}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel
          title="Aktiva projekt"
          className="lg:col-span-4"
          action={
            <Link
              href="/projekt"
              className="text-xs font-medium text-gold hover:underline"
            >
              Alla
            </Link>
          }
        >
          {isWeekend ? (
            <p className="mb-3 text-xs text-ink-muted">
              Helg — standardarbetstid är måndag–fredag.
            </p>
          ) : null}
          {projectRows.length ? (
            <ul className="space-y-2">
              {projectRows.map((item) => (
                <li key={item.id}>
                  <Link
                    href="/projekt"
                    className="block rounded-xl border border-border/70 bg-black/20 px-3 py-2.5 transition hover:border-gold/40"
                  >
                    <p className="text-sm font-medium text-ink">{item.title}</p>
                    <p className="text-xs text-ink-muted">{item.meta}</p>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-muted">
              Inga öppna projekt.{" "}
              <Link href="/projekt" className="text-gold hover:underline">
                Skapa projekt
              </Link>
            </p>
          )}
        </Panel>

        <Panel title="Senaste händelser" className="lg:col-span-4">
          {recentEvents.length ? (
            <ul className="space-y-3">
              {recentEvents.map((e) => {
                const content = (
                  <>
                    <span
                      className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${e.tone}`}
                    />
                    <div>
                      <p className="text-sm text-ink">{e.title}</p>
                      <p className="text-xs text-ink-muted">{e.meta}</p>
                    </div>
                  </>
                );
                return (
                  <li key={e.id}>
                    {e.href ? (
                      <Link
                        href={e.href}
                        className="flex items-start gap-3 rounded-lg transition hover:opacity-90"
                      >
                        {content}
                      </Link>
                    ) : (
                      <div className="flex items-start gap-3">{content}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-ink-muted">Inga händelser ännu.</p>
          )}
        </Panel>

        <Panel title="Snabbåtgärder" className="lg:col-span-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {quickActions.map((a) => (
              <Link
                key={a.href + a.label}
                href={a.href}
                className="rounded-xl border border-border bg-black/20 px-3 py-3 text-center text-xs font-medium text-ink transition hover:border-gold/40 hover:text-gold"
              >
                {a.label}
              </Link>
            ))}
          </div>
          <p className="mt-3 text-xs text-ink-muted">
            Fordon i världen: {pixel.vehicleCount} · Personal:{" "}
            {pixel.employeeCount}
          </p>
        </Panel>

        <Panel
          title="Likviditetsprognos"
          className="lg:col-span-4"
          action={
            <span
              className={`text-xs tabular ${summary.forecastNow < 0 ? "text-danger" : "text-ink-muted"}`}
            >
              {formatSek(summary.forecastNow)}
            </span>
          }
        >
          <p className="mb-2 text-[11px] text-ink-muted">
            Kontantläge över tid — inte samma sak som fria pengar (
            {formatSek(summary.freeMoney)}).
          </p>
          <div className="flex h-28 items-stretch gap-1.5">
            {forecastBars.map((b) => (
              <div
                key={b.label}
                className="flex flex-1 flex-col items-center"
                title={`${b.label}: ${formatSek(b.value)}`}
              >
                <div className="flex w-full flex-1 flex-col justify-end">
                  {b.pos ? (
                    <div
                      className="mx-auto w-full max-w-7 rounded-t-md bg-ok/80"
                      style={{ height: b.h }}
                    />
                  ) : (
                    <div className="flex-1" />
                  )}
                </div>
                <div className="h-px w-full bg-border" />
                <div className="flex w-full flex-1 flex-col justify-start">
                  {!b.pos ? (
                    <div
                      className="mx-auto w-full max-w-7 rounded-b-md bg-danger/70"
                      style={{ height: b.h }}
                    />
                  ) : null}
                </div>
                <span className="mt-1 text-xs text-ink-muted">{b.label}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-ink-muted">
            Bank + kredit ± kommande flöden. Grön upp / röd ner. Öppna{" "}
            <Link href="/kassaflode" className="text-gold hover:underline">
              kassaflöde
            </Link>{" "}
            för dag för dag.
          </p>
        </Panel>
      </div>

      <HdhPromo variant="banner" dismissible className="mt-2" />

      <div className="border-t border-border pt-4">
        <button
          type="button"
          onClick={() => setShowEconomy((v) => !v)}
          className="flex w-full items-center justify-between rounded-xl border border-border bg-surface/60 px-4 py-3 text-left text-sm font-medium text-ink hover:border-gold/30"
        >
          <span>Visa mer ekonomi</span>
          <span className="text-ink-muted">
            {showEconomy ? "Dölj" : "Öppna"}
          </span>
        </button>
      </div>

      {showEconomy ? (
        <div className="space-y-6">
          <section className="rounded-xl border border-border bg-surface p-5 shadow-sm md:p-7">
            <p className="text-sm font-medium text-ink-muted">
              Fria pengar (efter skulder &amp; reserv)
            </p>
            <div className="mt-2">
              <Money amount={summary.freeMoney} size="xl" tone={freeTone} />
            </div>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-muted">
              Kontosaldo minus moms, nettolön, AG/personalskatt/semester och hela
              leverantörsskulden. Inte samma sak som likviditetsprognosen ovan.
            </p>
            <div className="mt-5">
              <ForecastDisclaimer
                details={[
                  "Fria pengar = kontosaldo − (moms + nettolön + AG/skatt/semester + leverantörsskuld).",
                  "Belopp du redan lagt undan i reserver räknas bort.",
                ]}
              />
            </div>
          </section>

          {summary.hasCreditFacility ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <section className="rounded-xl border border-accent/25 bg-accent-soft/40 p-5 md:p-6">
                <p className="text-sm font-medium text-accent">
                  Totalt handlingsutrymme
                </p>
                <div className="mt-2">
                  <Money amount={summary.roomToAct} size="xl" tone={roomTone} />
                </div>
              </section>
              <CreditFacilityCard
                creditLimit={summary.creditLimit}
                creditAvailable={summary.creditAvailable}
                creditUsed={summary.creditUsed}
              />
            </div>
          ) : null}

          <CashAdvicePanel
            payload={{
              summary,
              openInvoiceCount: openInvoices.length,
              draftInvoiceCount,
              unpaidDiaryHint,
              lastBankImportAt: lastBankImport?.toISOString() ?? null,
              bankTransactionCount: (data.bankTransactions ?? []).length,
            }}
          />

          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <Stat label="På kontot nu" amount={summary.bankBalance} />
            <Stat
              label="Kunder är skyldiga dig"
              amount={displayReceivables}
              hint={vatLabel}
            />
            <Stat
              label="Förfallna kundfakturor"
              amount={displayOverdue}
              tone={displayOverdue > 0 ? "danger" : "ok"}
            />
            <Stat
              label="Leverantörsskulder"
              amount={displayFromIncVat(
                summary.supplierDebtTotal,
                vatView,
                vatRate,
              )}
              tone={summary.supplierDebtTotal > 0 ? "warn" : "default"}
            />
            <Stat
              label="Moms att lägga undan"
              amount={summary.vatToReserve}
              tone="warn"
            />
            <Stat
              label="Betalningar 30 dagar"
              amount={summary.paymentsNext30Days}
              tone="warn"
            />
          </section>

          <section>
            <h2 className="display text-2xl font-semibold text-ink">
              Prognos för likviditet
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Stat
                label="Om 30 dagar"
                amount={summary.forecast30}
                tone={summary.forecast30 < 0 ? "danger" : "default"}
              />
              <Stat
                label="Om 60 dagar"
                amount={summary.forecast60}
                tone={summary.forecast60 < 0 ? "danger" : "default"}
              />
              <Stat
                label="Om 90 dagar"
                amount={summary.forecast90}
                tone={summary.forecast90 < 0 ? "danger" : "default"}
              />
              <Stat
                label="Om 120 dagar"
                amount={summary.forecast120}
                tone={summary.forecast120 < 0 ? "danger" : "default"}
              />
            </div>
          </section>

          <UpcomingJobsPanel />
        </div>
      ) : null}
    </div>
  );
}
