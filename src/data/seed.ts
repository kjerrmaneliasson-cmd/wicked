import type { AppData } from "@/types";
import { createId, todayIso } from "@/lib/format";

/** Tom start — inga fejkade kunder, fakturor eller företagsnamn. */
export function createEmptyData(): AppData {
  const orgId = createId("org");

  return {
    organization: {
      id: orgId,
      name: "",
      createdAt: todayIso(),
      organizationNumber: "",
      industry: "bygg",
      hasOffice: true,
      hasWorkshop: false,
      hasWarehouse: false,
      brandColor: "#2f6b4f",
      hdhEnabled: false,
      hdhSyncCustomers: false,
      hdhSyncProjects: false,
      hdhSyncQuotes: false,
      hdhSyncDocuments: false,
    },
    settings: {
      organizationId: orgId,
      bankBalance: 0,
      hasCreditFacility: false,
      creditLimit: 0,
      creditAvailable: 0,
      vatRatePercent: 0,
      employerFeePercent: 0,
      vacationProvisionPercent: 0,
      employeeTaxPercent: 0,
      mileageRateSek: 0,
      vatPeriod: "kvartal",
      taxAccountBalance: 0,
      onboardingCompleted: false,
    },
    profile: {
      id: createId("user"),
      email: "",
      fullName: "",
      role: "owner",
    },
    customers: [],
    suppliers: [],
    projects: [],
    quotes: [],
    vehicles: [],
    vehicleCosts: [],
    inventoryItems: [],
    documents: [],
    customerInvoices: [],
    customerInvoicePayments: [],
    supplierInvoices: [],
    supplierInvoicePayments: [],
    employees: [],
    workLogs: [],
    recurringCosts: [],
    cashflowEvents: [],
    taxReserves: [],
    taxAccountEntries: [],
    vatEntries: [],
    auditLogs: [],
    bankTransactions: [],
  };
}

/** @deprecated Använd createEmptyData */
export const createSeedData = createEmptyData;
