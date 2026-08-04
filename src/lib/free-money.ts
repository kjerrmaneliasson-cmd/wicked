import type { AppData, CashflowEvent } from "@/types";
import { addDaysIso, todayIso } from "@/lib/format";
import {
  creditHeadroomFloor,
  creditUsed,
  maxRecommendedCreditDraw,
  normalizeSettings,
} from "@/lib/settings";
import {
  recurringOutflowByDays,
  supplierOutflowByLimit,
  totalSupplierOutflowByLimit,
} from "@/lib/supplier-outflow";

const UPCOMING_JOB_PREFIX = "Kommande jobb:";

export interface UpcomingJobsScenario {
  jobCount: number;
  jobsTotal: number;
  /** Inbetalning i förväntat-läge (vikt per jobb, ofta 85 %). */
  jobsExpected: number;
  /** Uppskattad bruttolön för timmarna i jobben. */
  estimatedWageGross: number;
  /** Arbetsgivaravgift + personalskatt på uppskattad lön. */
  estimatedEmployerAndTax: number;
  /** Semesteravsättning på uppskattad lön. */
  estimatedVacation: number;
  /**
   * Utgående moms att lägga undan på jobben.
   * 0 vid omvänd moms (bygg B2B) — standardantagande.
   */
  estimatedVatReserve: number;
  /** Material exkl. moms. */
  estimatedMaterialsExVat: number;
  /** Moms på inköpt material (vanligtvis 25 %) — betalas vid köp. */
  estimatedMaterialsVat: number;
  /** Bil/resor (utan moms-påslag). */
  estimatedTravel: number;
  /** Material + bil exkl. materialmoms (bakåtkompatibelt). */
  estimatedJobCosts: number;
  /** Planerade skuldbetalningar till sista jobbets betaldatum. */
  debtsInPeriod: number;
  debtsInPeriodCount: number;
  supplierDebtTotal: number;
  freeMoneyWithJobs: number;
  roomToActWithJobs: number;
  freeMoneyDelta: number;
  roomToActDelta: number;
  /** Likviditetsprognos utan kommande jobb (samma som huvudprognosen). */
  forecastWithoutJobs30: number;
  forecastWithoutJobs60: number;
  forecastWithoutJobs90: number;
  forecastWithoutJobs120: number;
  /** Likviditetsprognos om jobben betalas in (förväntat). */
  forecastWithJobs30: number;
  forecastWithJobs60: number;
  forecastWithJobs90: number;
  forecastWithJobs120: number;
}

export interface FreeMoneyBreakdown {
  bankBalance: number;
  hasCreditFacility: boolean;
  creditLimit: number;
  creditAvailable: number;
  creditUsed: number;
  vatToReserve: number;
  /** Nettolön kvar att betala ut till personal (brutto − personalskatt). */
  wagesNetToPay: number;
  /** Bruttolön för perioden (summa). */
  wagesGross: number;
  /** Hela personalkostnaden: brutto + AG + semester (efter reserver). */
  staffPayrollToCover: number;
  employerAndTaxToReserve: number;
  vacationProvision: number;
  overdueSupplierDebt: number;
  reservedDebtPayments: number;
  obligations: number;
  freeMoney: number;
  /** Fria pengar om öppna kundfakturor betalas in (kvarvarande belopp). */
  freeMoneyIfCustomersPay: number;
  roomToAct: number;
  customerReceivables: number;
  overdueCustomerInvoices: number;
  supplierDebtTotal: number;
  paymentsNext30Days: number;
  /** Likviditet idag (samma formel som prognoshorisonterna, 0 dagar fram). */
  forecastNow: number;
  forecast30: number;
  forecast60: number;
  forecast90: number;
  forecast120: number;
  /** Byggkredit kvar efter prognos (om krediten används för att täcka minus). */
  forecastCreditLeft30: number;
  forecastCreditLeft60: number;
  forecastCreditLeft90: number;
  forecastCreditLeft120: number;
}

function activeInvoices(data: AppData) {
  return data.customerInvoices.filter((i) => !i.archivedAt && !i.voidedAt);
}

function activeSupplierInvoices(data: AppData) {
  return data.supplierInvoices.filter((i) => !i.archivedAt && !i.voidedAt);
}

export function calcStaffCosts(data: AppData) {
  const { employerFeePercent, vacationProvisionPercent, employeeTaxPercent } =
    data.settings;

  return data.employees
    .filter((e) => !e.archivedAt)
    .map((employee) => {
      const gross = employee.hourlyWage * employee.hoursWorked;
      const employerFee = gross * (employerFeePercent / 100);
      const vacation = gross * (vacationProvisionPercent / 100);
      const employeeTax = gross * (employeeTaxPercent / 100);
      return {
        employee,
        gross,
        employerFee,
        vacation,
        employeeTax,
        total: gross + employerFee + vacation,
      };
    });
}

