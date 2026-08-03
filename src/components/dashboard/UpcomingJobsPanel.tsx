"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  Field,
  PrimaryButton,
  SecondaryButton,
  SelectInput,
  TextInput,
} from "@/components/ui/FormField";
import { Money } from "@/components/ui/Money";
import { useAppStore } from "@/data/store";
import {
  listDiaryProjectsForInvoice,
  type DiaryProjectSummary,
} from "@/lib/diary-invoice";
import { FullCoverageHypothesis } from "@/components/dashboard/FullCoverageHypothesis";
import {
  calcFreeMoney,
  calcUpcomingJobsScenario,
} from "@/lib/free-money";
import { addDaysIso, formatDateSv, formatSek, todayIso } from "@/lib/format";
import type { CashflowEvent, UpcomingJobDetails } from "@/types";

const JOB_PREFIX = "Kommande jobb:";
const PAY_PRESETS = [10, 15, 20, 30] as const;

function parseNum(raw: string): number {
  if (!raw.trim()) return 0;
  const n = Number(raw.replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
}

function strNum(n: number): string {
  if (!n) return "";
  return String(n).replace(".", ",");
}

function plainSek(n: number): string {
  return Math.round(n).toLocaleString("sv-SE");
}

function parseSekPart(raw: string): number {
  const n = Number(raw.replace(/[^\d.,-]/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

function daysBetweenIso(from: string, to: string): number | null {
  const a = new Date(`${from}T12:00:00`);
  const b = new Date(`${to}T12:00:00`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null;
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

function parseJobFromDescription(description: string): UpcomingJobDetails {
  const body = description.replace(JOB_PREFIX, "").trim();
  const paren = body.match(/^(.*?)\s*\((.*)\)\s*$/);
  const titlePart = (paren?.[1] ?? body).trim();
  const details = paren?.[2] ?? "";

  let jobName = titlePart;
  let customerLabel = "";
  const kundSep = " · kund ";
  const kundAt = titlePart.lastIndexOf(kundSep);
  if (kundAt >= 0) {
    jobName = titlePart.slice(0, kundAt).trim();
    customerLabel = titlePart.slice(kundAt + kundSep.length).trim();
  }

  const daysM = details.match(/(\d+(?:[.,]\d+)?)\s*dagar/);
  const timM = details.match(/(\d+(?:[.,]\d+)?)\s*tim/);
  const laborM = details.match(/arbete\s+([\d\s\u00a0\u202f]+)\s*kr/i);
  const matM = details.match(/material\s+([\d\s\u00a0\u202f]+)\s*kr/i);
  const bilM = details.match(/bil\s+([\d\s\u00a0\u202f]+)\s*kr/i);

  const projectDays = daysM ? parseNum(daysM[1]) : undefined;
  const hoursPerWorker = timM ? parseNum(timM[1]) : undefined;
  const labor = laborM ? parseSekPart(laborM[1]) : 0;
  const materials = matM ? parseSekPart(matM[1]) : 0;
  const travel = bilM ? parseSekPart(bilM[1]) : 0;

  let hourlyRate: number | undefined;
  if (labor > 0 && hoursPerWorker && hoursPerWorker > 0) {
    hourlyRate = Math.round((labor / hoursPerWorker) * 100) / 100;
  }

  let hoursPerDay: number | undefined;
  if (
    projectDays &&
    projectDays > 0 &&
    hoursPerWorker &&
    hoursPerWorker > 0
  ) {
    hoursPerDay = Math.round((hoursPerWorker / projectDays) * 100) / 100;
  }

  return {
    jobName,
    customerLabel: customerLabel || undefined,
    projectDays: projectDays && projectDays > 0 ? projectDays : undefined,
    hoursPerDay,
    hoursPerWorker:
      hoursPerWorker && hoursPerWorker > 0 ? hoursPerWorker : undefined,
    hourlyRate,
    workers: 1,
    travel: travel > 0 ? travel : undefined,
    materials: materials > 0 ? materials : undefined,
  };
}

export function UpcomingJobsPanel() {
  const { data, addCashflowEvent, removeCashflowEvent, updateCashflowEvent } =
    useAppStore();
  const formRef = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [jobName, setJobName] = useState("");
  const [customerLabel, setCustomerLabel] = useState("");
  const [diaryProjectId, setDiaryProjectId] = useState("");
  const [hourlyRate, setHourlyRate] = useState("");
  const [workers, setWorkers] = useState("1");
  const [projectDays, setProjectDays] = useState("");
  const [hoursPerDay, setHoursPerDay] = useState("8");
  const [hoursPerWorker, setHoursPerWorker] = useState("");
  const [travel, setTravel] = useState("");
  const [materials, setMaterials] = useState("");
  const [amountOverride, setAmountOverride] = useState("");
  const [useOverride, setUseOverride] = useState(false);
  const [payDate, setPayDate] = useState(addDaysIso(todayIso(), 30));
  const [payPresetDays, setPayPresetDays] = useState<number | null>(30);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [open, editingId]);

  function syncHoursFromDays(daysRaw: string, perDayRaw: string) {
    const days = parseNum(daysRaw);
    const perDay = parseNum(perDayRaw) || 8;
    if (days > 0) {
      setHoursPerWorker(strNum(days * perDay));
      setUseOverride(false);
    }
  }

  const diaryProjects = useMemo(
    () => listDiaryProjectsForInvoice(data),
    [data],
  );

  function applyPayPreset(days: number) {
    setPayPresetDays(days);
    setPayDate(addDaysIso(todayIso(), days));
  }

  const calculated = useMemo(() => {
    const rate = parseNum(hourlyRate) || 0;
    const gubbar = parseNum(workers) || 0;
    const timmar = parseNum(hoursPerWorker) || 0;
    const resor = parseNum(travel) || 0;
    const mat = parseNum(materials) || 0;
    const labor = rate * gubbar * timmar;
    const fromParts = labor + resor + mat;
    const override = parseNum(amountOverride);
    const total =
      useOverride &&
      amountOverride.trim() !== "" &&
      !Number.isNaN(override) &&
      override > 0
        ? override
        : fromParts;
    return { labor, resor, mat, fromParts, total, timmar };
  }, [
    hourlyRate,
    workers,
    hoursPerWorker,
    travel,
    materials,
    amountOverride,
    useOverride,
  ]);

  const upcomingJobs = useMemo(
    () =>
      data.cashflowEvents
        .filter(
          (e) =>
            !e.archivedAt &&
            e.type === "kundbetalning" &&
            e.amount > 0 &&
            e.description.startsWith(JOB_PREFIX) &&
            e.date >= todayIso(),
        )
        .sort((a, b) => a.date.localeCompare(b.date)),
    [data.cashflowEvents],
  );

  const summary = useMemo(() => calcFreeMoney(data), [data]);
  const scenario = useMemo(
    () => calcUpcomingJobsScenario(data, summary),
    [data, summary],
  );

  function resetForm() {
    setEditingId(null);
    setJobName("");
    setCustomerLabel("");
    setDiaryProjectId("");
    setHourlyRate("");
    setWorkers("1");
    setProjectDays("");
    setHoursPerDay("8");
    setHoursPerWorker("");
    setTravel("");
    setMaterials("");
    setAmountOverride("");
    setUseOverride(false);
    setPayPresetDays(30);
    setPayDate(addDaysIso(todayIso(), 30));
    setError("");
  }

  function closeForm() {
    resetForm();
    setOpen(false);
  }

  function fillFromDetails(details: UpcomingJobDetails, amount: number) {
    setJobName(details.jobName);
    setCustomerLabel(details.customerLabel ?? "");
    setWorkers(details.workers && details.workers > 0 ? String(details.workers) : "1");
    setProjectDays(
      details.projectDays && details.projectDays > 0
        ? String(details.projectDays)
        : "",
    );
    setHoursPerDay(
      details.hoursPerDay && details.hoursPerDay > 0
        ? strNum(details.hoursPerDay)
        : "8",
    );
    setHoursPerWorker(
      details.hoursPerWorker && details.hoursPerWorker > 0
        ? strNum(details.hoursPerWorker)
        : "",
    );
    setHourlyRate(
      details.hourlyRate && details.hourlyRate > 0
        ? strNum(details.hourlyRate)
        : "",
    );
    setTravel(
      details.travel && details.travel > 0 ? strNum(details.travel) : "",
    );
    setMaterials(
      details.materials && details.materials > 0
        ? strNum(details.materials)
        : "",
    );

    const rate = details.hourlyRate ?? 0;
    const gubbar = details.workers && details.workers > 0 ? details.workers : 1;
    const timmar = details.hoursPerWorker ?? 0;
    const fromParts =
      rate * gubbar * timmar + (details.travel ?? 0) + (details.materials ?? 0);

    if (fromParts > 0 && Math.abs(fromParts - amount) <= 1) {
      setAmountOverride("");
      setUseOverride(false);
    } else {
      setAmountOverride(strNum(amount));
      setUseOverride(true);
    }
  }

  function startEdit(job: CashflowEvent) {
    const details =
      job.upcomingJob?.jobName
        ? job.upcomingJob
        : parseJobFromDescription(job.description);

    setEditingId(job.id);
    setDiaryProjectId("");
    fillFromDetails(details, job.amount);
    setPayDate(job.date);
    const delta = daysBetweenIso(todayIso(), job.date);
    setPayPresetDays(
      delta !== null && (PAY_PRESETS as readonly number[]).includes(delta)
        ? delta
        : null,
    );
    setError("");
    setOpen(true);
  }

  function applyDiaryProject(summary: DiaryProjectSummary) {
    const title = summary.customerName
      ? `${summary.projectName} · ${summary.customerName}`
      : summary.projectName;
    setJobName(title);
    setCustomerLabel(summary.customerName ?? "");
    setDiaryProjectId(summary.projectId);
    setTravel(strNum(summary.mileageExVat));
    setMaterials(strNum(summary.materialsExVat));
    setWorkers("1");
    setUseOverride(false);
    setAmountOverride("");
    setHoursPerWorker(
      summary.billableHours > 0 ? strNum(summary.billableHours) : "",
    );
    if (summary.dateFrom && summary.dateTo) {
      const from = new Date(`${summary.dateFrom}T12:00:00`);
      const to = new Date(`${summary.dateTo}T12:00:00`);
      const span = Math.max(
        1,
        Math.round((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24)) + 1,
      );
      setProjectDays(String(span));
    }
    if (summary.billableHours > 0 && summary.laborExVat > 0) {
      const avgRate =
        Math.round((summary.laborExVat / summary.billableHours) * 100) / 100;
      setHourlyRate(strNum(avgRate));
    }
    setError("");
  }

  function buildUpcomingJob(): UpcomingJobDetails {
    const days = parseNum(projectDays);
    const perDay = parseNum(hoursPerDay);
    const hours = parseNum(hoursPerWorker);
    const rate = parseNum(hourlyRate);
    const gubbar = parseNum(workers);
    const resor = parseNum(travel);
    const mat = parseNum(materials);
    return {
      jobName: jobName.trim(),
      customerLabel: customerLabel.trim() || undefined,
      projectDays: days > 0 ? days : undefined,
      hoursPerDay: perDay > 0 ? perDay : undefined,
      hoursPerWorker: hours > 0 ? hours : undefined,
      hourlyRate: rate > 0 ? rate : undefined,
      workers: gubbar > 0 ? gubbar : 1,
      travel: resor > 0 ? resor : undefined,
      materials: mat > 0 ? mat : undefined,
    };
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!jobName.trim()) {
      setError("Ange vad jobbet gäller.");
      return;
    }
    if (!(calculated.total > 0)) {
      setError(
        "Fyll i timpeng/timmar/resor/material — eller ange totalbelopp direkt.",
      );
      return;
    }
    if (!payDate) {
      setError("Ange när pengarna ungefär kommer in.");
      return;
    }

    const days = parseNum(projectDays);
    const detailParts = [
      days > 0 ? `${days} dagar` : null,
      calculated.timmar > 0 ? `${calculated.timmar} tim` : null,
      calculated.labor > 0 ? `arbete ${plainSek(calculated.labor)} kr` : null,
      calculated.mat > 0 ? `material ${plainSek(calculated.mat)} kr` : null,
      calculated.resor > 0 ? `bil ${plainSek(calculated.resor)} kr` : null,
    ].filter(Boolean);

    const suffix = detailParts.length ? ` (${detailParts.join(", ")})` : "";
    const customerBit = customerLabel.trim()
      ? ` · kund ${customerLabel.trim()}`
      : "";
    const description = `${JOB_PREFIX} ${jobName.trim()}${customerBit}${suffix}`;
    const scenarioWeights = {
      forsiktigt: 0.5,
      forvantat: 0.85,
      optimistiskt: 1,
    };
    const upcomingJob = buildUpcomingJob();

    if (editingId) {
      updateCashflowEvent(editingId, {
        date: payDate,
        type: "kundbetalning",
        description,
        amount: calculated.total,
        scenarioWeights,
        upcomingJob,
      });
    } else {
      addCashflowEvent({
        date: payDate,
        type: "kundbetalning",
        description,
        amount: calculated.total,
        scenarioWeights,
        upcomingJob,
      });
    }

    closeForm();
  }

  const jobForm = open ? (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      className="mt-4 space-y-3 rounded-[var(--radius)] border border-accent/30 bg-accent-soft/20 p-4"
    >
      <p className="text-sm font-semibold text-ink">
        {editingId ? "Ändra kommande jobb" : "Nytt kommande jobb"}
      </p>
      {editingId ? (
        <p className="text-xs text-ink-muted">
          Justera fälten och tryck Spara ändringar — listan och hypotesen
          uppdateras.
        </p>
      ) : null}

      {diaryProjects.length > 0 ? (
        <div className="space-y-2 rounded-[var(--radius)] border border-border bg-surface p-3">
          <p className="text-sm font-medium text-ink">Hämta från byggdagbok</p>
          <Field label="Projekt i dagboken">
            <SelectInput
              value={diaryProjectId}
              onChange={(e) => setDiaryProjectId(e.target.value)}
            >
              <option value="">Välj projekt…</option>
              {diaryProjects.map((p) => (
                <option key={p.projectId} value={p.projectId}>
                  {p.projectName}
                  {p.customerName ? ` · ${p.customerName}` : ""} ·{" "}
                  {p.totalExVat.toLocaleString("sv-SE")} kr
                </option>
              ))}
            </SelectInput>
          </Field>
          <SecondaryButton
            type="button"
            disabled={!diaryProjectId}
            onClick={() => {
              const selected = diaryProjects.find(
                (p) => p.projectId === diaryProjectId,
              );
              if (selected) applyDiaryProject(selected);
            }}
          >
            Hämta till formuläret
          </SecondaryButton>
        </div>
      ) : null}

      <Field label="Vad gäller jobbet?">
        <TextInput
          value={jobName}
          onChange={(e) => setJobName(e.target.value)}
          placeholder="t.ex. Staket Villa Berg"
          required
        />
      </Field>
      <Field label="Kund (valfritt)">
        <TextInput
          value={customerLabel}
          onChange={(e) => setCustomerLabel(e.target.value)}
          placeholder="t.ex. Petter Kaspersson"
        />
      </Field>

      <p className="text-sm font-medium text-ink">Räkna ihop (valfritt)</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label="Antal dagar"
          hint="Uppdaterar timmar automatiskt (dagar × timmar/dag)"
        >
          <TextInput
            inputMode="numeric"
            value={projectDays}
            onChange={(e) => {
              setProjectDays(e.target.value);
              syncHoursFromDays(e.target.value, hoursPerDay);
            }}
            placeholder="t.ex. 5"
          />
        </Field>
        <Field label="Timmar per dag" hint="Standard 8">
          <TextInput
            inputMode="decimal"
            value={hoursPerDay}
            onChange={(e) => {
              setHoursPerDay(e.target.value);
              syncHoursFromDays(projectDays, e.target.value);
            }}
            placeholder="t.ex. 8"
          />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Timpeng (kr)" hint="Exkl. moms">
          <TextInput
            inputMode="decimal"
            value={hourlyRate}
            onChange={(e) => {
              setHourlyRate(e.target.value);
              setUseOverride(false);
            }}
            placeholder="t.ex. 550"
          />
        </Field>
        <Field label="Antal gubbar">
          <TextInput
            inputMode="numeric"
            value={workers}
            onChange={(e) => {
              setWorkers(e.target.value);
              setUseOverride(false);
            }}
            placeholder="t.ex. 2"
          />
        </Field>
        <Field
          label="Timmar per gubbe"
          hint={
            projectDays
              ? `${projectDays} dagar × ${hoursPerDay || "8"} tim = ${hoursPerWorker || "—"}`
              : "Kan räknas från antal dagar"
          }
        >
          <TextInput
            inputMode="decimal"
            value={hoursPerWorker}
            onChange={(e) => {
              setHoursPerWorker(e.target.value);
              setUseOverride(false);
            }}
            placeholder="t.ex. 16"
          />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Resor / bil (kr)">
          <TextInput
            inputMode="decimal"
            value={travel}
            onChange={(e) => {
              setTravel(e.target.value);
              setUseOverride(false);
            }}
            placeholder="t.ex. 800"
          />
        </Field>
        <Field label="Material (kr)">
          <TextInput
            inputMode="decimal"
            value={materials}
            onChange={(e) => {
              setMaterials(e.target.value);
              setUseOverride(false);
            }}
            placeholder="t.ex. 12000"
          />
        </Field>
      </div>

      {calculated.fromParts > 0 ? (
        <div className="rounded-[var(--radius)] border border-border bg-surface px-3 py-2 text-sm text-ink-muted">
          <p>
            {calculated.timmar > 0 ? `${calculated.timmar} tim · ` : null}
            Arbete <Money amount={calculated.labor} size="sm" /> · Material{" "}
            <Money amount={calculated.mat} size="sm" /> · Bil{" "}
            <Money amount={calculated.resor} size="sm" />
          </p>
          <p className="mt-1 font-medium text-ink">
            Summa <Money amount={calculated.fromParts} size="sm" />
          </p>
        </div>
      ) : null}

      <Field
        label="Eller totalbelopp direkt (kr)"
        hint="Låser totalsumman — töm fältet för att räkna från dagar/timmar igen"
      >
        <TextInput
          inputMode="decimal"
          value={amountOverride}
          onChange={(e) => {
            setAmountOverride(e.target.value);
            setUseOverride(e.target.value.trim() !== "");
          }}
          placeholder="t.ex. 45000"
        />
      </Field>

      <div className="space-y-2">
        <p className="text-sm font-medium text-ink">
          När kommer pengarna ungefär?
        </p>
        <div className="flex flex-wrap gap-2">
          {PAY_PRESETS.map((days) => (
            <button
              key={days}
              type="button"
              onClick={() => applyPayPreset(days)}
              className={`min-h-11 rounded-[var(--radius)] border px-3 text-sm font-medium transition ${
                payPresetDays === days
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-border bg-surface text-ink-muted hover:border-accent/40 hover:text-ink"
              }`}
            >
              {days} dagar
            </button>
          ))}
        </div>
        <Field label="Eget datum">
          <TextInput
            type="date"
            value={payDate}
            onChange={(e) => {
              setPayDate(e.target.value);
              setPayPresetDays(null);
            }}
            required
          />
        </Field>
      </div>

      {calculated.total > 0 ? (
        <p className="text-sm text-ink-muted">
          Belopp i hypotesen:{" "}
          <span className="font-medium text-ink">
            {formatSek(calculated.total)}
          </span>
          {calculated.timmar > 0 ? ` (${calculated.timmar} tim)` : null}.
        </p>
      ) : null}

      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <PrimaryButton type="submit">
          {editingId ? "Spara ändringar" : "Lägg till jobb"}
        </PrimaryButton>
        <SecondaryButton type="button" onClick={closeForm}>
          Avbryt
        </SecondaryButton>
      </div>
    </form>
  ) : null;

  const freeWithJobsTone = scenario
    ? scenario.freeMoneyWithJobs < 0
      ? "danger"
      : scenario.freeMoneyWithJobs < 50000
        ? "warn"
        : "ok"
    : "default";
  const roomWithJobsTone = scenario
    ? scenario.roomToActWithJobs < 0
      ? "danger"
      : scenario.roomToActWithJobs < 50000
        ? "warn"
        : "ok"
    : "default";

  return (
    <section className="rounded-[var(--radius)] border-2 border-dashed border-accent/40 bg-accent-soft/20 p-5 md:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-accent">
            Hypotes — räknas inte in i siffrorna ovan
          </p>
          <h2 className="display mt-1 text-2xl font-semibold text-ink">
            Om kommande jobb kommer in
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-ink-muted">
            Här samlas hypoteser: enskilda kommande jobb och full täckning för
            gubbarna framåt. Det är en separat bild — inte samma sak som de
            verkliga siffrorna högre upp på sidan.
          </p>
        </div>
        <PrimaryButton
          type="button"
          onClick={() => {
            if (open) {
              closeForm();
            } else {
              resetForm();
              setOpen(true);
            }
          }}
        >
          {open ? "Stäng" : "Lägg in kommande jobb"}
        </PrimaryButton>
      </div>

      {jobForm}

      <FullCoverageHypothesis />

      {upcomingJobs.length > 0 ? (
        <p className="mt-5 text-sm font-semibold text-ink">
          Inlagda kommande jobb
        </p>
      ) : null}

      {upcomingJobs.length > 0 ? (
        <ul className="mt-2 divide-y divide-border rounded-[var(--radius)] border border-border bg-surface">
          {upcomingJobs.map((job) => {
            const isEditing = editingId === job.id;
            return (
              <li
                key={job.id}
                className={`flex flex-col gap-2 px-3 py-3 text-sm sm:flex-row sm:items-center sm:justify-between ${
                  isEditing ? "bg-accent-soft/50" : ""
                }`}
              >
                <div className="min-w-0">
                  <p className="font-medium text-ink">
                    {job.description.replace(JOB_PREFIX, "").trim()}
                  </p>
                  <p className="text-ink-muted">
                    Förväntad inbetalning {formatDateSv(job.date)}
                    {isEditing ? " · redigeras ovan" : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                  <Money amount={job.amount} size="sm" tone="ok" />
                  <div className="flex flex-wrap gap-2">
                    <PrimaryButton
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        startEdit(job);
                      }}
                    >
                      {isEditing ? "Redigeras…" : "Ändra"}
                    </PrimaryButton>
                    <SecondaryButton
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (editingId === job.id) closeForm();
                        removeCashflowEvent(job.id);
                      }}
                    >
                      Ta bort
                    </SecondaryButton>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-5 text-sm text-ink-muted">
          Inga enskilda kommande jobb inlagda ännu — du kan ändå räkna på full
          täckning ovan.
        </p>
      )}

      {scenario ? (
        <div className="mt-5 space-y-5">
          <div>
            <p className="text-sm font-semibold text-ink">
              Om inlagda jobb kommer in — fria pengar &amp; handlingsutrymme
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Nuvarande moms, personal och skulder ligger kvar. Plus förväntad
              inbetalning, minus personalavsättningar, bil och material inkl.
              moms. Omvänd moms på jobben (0 kr utgående) — men moms på inköpt
              material räknas med.
            </p>
            <div
              className={`mt-3 grid gap-3 ${summary.hasCreditFacility ? "sm:grid-cols-2" : ""}`}
            >
              <div className="rounded-[var(--radius)] border border-border bg-surface px-4 py-4">
                <p className="text-sm text-ink-muted">
                  Pengar fria att använda
                </p>
                <div className="mt-2">
                  <Money
                    amount={scenario.freeMoneyWithJobs}
                    size="xl"
                    tone={freeWithJobsTone}
                  />
                </div>
                <p className="mt-2 text-xs text-ink-muted">
                  Verkligt nu: {formatSek(summary.freeMoney)}
                </p>
                <p className="text-xs font-medium text-ok">
                  {scenario.freeMoneyDelta >= 0 ? "+" : ""}
                  {formatSek(scenario.freeMoneyDelta)} i hypotesen
                </p>
              </div>
              {summary.hasCreditFacility ? (
                <div className="rounded-[var(--radius)] border border-border bg-surface px-4 py-4">
                  <p className="text-sm text-ink-muted">
                    Totalt handlingsutrymme
                  </p>
                  <div className="mt-2">
                    <Money
                      amount={scenario.roomToActWithJobs}
                      size="xl"
                      tone={roomWithJobsTone}
                    />
                  </div>
                  <p className="mt-2 text-xs text-ink-muted">
                    Verkligt nu: {formatSek(summary.roomToAct)}
                  </p>
                  <p className="text-xs font-medium text-ok">
                    {scenario.roomToActDelta >= 0 ? "+" : ""}
                    {formatSek(scenario.roomToActDelta)} i hypotesen
                  </p>
                </div>
              ) : null}
            </div>
            <ul className="mt-3 space-y-1 text-xs text-ink-muted">
              <li>
                + Förväntad inbetalning: {formatSek(scenario.jobsExpected)}{" "}
                (av {formatSek(scenario.jobsTotal)})
              </li>
              <li>
                − Arbetsgivaravgift &amp; skatt:{" "}
                {formatSek(scenario.estimatedEmployerAndTax)}
              </li>
              <li>
                − Semesteravsättning: {formatSek(scenario.estimatedVacation)}
              </li>
              <li>
                Utgående moms på jobben:{" "}
                {formatSek(scenario.estimatedVatReserve)} (omvänd moms)
              </li>
              {scenario.estimatedMaterialsExVat > 0 ? (
                <>
                  <li>
                    − Material: {formatSek(scenario.estimatedMaterialsExVat)}{" "}
                    exkl. moms
                  </li>
                  <li>
                    − Moms på material:{" "}
                    {formatSek(scenario.estimatedMaterialsVat)} (betalas vid
                    köp; ingående moms dras av mot moms att lägga undan)
                  </li>
                </>
              ) : null}
              {scenario.estimatedTravel > 0 ? (
                <li>− Bil/resor: {formatSek(scenario.estimatedTravel)}</li>
              ) : null}
              <li>
                Uppskattad lön: {formatSek(scenario.estimatedWageGross)}
              </li>
              {scenario.supplierDebtTotal > 0 || scenario.debtsInPeriod > 0 ? (
                <li>
                  − Skulder t.o.m. sista jobbets betaldatum:{" "}
                  {formatSek(scenario.debtsInPeriod)}
                  {scenario.debtsInPeriodCount > 0
                    ? ` (${scenario.debtsInPeriodCount} planerade)`
                    : ""}
                  {scenario.supplierDebtTotal > 0 ? (
                    <>
                      {" "}
                      · totalt kvar {formatSek(scenario.supplierDebtTotal)}
                    </>
                  ) : null}
                </li>
              ) : null}
            </ul>
          </div>

          <div>
            <p className="text-sm font-semibold text-ink">
              Hypotetisk likviditetsprognos
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Jämför huvudprognosen (utan jobb) med samma prognos om jobben
              betalas in. {scenario.jobCount} jobb · förväntat ca{" "}
              {formatSek(scenario.jobsExpected)}.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {(
                [
                  [
                    "30 dagar",
                    scenario.forecastWithJobs30,
                    scenario.forecastWithoutJobs30,
                  ],
                  [
                    "60 dagar",
                    scenario.forecastWithJobs60,
                    scenario.forecastWithoutJobs60,
                  ],
                  [
                    "90 dagar",
                    scenario.forecastWithJobs90,
                    scenario.forecastWithoutJobs90,
                  ],
                  [
                    "120 dagar",
                    scenario.forecastWithJobs120,
                    scenario.forecastWithoutJobs120,
                  ],
                ] as const
              ).map(([label, withJobs, withoutJobs]) => {
                const delta = withJobs - withoutJobs;
                return (
                  <div
                    key={label}
                    className="rounded-[var(--radius)] border border-border bg-surface px-3 py-3"
                  >
                    <p className="text-xs text-ink-muted">Om {label}</p>
                    <p className="mt-1 text-xs text-ink-muted">
                      Utan jobb:{" "}
                      <span className="font-medium text-ink">
                        {formatSek(withoutJobs)}
                      </span>
                    </p>
                    <p className="text-xs text-ink-muted">
                      Med jobb:{" "}
                      <span className="font-medium text-ink">
                        {formatSek(withJobs)}
                      </span>
                    </p>
                    {delta !== 0 ? (
                      <p className="mt-2 text-sm font-semibold text-ok">
                        +{formatSek(delta)}
                      </p>
                    ) : (
                      <p className="mt-2 text-xs text-ink-muted">
                        Ingen effekt i den här perioden
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
