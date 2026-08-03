"use client";

import { useMemo, useState } from "react";
import { DebtRepaymentPlanPanel } from "@/components/debts/DebtRepaymentPlanPanel";
import {
  Field,
  PrimaryButton,
  SecondaryButton,
  TextInput,
} from "@/components/ui/FormField";
import { Money } from "@/components/ui/Money";
import { useAppStore } from "@/data/store";
import {
  calcFreeMoney,
  employeesWithWage,
} from "@/lib/free-money";
import { calcFullCoverageFollowPlan } from "@/lib/full-coverage-follow-plan";
import { formatSek } from "@/lib/format";
import { printFullCoverageGoal } from "@/lib/full-coverage-print";

const HORIZONS = [30, 60, 90, 120] as const;

function parseNum(raw: string): number {
  if (!raw.trim()) return 0;
  const n = Number(raw.replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

function defaultWorkers(activeCount: number): string {
  return String(Math.max(1, activeCount || 1));
}

function defaultRate(employees: { billableRateExVat: number }[]): string {
  const withRate = employees.filter((e) => e.billableRateExVat > 0);
  if (withRate.length === 0) return "550";
  const avg =
    withRate.reduce((sum, e) => sum + e.billableRateExVat, 0) / withRate.length;
  return String(Math.round(avg));
}

export function FullCoverageHypothesis() {
  const { data } = useAppStore();
  const employees = data.employees.filter((e) => !e.archivedAt);
  const paidEmployees = employeesWithWage(data);
  const unpaidEmployees = employees.filter((e) => e.hourlyWage <= 0);
  const wageHint =
    paidEmployees.length > 0
      ? `Lön: ${paidEmployees.map((e) => e.name).join(", ")}` +
        (unpaidEmployees.length > 0
          ? ` · Tar inte ut lön: ${unpaidEmployees.map((e) => e.name).join(", ")}`
          : "") +
        " (timlön under Personalen)."
      : unpaidEmployees.length > 0
        ? `Ingen med timlön > 0 kr (${unpaidEmployees.map((e) => e.name).join(", ")} tar inte ut lön) — lön schablonberäknas.`
        : "Ingen personal med timlön > 0 kr — lön schablonberäknas.";
  const [workers, setWorkers] = useState(() =>
    defaultWorkers(employees.length),
  );
  const [hourlyRate, setHourlyRate] = useState(() => defaultRate(employees));
  const [hoursPerDay, setHoursPerDay] = useState("8");
  const [carCount, setCarCount] = useState("1");
  const [ratePerCar, setRatePerCar] = useState("400");
  const [fuelPerWeek, setFuelPerWeek] = useState("");
  const [insurancePerMonth, setInsurancePerMonth] = useState("");
  const [vehicleTaxPerYear, setVehicleTaxPerYear] = useState("");
  const [horizon, setHorizon] = useState<(typeof HORIZONS)[number]>(30);

  const summary = useMemo(() => calcFreeMoney(data), [data]);

  const follow = useMemo(
    () =>
      calcFullCoverageFollowPlan(data, {
        workers: parseNum(workers),
        calendarDays: horizon,
        hourlyRate: parseNum(hourlyRate),
        hoursPerDay: parseNum(hoursPerDay) || 8,
        carCount: parseNum(carCount),
        ratePerCar: parseNum(ratePerCar),
        fuelPerWeek: parseNum(fuelPerWeek),
        insurancePerMonth: parseNum(insurancePerMonth),
        vehicleTaxPerYear: parseNum(vehicleTaxPerYear),
      }),
    [
      data,
      workers,
      horizon,
      hourlyRate,
      hoursPerDay,
      carCount,
      ratePerCar,
      fuelPerWeek,
      insurancePerMonth,
      vehicleTaxPerYear,
    ],
  );
  const coverage = follow?.coverage ?? null;
  const repaymentPlan = follow?.plan ?? null;

  const freeTone = coverage
    ? coverage.freeMoneyWithCoverage < 0
      ? "danger"
      : coverage.freeMoneyWithCoverage < 50000
        ? "warn"
        : "ok"
    : "default";
  const roomTone = coverage
    ? coverage.roomToActWithCoverage < 0
      ? "danger"
      : coverage.roomToActWithCoverage < 50000
        ? "warn"
        : "ok"
    : "default";
  const netTone = coverage
    ? coverage.netAfterCosts < 0
      ? "danger"
      : "ok"
    : "default";

  function handlePrintGoal() {
    if (!coverage) return;
    printFullCoverageGoal({
      organizationName: data.organization.name || "Wicked Business",
      horizonDays: horizon,
      workers: parseNum(workers),
      hourlyRate: parseNum(hourlyRate),
      hoursPerDay: parseNum(hoursPerDay) || 8,
      carCount: parseNum(carCount),
      ratePerCar: parseNum(ratePerCar),
      fuelPerWeek: parseNum(fuelPerWeek),
      insurancePerMonth: parseNum(insurancePerMonth),
      vehicleTaxPerYear: parseNum(vehicleTaxPerYear),
      freeMoneyNow: summary.freeMoney,
      roomToActNow: summary.roomToAct,
      coverage,
    });
  }

  return (
    <div className="mt-5 rounded-[var(--radius)] border border-border bg-surface px-4 py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-ink">
            Full täckning framåt
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Vad händer om gubbarna har full beläggning. Timpeng är det ni
            fakturerar kunden; lön tas från anställdas timlön (inte 0 kr). Fyll
            i timmar, bilar, bränsle, försäkring och fordonsskatt. Vardagar
            mån–fre. Omvänd moms på intäkten.
          </p>
        </div>
        {coverage ? (
          <div className="flex flex-wrap gap-2">
            <PrimaryButton type="button" onClick={handlePrintGoal}>
              Skriv ut / spara PDF
            </PrimaryButton>
          </div>
        ) : null}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {HORIZONS.map((days) => (
          <button
            key={days}
            type="button"
            onClick={() => setHorizon(days)}
            className={`min-h-11 rounded-[var(--radius)] border px-3 text-sm font-medium transition ${
              horizon === days
                ? "border-accent bg-accent-soft text-accent"
                : "border-border bg-surface text-ink-muted hover:border-accent/40 hover:text-ink"
            }`}
          >
            {days} dagar
          </button>
        ))}
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Antal gubbar" hint={wageHint}>
          <TextInput
            inputMode="numeric"
            value={workers}
            onChange={(e) => setWorkers(e.target.value)}
            placeholder="t.ex. 3"
          />
        </Field>
        <Field
          label="Timpeng mot kund (kr)"
          hint="Det företaget fakturerar — inte gubbens lön"
        >
          <TextInput
            inputMode="decimal"
            value={hourlyRate}
            onChange={(e) => setHourlyRate(e.target.value)}
            placeholder="t.ex. 550"
          />
        </Field>
        <Field label="Fakturerbara timmar per dag" hint="Per gubbe">
          <TextInput
            inputMode="decimal"
            value={hoursPerDay}
            onChange={(e) => setHoursPerDay(e.target.value)}
            placeholder="t.ex. 8"
          />
        </Field>
        <Field label="Antal bilar per dag">
          <TextInput
            inputMode="numeric"
            value={carCount}
            onChange={(e) => setCarCount(e.target.value)}
            placeholder="t.ex. 1 eller 2"
          />
        </Field>
        <Field label="Belopp per bil och dag (kr)" hint="Fakturerat, exkl. moms">
          <TextInput
            inputMode="decimal"
            value={ratePerCar}
            onChange={(e) => setRatePerCar(e.target.value)}
            placeholder="t.ex. 400"
          />
        </Field>
        <Field
          label="Bensin/diesel per vecka (kr)"
          hint="Alla bilar tillsammans"
        >
          <TextInput
            inputMode="decimal"
            value={fuelPerWeek}
            onChange={(e) => setFuelPerWeek(e.target.value)}
            placeholder="t.ex. 2500"
          />
        </Field>
        <Field label="Försäkring per månad (kr)" hint="Alla bilar">
          <TextInput
            inputMode="decimal"
            value={insurancePerMonth}
            onChange={(e) => setInsurancePerMonth(e.target.value)}
            placeholder="t.ex. 1800"
          />
        </Field>
        <Field label="Fordonsskatt per år (kr)" hint="Alla bilar">
          <TextInput
            inputMode="decimal"
            value={vehicleTaxPerYear}
            onChange={(e) => setVehicleTaxPerYear(e.target.value)}
            placeholder="t.ex. 6000"
          />
        </Field>
      </div>

      {coverage ? (
        <div className="mt-4 space-y-4">
          <div className="rounded-[var(--radius)] border border-border bg-surface-muted/40 px-3 py-3 text-sm text-ink-muted">
            <p>
              {coverage.workDays} vardagar · {coverage.billableHours} tim ·
              arbete{" "}
              <span className="font-medium text-ink">
                {formatSek(coverage.laborTotal)}
              </span>{" "}
              · {coverage.carCount} bil
              {coverage.carCount === 1 ? "" : "ar"}{" "}
              <span className="font-medium text-ink">
                {formatSek(coverage.travelTotal)}
              </span>
            </p>
            <p className="mt-1 font-medium text-ink">
              Totalt {formatSek(coverage.revenueTotal)} · förväntat ca{" "}
              {formatSek(coverage.revenueExpected)} (85 %)
            </p>
          </div>

          <div
            className={`grid gap-3 ${summary.hasCreditFacility ? "sm:grid-cols-2" : ""}`}
          >
            <div className="rounded-[var(--radius)] border border-border px-4 py-3">
              <p className="text-sm text-ink-muted">
                Pengar fria att använda
              </p>
              <div className="mt-1">
                <Money
                  amount={coverage.freeMoneyWithCoverage}
                  size="lg"
                  tone={freeTone}
                />
              </div>
              <p className="mt-1 text-xs text-ink-muted">
                Verkligt nu: {formatSek(summary.freeMoney)}
              </p>
              <p className="text-xs font-medium text-ok">
                {coverage.freeMoneyDelta >= 0 ? "+" : ""}
                {formatSek(coverage.freeMoneyDelta)}
              </p>
            </div>
            {summary.hasCreditFacility ? (
              <div className="rounded-[var(--radius)] border border-border px-4 py-3">
                <p className="text-sm text-ink-muted">
                  Totalt handlingsutrymme
                </p>
                <div className="mt-1">
                  <Money
                    amount={coverage.roomToActWithCoverage}
                    size="lg"
                    tone={roomTone}
                  />
                </div>
                <p className="mt-1 text-xs text-ink-muted">
                  Verkligt nu: {formatSek(summary.roomToAct)}
                </p>
                <p className="text-xs font-medium text-ok">
                  {coverage.roomToActDelta >= 0 ? "+" : ""}
                  {formatSek(coverage.roomToActDelta)}
                </p>
              </div>
            ) : null}
          </div>

          <div className="rounded-[var(--radius)] border border-border px-4 py-3">
            <p className="text-sm text-ink-muted">
              Likviditet om {coverage.calendarDays} dagar
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Utan täckning:{" "}
              <span className="font-medium text-ink">
                {formatSek(coverage.forecastWithout)}
              </span>
            </p>
            <p className="text-xs text-ink-muted">
              Med full täckning (efter kostnader):{" "}
              <span className="font-medium text-ink">
                {formatSek(coverage.forecastWith)}
              </span>
            </p>
            <p
              className={`mt-2 text-sm font-semibold ${coverage.forecastDelta >= 0 ? "text-ok" : "text-danger"}`}
            >
              {coverage.forecastDelta >= 0 ? "+" : ""}
              {formatSek(coverage.forecastDelta)}
            </p>
          </div>

          <div className="rounded-[var(--radius)] border border-border px-4 py-3">
            <p className="text-sm font-medium text-ink">Efter alla poster</p>
            <ul className="mt-2 space-y-1 text-xs text-ink-muted">
              <li>
                + Förväntad inbetalning: {formatSek(coverage.revenueExpected)}
              </li>
              <li>
                − Arbetsgivaravgift &amp; skatt:{" "}
                {formatSek(coverage.estimatedEmployerAndTax)}
              </li>
              <li>
                − Semesteravsättning: {formatSek(coverage.estimatedVacation)}
              </li>
              <li>
                + Bil (fakturerat, ingår i intäkt): {coverage.carCount} st ×{" "}
                {formatSek(coverage.ratePerCar)}/dag · totalt{" "}
                {formatSek(coverage.travelTotal)}
              </li>
              <li>
                − Bensin/diesel: {formatSek(coverage.fuelPerWeek)}/vecka ·
                perioden {formatSek(coverage.fuelTotal)}
              </li>
              <li>
                − Försäkring: {formatSek(coverage.insurancePerMonth)}/mån ·
                perioden {formatSek(coverage.insuranceTotal)}
              </li>
              <li>
                − Fordonsskatt: {formatSek(coverage.vehicleTaxPerYear)}/år ·
                perioden {formatSek(coverage.vehicleTaxTotal)}
              </li>
              <li>
                Utgående moms: {formatSek(coverage.estimatedVatReserve)}{" "}
                (omvänd moms)
              </li>
              <li>
                − Uppskattad lön (det gubben får):{" "}
                {formatSek(coverage.estimatedWageGross)}
                {coverage.paidStaffNames.length > 0 ? (
                  <> — {coverage.paidStaffNames.join(", ")}</>
                ) : coverage.paidStaffCount === 0 ? (
                  <> (schablon — ingen med timlön &gt; 0 kr)</>
                ) : null}
                {coverage.zeroWageStaffNames.length > 0 ? (
                  <>
                    {" "}
                    · {coverage.zeroWageStaffNames.join(", ")} tar ut 0 kr
                  </>
                ) : null}
                {parseNum(workers) >
                coverage.paidStaffNames.length +
                  coverage.zeroWageStaffNames.length &&
                coverage.paidStaffCount > 0 ? (
                  <> · + snittlön för extra gubbar utöver listan</>
                ) : null}
              </li>
              {coverage.supplierDebtTotal > 0 || coverage.debtsInPeriod > 0 ? (
                <li>
                  − Skulder i perioden ({horizon}d):{" "}
                  {formatSek(coverage.debtsInPeriod)}
                  {coverage.debtsInPeriodCount > 0
                    ? ` (${coverage.debtsInPeriodCount} skulder med utbetalning)`
                    : " (inga utbetalningar inom perioden)"}
                  {follow && follow.supplierPaid > 0 ? (
                    <>
                      {" "}
                      · i rekommenderad plan {formatSek(follow.supplierPaid)}
                    </>
                  ) : null}
                  {coverage.supplierDebtTotal > 0 ? (
                    <>
                      {" "}
                      · totalt kvar nu {formatSek(coverage.supplierDebtTotal)}
                    </>
                  ) : null}
                </li>
              ) : null}
            </ul>
            <div className="mt-3 border-t border-border pt-3">
              <p className="text-sm text-ink-muted">Summa efter allt</p>
              <div className="mt-1">
                <Money
                  amount={coverage.netAfterCosts}
                  size="lg"
                  tone={netTone}
                />
              </div>
              <p className="mt-1 text-xs text-ink-muted">
                Nettot från full täckning i perioden
                {coverage.debtsInPeriod > 0
                  ? ", inklusive planerade skuldbetalningar"
                  : ""}
                . Driftnettot (utan att dubbelräkna skulder) läggs ovanpå dagens
                fria pengar / handlingsutrymme.
              </p>
              <div className="mt-3">
                <SecondaryButton type="button" onClick={handlePrintGoal}>
                  Skriv ut / spara PDF som mål
                </SecondaryButton>
              </div>
            </div>
          </div>

          {coverage.hasCreditFacility ? (
            <div className="rounded-[var(--radius)] border border-border px-4 py-3">
              <p className="text-sm font-semibold text-ink">
                Byggkredit — hypotetiskt efter perioden
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Om du följer rekommenderad plan för {horizon} dagar: först
                skulder i perioden, sedan amortering av kredit med det som blir
                över ({formatSek(Math.max(0, coverage.netAfterCosts))}). Vi
                rekommenderar aldrig att dra krediten tom — buffert minst{" "}
                {formatSek(coverage.creditHeadroomFloor)}. Limit{" "}
                {formatSek(coverage.creditLimit)}.
              </p>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="rounded-[var(--radius)] border border-border bg-surface-muted/40 px-3 py-3">
                  <p className="text-xs font-medium text-ink-muted">Nu</p>
                  <p className="mt-2 text-xs text-ink-muted">Kvar att utnyttja</p>
                  <Money
                    amount={coverage.creditAvailableNow}
                    size="lg"
                    tone={
                      coverage.creditAvailableNow <
                      coverage.creditLimit * 0.2
                        ? "warn"
                        : "ok"
                    }
                  />
                  <p className="mt-2 text-xs text-ink-muted">Redan utnyttjat</p>
                  <Money
                    amount={coverage.creditUsedNow}
                    size="sm"
                    tone="warn"
                  />
                </div>
                <div className="rounded-[var(--radius)] border border-accent/30 bg-accent-soft/30 px-3 py-3">
                  <p className="text-xs font-medium text-accent">
                    Efter hypotesen
                  </p>
                  <p className="mt-2 text-xs text-ink-muted">Kvar att utnyttja</p>
                  <Money
                    amount={coverage.creditAvailableAfter}
                    size="lg"
                    tone={
                      coverage.creditAvailableAfter <
                      coverage.creditLimit * 0.2
                        ? "warn"
                        : "ok"
                    }
                  />
                  <p className="mt-2 text-xs text-ink-muted">Redan utnyttjat</p>
                  <Money
                    amount={coverage.creditUsedAfter}
                    size="sm"
                    tone="warn"
                  />
                  <p
                    className={`mt-2 text-xs font-medium ${coverage.creditChange >= 0 ? "text-ok" : "text-danger"}`}
                  >
                    {coverage.creditChange >= 0
                      ? `+${formatSek(coverage.creditChange)} mer kvar att utnyttja`
                      : `${formatSek(coverage.creditChange)} mindre kvar (mer draget)`}
                  </p>
                </div>
              </div>

              {follow && follow.unpaidDebtInHorizon > 0 ? (
                <div className="mt-3 rounded-[var(--radius)] border border-danger/30 bg-danger-soft/40 px-4 py-3">
                  <p className="text-sm font-medium text-ink">
                    Saknas {formatSek(follow.unpaidDebtInHorizon)} till
                    planerade skuldbetalningar under {horizon} dagar
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Driftnettot räcker inte till hela skuldplanen i horisonten.
                    Krediten dras inte — öka intäkt eller skjut kostnader.
                  </p>
                </div>
              ) : coverage.creditBufferProtectedShortfall > 0 ? (
                <div className="mt-3 rounded-[var(--radius)] border border-danger/30 bg-danger-soft/40 px-4 py-3">
                  <p className="text-sm font-medium text-ink">
                    Saknas {formatSek(coverage.creditBufferProtectedShortfall)}{" "}
                    i perioden
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Lös det med kundinbetalningar eller lägre kostnader — inte
                    genom att tömma byggkrediten.
                  </p>
                </div>
              ) : null}

              {coverage.creditSurplusAfter > 0 ? (
                <div className="mt-3 rounded-[var(--radius)] border border-ok/30 bg-ok-soft/50 px-4 py-3">
                  <p className="text-sm text-ink-muted">
                    Över efter rekommenderad plan (skulder + kredit)
                  </p>
                  <div className="mt-1">
                    <Money
                      amount={coverage.creditSurplusAfter}
                      size="xl"
                      tone="ok"
                    />
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    Kvar enligt planen när skulder i perioden och byggkrediten
                    är hanterade.
                  </p>
                </div>
              ) : coverage.hasCreditFacility &&
                coverage.creditUsedAfter > 0 &&
                follow &&
                follow.creditPaid > 0 ? (
                <p className="mt-3 text-xs text-ink-muted">
                  Rekommenderad plan amorterar {formatSek(follow.creditPaid)} på
                  krediten, men inte hela vägen — inget över ännu.
                </p>
              ) : null}
            </div>
          ) : null}

          {repaymentPlan && repaymentPlan.steps.length > 0 ? (
            <DebtRepaymentPlanPanel
              plan={repaymentPlan}
              title="Smidigaste återbetalningen (hypotes)"
              compact
            />
          ) : null}
        </div>
      ) : (
        <p className="mt-3 text-sm text-ink-muted">
          Ange antal gubbar och timpeng för att se hypotesen.
        </p>
      )}
    </div>
  );
}