/** Heltidsmånad: 40 tim/vecka × 52 / 12 ≈ 173,3 tim. */
export const FULL_TIME_MONTH_HOURS = Math.round(((40 * 52) / 12) * 10) / 10;

export type StaffSetAsideRow = {
  employeeId: string;
  name: string;
  hours: number;
  gross: number;
  employerFee: number;
  employeeTax: number;
  vacation: number;
  /** Det som ska läggas undan (AG + skatt + semester) — inte bruttolönen. */
  setAside: number;
  takesWage: boolean;
};

export type StaffSetAsidePlan = {
  monthHoursFullTime: number;
  vacationPercent: number;
  employerFeePercent: number;
  employeeTaxPercent: number;
  /** Baserat på ifyllda periodtimmar. */
  period: { rows: StaffSetAsideRow[]; totals: StaffSetAsideTotals };
  /** Vid heltid varje månad (40 tim/vecka). */
  monthlyFullTime: { rows: StaffSetAsideRow[]; totals: StaffSetAsideTotals };
};

type StaffSetAsideTotals = {
  gross: number;
  employerFee: number;
  employeeTax: number;
  vacation: number;
  setAside: number;
};

function staffSetAsideTotals(rows: StaffSetAsideRow[]): StaffSetAsideTotals {
  return rows.reduce(
    (acc, r) => ({
      gross: acc.gross + r.gross,
      employerFee: acc.employerFee + r.employerFee,
      employeeTax: acc.employeeTax + r.employeeTax,
      vacation: acc.vacation + r.vacation,
      setAside: acc.setAside + r.setAside,
    }),
    { gross: 0, employerFee: 0, employeeTax: 0, vacation: 0, setAside: 0 },
  );
}

/**
 * Tydlig plan: hur mycket semester / AG / skatt som ska läggas undan
 * — per person och totalt, både för perioden och vid heltid/månad.
 */
export function calcStaffSetAsidePlan(data: AppData): StaffSetAsidePlan {
  const { employerFeePercent, vacationProvisionPercent, employeeTaxPercent } =
    normalizeSettings(data.settings);
  const monthHours = FULL_TIME_MONTH_HOURS;

  function rowFor(
    employee: AppData["employees"][number],
    hours: number,
  ): StaffSetAsideRow {
    const takesWage = employee.hourlyWage > 0;
    const gross = takesWage ? employee.hourlyWage * hours : 0;
    const employerFee = gross * (employerFeePercent / 100);
    const employeeTax = gross * (employeeTaxPercent / 100);
    const vacation = gross * (vacationProvisionPercent / 100);
    return {
      employeeId: employee.id,
      name: employee.name,
      hours,
      gross,
      employerFee,
      employeeTax,
      vacation,
      setAside: employerFee + employeeTax + vacation,
      takesWage,
    };
  }

  const active = data.employees.filter((e) => !e.archivedAt);
  const periodRows = active.map((e) => rowFor(e, e.hoursWorked));
  const monthlyRows = active.map((e) => rowFor(e, monthHours));

  return {
    monthHoursFullTime: monthHours,
    vacationPercent: vacationProvisionPercent,
    employerFeePercent,
    employeeTaxPercent,
    period: {
      rows: periodRows,
      totals: staffSetAsideTotals(periodRows),
    },
    monthlyFullTime: {
      rows: monthlyRows,
      totals: staffSetAsideTotals(monthlyRows),
    },
  };
}

export function calcVatSummary(data: AppData) {
  const outgoing = data.vatEntries
    .filter((e) => !e.archivedAt && e.kind === "utgaende")
    .reduce((sum, e) => sum + e.vatAmount, 0);
  const incoming = data.vatEntries
    .filter((e) => !e.archivedAt && e.kind === "ingaende")
    .reduce((sum, e) => sum + e.vatAmount, 0);
  const preliminary = Math.max(0, outgoing - incoming);
  const reserved = data.taxReserves
    .filter((r) => r.kind === "moms")
    .reduce((sum, r) => sum + r.amount, 0);
  const stillToReserve = Math.max(0, preliminary - reserved);

  return { outgoing, incoming, preliminary, reserved, stillToReserve };
}

