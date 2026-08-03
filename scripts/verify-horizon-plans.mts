/**
 * Verifierar att 30/60/90/120 hänger ihop när man följer rekommenderad plan.
 * Kör: npx --yes tsx scripts/verify-horizon-plans.mts
 */
import { createEmptyData } from "../src/data/seed";
import { assertHorizonDebtMonotonic } from "../src/lib/full-coverage-follow-plan";
import { calcFullCoverageFollowPlan } from "../src/lib/full-coverage-follow-plan";
import { recurringMonthsInHorizon } from "../src/lib/supplier-outflow";
import { addDaysIso, todayIso } from "../src/lib/format";
import type { AppData, SupplierInvoice } from "../src/types";

function inv(
  partial: Partial<SupplierInvoice> &
    Pick<
      SupplierInvoice,
      | "id"
      | "invoiceNumber"
      | "remainingDebt"
      | "dueDate"
      | "installmentAmount"
      | "nextPaymentDate"
      | "priority"
    >,
): SupplierInvoice {
  return {
    organizationId: "org",
    supplierId: "sup",
    originalAmount: partial.remainingDebt,
    interest: 0,
    status: "obetald",
    installmentPlanCount: null,
    installmentsPaid: 0,
    notes: "",
    archivedAt: null,
    voidedAt: null,
    createdAt: todayIso(),
    ...partial,
  } as SupplierInvoice;
}

const today = todayIso();
const data: AppData = createEmptyData();
data.settings = {
  ...data.settings,
  bankBalance: -50000,
  hasCreditFacility: true,
  creditLimit: 200000,
  creditAvailable: 40000,
  employerFeePercent: 31.42,
  employeeTaxPercent: 30,
  vacationProvisionPercent: 12,
};
data.suppliers = [
  {
    id: "sup-a",
    organizationId: data.organization.id,
    name: "Assemblin",
    archivedAt: null,
  },
  {
    id: "sup-h",
    organizationId: data.organization.id,
    name: "Hjortens",
    archivedAt: null,
  },
  {
    id: "sup-v",
    organizationId: data.organization.id,
    name: "Visma",
    archivedAt: null,
  },
];
data.supplierInvoices = [
  inv({
    id: "i1",
    supplierId: "sup-a",
    invoiceNumber: "01",
    remainingDebt: 39192,
    dueDate: addDaysIso(today, -30),
    installmentAmount: 2000,
    nextPaymentDate: today,
    priority: "normal",
    status: "forfallen",
    installmentPlanCount: 20,
    installmentsPaid: 0,
  }),
  inv({
    id: "i2",
    supplierId: "sup-h",
    invoiceNumber: "23426",
    remainingDebt: 42000,
    dueDate: addDaysIso(today, -10),
    installmentAmount: 0,
    nextPaymentDate: null,
    priority: "kritisk",
    status: "forfallen",
  }),
  inv({
    id: "i3",
    supplierId: "sup-v",
    invoiceNumber: "02",
    remainingDebt: 37500,
    dueDate: addDaysIso(today, 200),
    installmentAmount: 12500,
    nextPaymentDate: addDaysIso(today, 40),
    priority: "normal",
    installmentPlanCount: 3,
    installmentsPaid: 0,
  }),
];
data.employees = [
  {
    id: "e1",
    organizationId: data.organization.id,
    name: "Filip",
    hourlyWage: 200,
    billableRateExVat: 560,
    hoursWorked: 0,
    archivedAt: null,
  },
  {
    id: "e2",
    organizationId: data.organization.id,
    name: "Anders",
    hourlyWage: 200,
    billableRateExVat: 560,
    hoursWorked: 0,
    archivedAt: null,
  },
];

const months = [30, 60, 90, 120].map((d) => [d, recurringMonthsInHorizon(d)]);
console.log("Recurring months:", months);
if (recurringMonthsInHorizon(120) !== 4) {
  throw new Error("120d måste ge 4 månader återkommande");
}

const baseInput = {
  workers: 2,
  hourlyRate: 585,
  hoursPerDay: 8,
  carCount: 1,
  ratePerCar: 400,
  fuelPerWeek: 1400,
  insurancePerMonth: 980,
  vehicleTaxPerYear: 4500,
};

const mono = assertHorizonDebtMonotonic(data, baseInput);
console.log("Debts by horizon:", mono.debts);
if (!mono.ok) {
  console.error("Issues:", mono.issues);
  process.exit(1);
}

for (const days of [30, 60, 90, 120]) {
  const follow = calcFullCoverageFollowPlan(data, {
    ...baseInput,
    calendarDays: days,
  });
  if (!follow) throw new Error(`Ingen follow-plan för ${days}d`);
  const { coverage: c, plan, supplierPaid, creditPaid } = follow;
  console.log(
    `${days}d | drift ${Math.round(c.netOperating)} | skulder ${Math.round(c.debtsInPeriod)} | planLev ${supplierPaid} | planKred ${creditPaid} | kvar ${plan.leftover} | kredKvar ${Math.round(c.creditAvailableAfter)}`,
  );
  if (!follow.debtsAligned || !follow.creditAligned) {
    console.error("Misaligned", follow);
    process.exit(1);
  }
  // Längre horisont: fler/lika delar i Assemblin-steget
  const assemblin = plan.steps.find((s) => s.id === "i1");
  if (!assemblin) throw new Error("Assemblin saknas i plan");
}

// Monotont Assemblin-betalning
let prevA = 0;
for (const days of [30, 60, 90, 120]) {
  const follow = calcFullCoverageFollowPlan(data, {
    ...baseInput,
    calendarDays: days,
  })!;
  const a = follow.plan.steps.find((s) => s.id === "i1")!.payAmount;
  if (a + 0.01 < prevA) {
    throw new Error(`Assemblin minskar: ${prevA} → ${a} vid ${days}d`);
  }
  prevA = a;
  console.log(`  Assemblin @ ${days}d: ${a} kr`);
}

console.log("OK — 30/60/90/120 hänger ihop med rekommenderad plan.");
