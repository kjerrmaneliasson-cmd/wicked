import type { AppData } from "@/types";
import { todayIso } from "@/lib/format";

export interface FreeMoneyBreakdown {
  bankBalance: number;
  vatToReserve: number;
  employerAndTaxToReserve: number;
  vacationProvision: number;
  overdueSupplierDebt: number;
  reservedDebtPayments: number;
  freeMoney: number;
  customerReceivables: number;
  overdueCustomerInvoices: number;
  supplierDebtTotal: number;
  paymentsNext30Days: number;
  forecast30: number;
  forecast60: number;
  forecast90: number;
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
  const today = todayIso();
  const invoices = activeInvoices(data);
  const suppliers = activeSupplierInvoices(data);
  const staff = calcStaffCosts(data);
  const vat = calcVatSummary(data);

  const employerAndTaxToReserve = staff.reduce(
    (sum, s) => sum + s.employerFee + s.employeeTax,
    0,
  );
  const vacationProvision = staff.reduce((sum, s) => sum + s.vacation, 0);

  const overdueSupplierDebt = suppliers
    .filter((s) => s.dueDate < today && s.remainingDebt > 0)
    .reduce((sum, s) => sum + s.remainingDebt, 0);

  const reservedDebtPayments = suppliers
    .filter((s) => s.nextPaymentDate && s.installmentAmount > 0)
    .reduce((sum, s) => sum + s.installmentAmount, 0);

  const vatToReserve = vat.stillToReserve;

  const freeMoney =
    data.settings.bankBalance -
    vatToReserve -
    employerAndTaxToReserve -
    vacationProvision -
    overdueSupplierDebt -
    reservedDebtPayments;

  const customerReceivables = invoices
    .filter((i) => i.remainingAmount > 0 && i.status !== "utkast")
    .reduce((sum, i) => sum + i.remainingAmount, 0);

  const overdueCustomerInvoices = invoices
    .filter((i) => i.dueDate < today && i.remainingAmount > 0)
    .reduce((sum, i) => sum + i.remainingAmount, 0);

  const supplierDebtTotal = suppliers.reduce(
    (sum, s) => sum + s.remainingDebt,
    0,
  );

  const inDays = (days: number) => {
    const limit = new Date(`${today}T12:00:00`);
    limit.setDate(limit.getDate() + days);
    return limit.toISOString().slice(0, 10);
  };

  const paymentsNext30Days = [
    ...suppliers
      .filter(
        (s) =>
          s.nextPaymentDate &&
          s.nextPaymentDate <= inDays(30) &&
          s.installmentAmount > 0,
      )
      .map((s) => s.installmentAmount),
    ...data.recurringCosts
      .filter((c) => c.active)
      .map((c) => c.amount),
    ...data.cashflowEvents
      .filter(
        (e) =>
          !e.archivedAt &&
          e.amount < 0 &&
          e.date >= today &&
          e.date <= inDays(30),
      )
      .map((e) => Math.abs(e.amount) * e.scenarioWeights.forvantat),
  ].reduce((sum, n) => sum + n, 0);

  const expectedIn = (days: number) =>
    data.cashflowEvents
      .filter(
        (e) =>
          !e.archivedAt &&
          e.date >= today &&
          e.date <= inDays(days),
      )
      .reduce(
        (sum, e) => sum + e.amount * e.scenarioWeights.forvantat,
        0,
      );

  return {
    bankBalance: data.settings.bankBalance,
    vatToReserve,
    employerAndTaxToReserve,
    vacationProvision,
    overdueSupplierDebt,
    reservedDebtPayments,
    freeMoney,
    customerReceivables,
    overdueCustomerInvoices,
    supplierDebtTotal,
    paymentsNext30Days,
    forecast30: data.settings.bankBalance + expectedIn(30),
    forecast60: data.settings.bankBalance + expectedIn(60),
    forecast90: data.settings.bankBalance + expectedIn(90),
  };
}