export function calcFreeMoney(data: AppData): FreeMoneyBreakdown {
  const settings = normalizeSettings(data.settings);
  const today = todayIso();
  const invoices = activeInvoices(data);
  const suppliers = activeSupplierInvoices(data);
  const staff = calcStaffCosts(data);
  const vat = calcVatSummary(data);

  const reservedAg = data.taxReserves
    .filter((r) => r.kind === "arbetsgivaravgift" || r.kind === "personalskatt")
    .reduce((sum, r) => sum + r.amount, 0);
  const reservedVacation = data.taxReserves
    .filter((r) => r.kind === "semester")
    .reduce((sum, r) => sum + r.amount, 0);

  const wagesGross = staff.reduce((sum, s) => sum + s.gross, 0);
  const employerAndTaxGross = staff.reduce(
    (sum, s) => sum + s.employerFee + s.employeeTax,
    0,
  );
  const vacationGross = staff.reduce((sum, s) => sum + s.vacation, 0);
  // Nettolön = det som ska ut till personalen (skatt går till Skatteverket via AG/skatt-posten).
  const wagesNetToPay = staff.reduce(
    (sum, s) => sum + Math.max(0, s.gross - s.employeeTax),
    0,
  );
  // Redan lagt undan räknas bort — samma logik som momsreserv.
  const employerAndTaxToReserve = Math.max(0, employerAndTaxGross - reservedAg);
  const vacationProvision = Math.max(0, vacationGross - reservedVacation);
  /** Brutto + AG + semester minus det som redan lagts undan för AG/skatt/semester. */
  const staffPayrollToCover =
    wagesNetToPay + employerAndTaxToReserve + vacationProvision;

  const overdueSupplierDebt = suppliers
    .filter((s) => s.dueDate < today && s.remainingDebt > 0)
    .reduce((sum, s) => sum + s.remainingDebt, 0);

  const reservedDebtPayments = suppliers
    .filter((s) => s.nextPaymentDate && s.installmentAmount > 0)
    .reduce((sum, s) => sum + s.installmentAmount, 0);

  const supplierDebtTotal = suppliers.reduce(
    (sum, s) => sum + s.remainingDebt,
    0,
  );

  const vatToReserve = vat.stillToReserve;

  // Realistisk bild: leverantörsskuld + moms + hela personalkostnaden (lön+AG+semester).
  const obligations =
    vatToReserve +
    wagesNetToPay +
    employerAndTaxToReserve +
    vacationProvision +
    supplierDebtTotal;

  const used = creditUsed(settings);
  // Kvar kredit = limit − utnyttjat (utnyttjat speglar även minus på kontot).
  const creditAvail = settings.hasCreditFacility
    ? Math.max(0, settings.creditLimit - used)
    : 0;

  // Fria pengar = kontantsaldo efter skyldigheter (utan outnyttjad kredit).
  const freeMoney = settings.bankBalance - obligations;
  // Handlingsutrymme = kontanter + kvar kredit, efter samma skyldigheter.
  const roomToAct = settings.bankBalance + creditAvail - obligations;

  const openCustomerInvoices = invoices.filter(
    (i) =>
      i.remainingAmount > 0 &&
      i.status !== "utkast" &&
      i.status !== "betald" &&
      !i.archivedAt &&
      !i.voidedAt,
  );

  /** Kvarvarande kundfordran exkl. moms (andel av remainingAmount). */
  const remainingExVat = (i: (typeof openCustomerInvoices)[number]) => {
    if (i.amountIncVat <= 0) return 0;
    return (i.remainingAmount * i.amountExVat) / i.amountIncVat;
  };

  const customerReceivables = openCustomerInvoices.reduce(
    (sum, i) => sum + remainingExVat(i),
    0,
  );

  const overdueCustomerInvoices = openCustomerInvoices
    .filter((i) => i.dueDate < today)
    .reduce((sum, i) => sum + remainingExVat(i), 0);

  const customerCashOutstanding = openCustomerInvoices.reduce(
    (sum, i) => sum + i.remainingAmount,
    0,
  );
  const freeMoneyIfCustomersPay = freeMoney + customerCashOutstanding;

  const inDays = (days: number) => addDaysIso(today, days);

  const paymentsNext30Days =
    totalSupplierOutflowByLimit(suppliers, today, inDays(30)) +
    recurringOutflowByDays(data.recurringCosts ?? [], 30) +
    data.cashflowEvents
      .filter(
        (e) =>
          !e.archivedAt &&
          e.amount < 0 &&
          e.date >= today &&
          e.date <= inDays(30),
      )
      .reduce(
        (sum, e) => sum + Math.abs(e.amount) * e.scenarioWeights.forvantat,
        0,
      );

  /** Övrigt kassaflöde — kommande jobb hålls utanför huvudprognosen. */
  const expectedCashflow = (days: number) =>
    data.cashflowEvents
      .filter(
        (e) =>
          !e.archivedAt &&
          !e.description.startsWith(UPCOMING_JOB_PREFIX) &&
          e.date >= today &&
          e.date <= inDays(days),
      )
      .reduce((sum, e) => sum + e.amount * e.scenarioWeights.forvantat, 0);

  /** Kundfordringar som förfaller inom horisonten (inkl. redan förfallna). */
  const expectedReceivablesCash = (days: number) => {
    const limit = inDays(days);
    return openCustomerInvoices
      .filter((i) => i.dueDate <= limit)
      .reduce((sum, i) => sum + i.remainingAmount, 0);
  };

  /** Planerade leverantörsutbetalningar inom horisonten (förfallet = hela skulden). */
  const expectedSupplierOut = (days: number) =>
    totalSupplierOutflowByLimit(suppliers, today, inDays(days));

  const expectedRecurringOut = (days: number) =>
    recurringOutflowByDays(data.recurringCosts ?? [], days);

  const netWithoutCredit = (days: number) =>
    settings.bankBalance +
    expectedCashflow(days) +
    expectedReceivablesCash(days) -
    expectedSupplierOut(days) -
    expectedRecurringOut(days);

  const forecastAt = (days: number) => netWithoutCredit(days) + creditAvail;

  /** Hur mycket kredit som finns kvar om prognosen kräver dragning. */
  const creditLeftAt = (days: number) => {
    if (!settings.hasCreditFacility || creditAvail <= 0) return 0;
    const net = netWithoutCredit(days);
    if (net >= 0) return creditAvail;
    const drawn = Math.min(creditAvail, -net);
    return Math.max(0, creditAvail - drawn);
  };

  return {
    bankBalance: settings.bankBalance,
    hasCreditFacility: settings.hasCreditFacility,
    creditLimit: settings.creditLimit,
    creditAvailable: creditAvail,
    creditUsed: used,
    vatToReserve,
    wagesNetToPay,
    wagesGross,
    staffPayrollToCover,
    employerAndTaxToReserve,
    vacationProvision,
    overdueSupplierDebt,
    reservedDebtPayments,
    obligations,
    freeMoney,
    freeMoneyIfCustomersPay,
    roomToAct,
    customerReceivables,
    overdueCustomerInvoices,
    supplierDebtTotal,
    paymentsNext30Days,
    forecastNow: forecastAt(0),
    forecast30: forecastAt(30),
    forecast60: forecastAt(60),
    forecast90: forecastAt(90),
    forecast120: forecastAt(120),
    forecastCreditLeft30: creditLeftAt(30),
    forecastCreditLeft60: creditLeftAt(60),
    forecastCreditLeft90: creditLeftAt(90),
    forecastCreditLeft120: creditLeftAt(120),
  };
}

export function listUpcomingJobEvents(data: AppData): CashflowEvent[] {
  const today = todayIso();
  return data.cashflowEvents
    .filter(
      (e) =>
        !e.archivedAt &&
        e.type === "kundbetalning" &&
        e.amount > 0 &&
        e.description.startsWith(UPCOMING_JOB_PREFIX) &&
        e.date >= today,
    )
    .sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Hypotetiska fria pengar / handlingsutrymme om kommande jobb betalas in.
 * Räknar in förväntad inbetalning, uppskattad personal (lön → avgifter/skatt/semester)
 * och antar omvänd moms (ingen utgående moms att lägga undan).
 */
export function calcUpcomingJobsScenario(
  data: AppData,
  base: FreeMoneyBreakdown = calcFreeMoney(data),
): UpcomingJobsScenario | null {
  const jobs = listUpcomingJobEvents(data);
  if (jobs.length === 0) return null;

  const settings = normalizeSettings(data.settings);
  const {
    employerFeePercent,
    employeeTaxPercent,
    vacationProvisionPercent,
    vatRatePercent,
  } = settings;
  const vatRate = vatRatePercent > 0 ? vatRatePercent : 25;

  const paidStaff = employeesWithWage(data);
  const avgWage =
    paidStaff.length > 0
      ? paidStaff.reduce((sum, e) => sum + e.hourlyWage, 0) / paidStaff.length
      : 0;

  let jobsTotal = 0;
  let jobsExpected = 0;
  let totalHours = 0;
  let billedLabor = 0;
  let estimatedMaterialsExVat = 0;
  let estimatedTravel = 0;
  let hasStructuredCosts = false;

  for (const job of jobs) {
    jobsTotal += job.amount;
    jobsExpected += job.amount * (job.scenarioWeights.forvantat ?? 0.85);

    const d = job.upcomingJob;
    const workers = d?.workers && d.workers > 0 ? d.workers : 1;
    const hours = d?.hoursPerWorker && d.hoursPerWorker > 0 ? d.hoursPerWorker : 0;
    if (hours > 0) totalHours += hours * workers;

    if (d?.hourlyRate && hours > 0) {
      billedLabor += d.hourlyRate * workers * hours;
    } else if (d) {
      const travel = d.travel ?? 0;
      const materials = d.materials ?? 0;
      const laborGuess = Math.max(0, job.amount - travel - materials);
      billedLabor += laborGuess;
    } else {
      billedLabor += job.amount * 0.7;
    }

    if (d && ((d.travel ?? 0) > 0 || (d.materials ?? 0) > 0)) {
      hasStructuredCosts = true;
      estimatedTravel += d.travel ?? 0;
      estimatedMaterialsExVat += d.materials ?? 0;
    }
  }

  // Saknas strukturerad data: schablon för material/bil utifrån total − arbete.
  if (!hasStructuredCosts) {
    const remainder = Math.max(0, jobsTotal - billedLabor);
    // Anta merparten är material (momsbelagt), resten bil.
    estimatedMaterialsExVat = remainder * 0.8;
    estimatedTravel = remainder * 0.2;
  }

  const estimatedMaterialsVat = estimatedMaterialsExVat * (vatRate / 100);
  const estimatedJobCosts = estimatedMaterialsExVat + estimatedTravel;

  let estimatedWageGross = 0;
  if (totalHours > 0 && avgWage > 0) {
    estimatedWageGross = totalHours * avgWage;
  } else if (billedLabor > 0) {
    // Saknas lön/timmar: anta att ungefär 45 % av fakturerat arbete är lön.
    estimatedWageGross = billedLabor * 0.45;
  }

  const estimatedEmployerAndTax =
    estimatedWageGross *
    ((employerFeePercent + employeeTaxPercent) / 100);
  const estimatedVacation =
    estimatedWageGross * (vacationProvisionPercent / 100);
  // Omvänd moms (bygg B2B) — ingen utgående moms att lägga undan på jobben.
  const estimatedVatReserve = 0;

  // Material köps inkl. moms (kassa ut). Ingående moms får dras av mot moms att lägga undan.
  const materialsCashOut = estimatedMaterialsExVat + estimatedMaterialsVat;
  const inputVatRelief = Math.min(estimatedMaterialsVat, base.vatToReserve);

  // Fria pengar: + inbetalning − personal − bil − material inkl. moms + momsavdrag.
  const extraObligations =
    estimatedEmployerAndTax +
    estimatedVacation +
    estimatedVatReserve +
    estimatedTravel +
    materialsCashOut -
    inputVatRelief;

  const freeMoneyWithJobs =
    base.freeMoney + jobsExpected - extraObligations;
  const roomToActWithJobs =
    base.roomToAct + jobsExpected - extraObligations;

  const today = todayIso();
  const inDays = (days: number) => {
    const limit = new Date(`${today}T12:00:00`);
    limit.setDate(limit.getDate() + days);
    return limit.toISOString().slice(0, 10);
  };
  const jobsExpectedIn = (days: number) => {
    const limit = inDays(days);
    return jobs
      .filter((j) => j.date <= limit)
      .reduce(
        (sum, j) => sum + j.amount * (j.scenarioWeights.forvantat ?? 0.85),
        0,
      );
  };

  const lastJobDate = jobs.reduce(
    (max, j) => (j.date > max ? j.date : max),
    today,
  );
  const suppliers = activeSupplierInvoices(data);
  const supplierDebtTotal = suppliers.reduce(
    (sum, s) => sum + s.remainingDebt,
    0,
  );
  const debtsDue = suppliers.filter(
    (s) =>
      s.remainingDebt > 0 &&
      s.nextPaymentDate &&
      s.nextPaymentDate <= lastJobDate &&
      s.installmentAmount > 0,
  );
  const debtsInPeriod = debtsDue.reduce(
    (sum, s) => sum + s.installmentAmount,
    0,
  );

  return {
    jobCount: jobs.length,
    jobsTotal,
    jobsExpected,
    estimatedWageGross,
    estimatedEmployerAndTax,
    estimatedVacation,
    estimatedVatReserve,
    estimatedMaterialsExVat,
    estimatedMaterialsVat,
    estimatedTravel,
    estimatedJobCosts,
    debtsInPeriod,
    debtsInPeriodCount: debtsDue.length,
    supplierDebtTotal,
    freeMoneyWithJobs,
    roomToActWithJobs,
    freeMoneyDelta: freeMoneyWithJobs - base.freeMoney,
    roomToActDelta: roomToActWithJobs - base.roomToAct,
    forecastWithoutJobs30: base.forecast30,
    forecastWithoutJobs60: base.forecast60,
    forecastWithoutJobs90: base.forecast90,
    forecastWithoutJobs120: base.forecast120,
    forecastWithJobs30: base.forecast30 + jobsExpectedIn(30),
    forecastWithJobs60: base.forecast60 + jobsExpectedIn(60),
    forecastWithJobs90: base.forecast90 + jobsExpectedIn(90),
    forecastWithJobs120: base.forecast120 + jobsExpectedIn(120),
  };
}

export interface FullCoverageInput {
  workers: number;
  calendarDays: number;
  hourlyRate: number;
  /** Fakturerbara timmar per gubbe och arbetsdag. */
  hoursPerDay?: number;
  /** Antal bilar per arbetsdag. */
  carCount?: number;
  /** Belopp per bil och arbetsdag, exkl. moms (fakturerat). */
  ratePerCar?: number;
  /** Bensin/diesel per vecka, alla bilar. */
  fuelPerWeek?: number;
  /** Fordonsförsäkring per månad, alla bilar. */
  insurancePerMonth?: number;
  /** Fordonsskatt per år, alla bilar. */
  vehicleTaxPerYear?: number;
  /** Vikt för förväntad inbetalning (default 0.85). */
  expectedWeight?: number;
}

export interface FullCoverageScenario {
  workers: number;
  calendarDays: number;
  workDays: number;
  hoursPerDay: number;
  hourlyRate: number;
  carCount: number;
  ratePerCar: number;
  /** carCount × ratePerCar */
  bilPerDay: number;
  billableHours: number;
  laborTotal: number;
  travelTotal: number;
  revenueTotal: number;
  revenueExpected: number;
  estimatedWageGross: number;
  /** Antal anställda med timlön &gt; 0. */
  paidStaffCount: number;
  /** Namn på dem vars lön &gt; 0 räknas med. */
  paidStaffNames: string[];
  /** Namn på gubbar i kalkylen som tar ut 0 kr i lön just nu. */
  zeroWageStaffNames: string[];
  estimatedEmployerAndTax: number;
  estimatedVacation: number;
  estimatedVatReserve: number;
  fuelPerWeek: number;
  insurancePerMonth: number;
  vehicleTaxPerYear: number;
  /** Bränsle för perioden. */
  fuelTotal: number;
  /** Försäkring för perioden. */
  insuranceTotal: number;
  /** Fordonsskatt för perioden. */
  vehicleTaxTotal: number;
  /** Planerade skuldbetalningar (leverantör) inom perioden. */
  debtsInPeriod: number;
  /** Antal skuldfakturor med betalning i perioden. */
  debtsInPeriodCount: number;
  /** Total kvarvarande leverantörsskuld. */
  supplierDebtTotal: number;
  /** Förväntad inbetalning minus driftkostnader (utan skulder). */
  netOperating: number;
  /** Förväntad inbetalning minus alla kostnader inkl. skulder i listan. */
  netAfterCosts: number;
  freeMoneyWithCoverage: number;
  roomToActWithCoverage: number;
  freeMoneyDelta: number;
  roomToActDelta: number;
  /** Likviditet i vald horisont: utan täckning vs med. */
  forecastWithout: number;
  forecastWith: number;
  forecastDelta: number;
  /** Byggkredit — nu vs hypotetiskt efter perioden. */
  hasCreditFacility: boolean;
  creditLimit: number;
  creditAvailableNow: number;
  creditUsedNow: number;
  creditAvailableAfter: number;
  creditUsedAfter: number;
  /** Positivt = amorterat på krediten; negativt = mer utnyttjat. */
  creditChange: number;
  /**
   * Pengar som blir över när hela utnyttjade krediten är amorterad
   * (0 om nettot inte räcker hela vägen).
   */
  creditSurplusAfter: number;
  /** Buffert som aldrig rekommenderas att dra (kvar att utnyttja). */
  creditHeadroomFloor: number;
  /**
   * Belopp av periodens underskott som inte täcks utan att bryta
   * kreditbufferten (0 om bufferten räcker / vid plus).
   */
  creditBufferProtectedShortfall: number;
}

/** Anställda med faktisk timlön (0 kr räknas bort). */
export function employeesWithWage(data: AppData) {
  return data.employees.filter((e) => !e.archivedAt && e.hourlyWage > 0);
}

/**
 * Uppskattad bruttolön för `workers` gubbar under perioden.
 * Tar med anställda som de är: 0 kr i timlön = 0 kr kostnad (t.ex. ägare
 * som inte tar ut lön). Hittepå-snitt används bara om fler gubbar anges än
 * antal anställda i listan.
 */
export function estimateWageGrossForWorkers(
  data: AppData,
  workers: number,
  hoursPerDay: number,
  workDays: number,
  fallbackFromLabor = 0,
): {
  wageGross: number;
  paidStaffCount: number;
  paidStaffNames: string[];
  zeroWageStaffNames: string[];
} {
  const active = data.employees
    .filter((e) => !e.archivedAt)
    .sort((a, b) => b.hourlyWage - a.hourlyWage);
  const paid = active.filter((e) => e.hourlyWage > 0);
  const hoursPerPerson = hoursPerDay * workDays;

  if (active.length === 0) {
    return {
      wageGross: fallbackFromLabor > 0 ? fallbackFromLabor * 0.45 : 0,
      paidStaffCount: 0,
      paidStaffNames: [],
      zeroWageStaffNames: [],
    };
  }

  const used = active.slice(0, Math.min(workers, active.length));
  let wageGross = used.reduce(
    (sum, e) => sum + e.hourlyWage * hoursPerPerson,
    0,
  );

  // Extra gubbar utöver registrerad personal: snitt av dem som faktiskt tar lön.
  if (workers > used.length && paid.length > 0) {
    const avg = paid.reduce((sum, e) => sum + e.hourlyWage, 0) / paid.length;
    wageGross += (workers - used.length) * avg * hoursPerPerson;
  }

  return {
    wageGross,
    paidStaffCount: paid.length,
    paidStaffNames: used.filter((e) => e.hourlyWage > 0).map((e) => e.name),
    zeroWageStaffNames: used
      .filter((e) => e.hourlyWage <= 0)
      .map((e) => e.name),
  };
}

/** Antal vardagar (mån–fre) från idag under `calendarDays` kalenderdagar. */
export function countWorkDaysAhead(calendarDays: number, fromIso = todayIso()): number {
  if (calendarDays <= 0) return 0;
  const start = new Date(`${fromIso}T12:00:00`);
  let count = 0;
  for (let i = 0; i < calendarDays; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const wd = d.getDay();
    if (wd !== 0 && wd !== 6) count++;
  }
  return count;
}

/**
 * Hypotes: x gubbar har full fakturerbar täckning i N dagar
 * (8 tim/dag + bil/dag), omvänd moms på intäkten.
 */
export function calcFullCoverageScenario(
  data: AppData,
  input: FullCoverageInput,
  base: FreeMoneyBreakdown = calcFreeMoney(data),
): FullCoverageScenario | null {
  const workers = Math.max(0, Math.floor(input.workers));
  const calendarDays = Math.max(0, Math.floor(input.calendarDays));
  const hourlyRate = Math.max(0, input.hourlyRate);
  const hoursPerDay =
    input.hoursPerDay !== undefined && input.hoursPerDay > 0
      ? input.hoursPerDay
      : 8;
  const carCount =
    input.carCount !== undefined && input.carCount >= 0
      ? Math.floor(input.carCount)
      : 1;
  const ratePerCar =
    input.ratePerCar !== undefined && input.ratePerCar >= 0
      ? input.ratePerCar
      : 400;
  const bilPerDay = carCount * ratePerCar;
  const fuelPerWeek =
    input.fuelPerWeek !== undefined && input.fuelPerWeek >= 0
      ? input.fuelPerWeek
      : 0;
  const insurancePerMonth =
    input.insurancePerMonth !== undefined && input.insurancePerMonth >= 0
      ? input.insurancePerMonth
      : 0;
  const vehicleTaxPerYear =
    input.vehicleTaxPerYear !== undefined && input.vehicleTaxPerYear >= 0
      ? input.vehicleTaxPerYear
      : 0;
  const expectedWeight =
    input.expectedWeight !== undefined ? input.expectedWeight : 0.85;

  if (workers <= 0 || calendarDays <= 0 || hourlyRate <= 0) return null;

  const settings = normalizeSettings(data.settings);
  const {
    employerFeePercent,
    employeeTaxPercent,
    vacationProvisionPercent,
  } = settings;

  const workDays = countWorkDaysAhead(calendarDays);
  if (workDays <= 0) return null;

  const billableHours = workers * hoursPerDay * workDays;
  const laborTotal = billableHours * hourlyRate;
  const travelTotal = bilPerDay * workDays;
  const revenueTotal = laborTotal + travelTotal;
  const revenueExpected = revenueTotal * expectedWeight;

  const fuelTotal = fuelPerWeek * (calendarDays / 7);
  const insuranceTotal = insurancePerMonth * (calendarDays / 30);
  const vehicleTaxTotal = vehicleTaxPerYear * (calendarDays / 365);

  const wageEstimate = estimateWageGrossForWorkers(
    data,
    workers,
    hoursPerDay,
    workDays,
    laborTotal,
  );
  const estimatedWageGross = wageEstimate.wageGross;

  const estimatedEmployerAndTax =
    estimatedWageGross *
    ((employerFeePercent + employeeTaxPercent) / 100);
  const estimatedVacation =
    estimatedWageGross * (vacationProvisionPercent / 100);
  const estimatedVatReserve = 0;

  const today = todayIso();
  const horizonLimit = addDaysIso(today, calendarDays);
  const suppliers = activeSupplierInvoices(data);
  const supplierDebtTotal = suppliers.reduce(
    (sum, s) => sum + s.remainingDebt,
    0,
  );
  const debtsInPeriod = totalSupplierOutflowByLimit(
    suppliers,
    today,
    horizonLimit,
  );
  const debtsInPeriodCount = suppliers.filter(
    (s) =>
      !s.archivedAt &&
      !s.voidedAt &&
      s.remainingDebt > 0 &&
      supplierOutflowByLimit(s, today, horizonLimit) > 0,
  ).length;

  // Driftkostnader: bil/dag (travelTotal) är intäkt, inte kostnad — räknas bara i revenue.
  // Faktiska fordonskostnader = bränsle/försäkring/skatt.
  const operatingCosts =
    estimatedEmployerAndTax +
    estimatedVacation +
    estimatedVatReserve +
    estimatedWageGross +
    fuelTotal +
    insuranceTotal +
    vehicleTaxTotal;

  const netOperating = revenueExpected - operatingCosts;
  const netAfterCosts = netOperating - debtsInPeriod;

  // Fria pengar/prognos: lägg bara på driftnettot — skulder finns redan i basen.
  const freeMoneyWithCoverage = base.freeMoney + netOperating;
  const roomToActWithCoverage = base.roomToAct + netOperating;

  const forecastWithout =
    calendarDays <= 30
      ? base.forecast30
      : calendarDays <= 60
        ? base.forecast60
        : calendarDays <= 90
          ? base.forecast90
          : base.forecast120;
  const forecastWith = forecastWithout + netOperating;

  // Hypotetisk byggkredit: periodens netto amorterar/drar — men aldrig ner till 0 kr kvar.
  const creditLimit = base.creditLimit;
  const creditAvailableNow = base.creditAvailable;
  const creditUsedNow = base.creditUsed;
  const headroomFloor = base.hasCreditFacility
    ? creditHeadroomFloor(creditLimit)
    : 0;
  let creditAvailableAfter = creditAvailableNow;
  let creditUsedAfter = creditUsedNow;
  let creditBufferProtectedShortfall = 0;
  if (base.hasCreditFacility && creditLimit > 0) {
    if (netAfterCosts >= 0) {
      const repay = Math.min(creditUsedNow, netAfterCosts);
      creditUsedAfter = creditUsedNow - repay;
      creditAvailableAfter = Math.min(
        creditLimit,
        creditAvailableNow + repay,
      );
    } else {
      const need = -netAfterCosts;
      const draw = Math.min(
        maxRecommendedCreditDraw(creditAvailableNow, creditLimit),
        need,
      );
      creditAvailableAfter = creditAvailableNow - draw;
      creditUsedAfter = Math.min(creditLimit, creditUsedNow + draw);
      creditBufferProtectedShortfall = Math.max(0, need - draw);
    }
  }
  const creditChange = creditAvailableAfter - creditAvailableNow;
  const creditSurplusAfter =
    base.hasCreditFacility &&
    netAfterCosts > 0 &&
    creditUsedAfter <= 0 &&
    netAfterCosts > creditUsedNow
      ? netAfterCosts - creditUsedNow
      : 0;

  return {
    workers,
    calendarDays,
    workDays,
    hoursPerDay,
    hourlyRate,
    carCount,
    ratePerCar,
    bilPerDay,
    billableHours,
    laborTotal,
    travelTotal,
    revenueTotal,
    revenueExpected,
    estimatedWageGross,
    paidStaffCount: wageEstimate.paidStaffCount,
    paidStaffNames: wageEstimate.paidStaffNames,
    zeroWageStaffNames: wageEstimate.zeroWageStaffNames,
    estimatedEmployerAndTax,
    estimatedVacation,
    estimatedVatReserve,
    fuelPerWeek,
    insurancePerMonth,
    vehicleTaxPerYear,
    fuelTotal,
    insuranceTotal,
    vehicleTaxTotal,
    debtsInPeriod,
    debtsInPeriodCount,
    supplierDebtTotal,
    netOperating,
    netAfterCosts,
    freeMoneyWithCoverage,
    roomToActWithCoverage,
    freeMoneyDelta: freeMoneyWithCoverage - base.freeMoney,
    roomToActDelta: roomToActWithCoverage - base.roomToAct,
    forecastWithout,
    forecastWith,
    forecastDelta: netOperating,
    hasCreditFacility: base.hasCreditFacility,
    creditLimit,
    creditAvailableNow,
    creditUsedNow,
    creditAvailableAfter,
    creditUsedAfter,
    creditChange,
    creditSurplusAfter,
    creditHeadroomFloor: headroomFloor,
    creditBufferProtectedShortfall,
  };
}
