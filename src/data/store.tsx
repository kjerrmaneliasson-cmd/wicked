"use client";

import {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { createEmptyData } from "@/data/seed";
import {
  applyReverseChargeToCustomerInvoices,
  migrateAllInvoicesToReverseCharge,
  vatEntryMatchesInvoice,
} from "@/lib/customer-invoice-vat";
import {
  applyCustomerInvoiceRotLabor,
  applyCustomerInvoiceTaxMode,
  isPrivateDeductionMode,
  normalizeInvoiceTaxFields,
  resolveTaxMode,
} from "@/lib/customer-invoice-tax";
import { parseRole } from "@/modules/auth";
import { createId, todayIso } from "@/lib/format";
import {
  creditAvailableFromBalance,
  normalizeSettings,
} from "@/lib/settings";
import { applyBankAutomations } from "@/lib/bank/automate";
import {
  bankTransactionFingerprint,
  dedupeBankTransactions,
} from "@/lib/bank/categorize";
import type { ParsedBankRow } from "@/lib/bank/parse-swedbank";
import type {
  AppData,
  AuditLog,
  BankTransaction,
  Customer,
  CustomerInvoice,
  CustomerInvoiceTaxMode,
  DocumentMeta,
  RotApplicationStatus,
  Employee,
  InventoryItem,
  Organization,
  Project,
  Quote,
  RecurringCost,
  Supplier,
  SupplierInvoice,
  UserRole,
  VatEntry,
  Vehicle,
  VehicleCost,
  WorkLog,
  CashflowEvent,
  OrganizationSettings,
  TaxAccountEntry,
} from "@/types";

function migrateVehicle(v: Vehicle): Vehicle {
  return {
    ...v,
    year: v.year ?? null,
    mileage: v.mileage ?? null,
    vin: v.vin ?? null,
    serviceDue: v.serviceDue ?? null,
    inspectionDue: v.inspectionDue ?? null,
    insuranceDue: v.insuranceDue ?? null,
    color: v.color ?? null,
    notes: v.notes ?? "",
    insuranceCompany: v.insuranceCompany ?? null,
    insurancePolicyNumber: v.insurancePolicyNumber ?? null,
    insuranceAnnualCost: v.insuranceAnnualCost ?? null,
    insuranceType: v.insuranceType ?? null,
    financeLender: v.financeLender ?? null,
    financeRemaining: v.financeRemaining ?? null,
    financeMonthly: v.financeMonthly ?? null,
    financeInterest: v.financeInterest ?? null,
    financeDueDate: v.financeDueDate ?? null,
    financeNotes: v.financeNotes ?? null,
    monthlyFixedCost: v.monthlyFixedCost ?? null,
  };
}

const STORAGE_KEY = "elja-ekonomipilot-data-v2";
const SESSION_KEY = "elja-ekonomipilot-session-v2";
const REVERSE_CHARGE_MIGRATE_KEY = "elja-migrate-invoice-reverse-charge-v1";
const LEGACY_KEYS = [
  "elja-ekonomipilot-data-v1",
  "elja-ekonomipilot-session",
];

interface Session {
  email: string;
  fullName: string;
}

interface AppStoreValue {
  ready: boolean;
  session: Session | null;
  data: AppData;
  login: (email: string, password: string) => { ok: true } | { ok: false; error: string };
  logout: () => void;
  completeOnboarding: (input: {
    companyName: string;
    fullName: string;
    bankBalance: number;
    hasCreditFacility: boolean;
    creditLimit: number;
    creditAvailable: number;
    vatRatePercent: number;
    employerFeePercent: number;
    vacationProvisionPercent: number;
  }) => void;
  updateSettings: (patch: Partial<OrganizationSettings>) => void;
  addCustomerInvoice: (
    input: Omit<
      CustomerInvoice,
      | "id"
      | "organizationId"
      | "vatAmount"
      | "amountIncVat"
      | "paidAmount"
      | "remainingAmount"
      | "archivedAt"
      | "voidedAt"
    >,
    options?: { workLogIds?: string[] },
  ) => void;
  archiveCustomerInvoice: (id: string) => void;
  restoreCustomerInvoice: (id: string) => void;
  updateCustomerInvoice: (
    id: string,
    patch: Partial<Pick<CustomerInvoice, "invoiceDate" | "dueDate" | "notes">>,
  ) => void;
  /** Sätt omvänd moms på en eller flera kundfakturor och rensa momsunderlag. */
  applyCustomerInvoiceReverseCharge: (invoiceIds?: string[]) => void;
  setCustomerInvoiceTaxMode: (
    invoiceId: string,
    mode: CustomerInvoiceTaxMode,
    rotStatus?: RotApplicationStatus | null,
    rotLaborExVat?: number | null,
  ) => void;
  setCustomerInvoiceRotLabor: (
    invoiceId: string,
    rotLaborExVat: number | null,
  ) => void;
  addSupplierInvoice: (
    input: Omit<
      SupplierInvoice,
      "id" | "organizationId" | "archivedAt" | "voidedAt"
    >,
  ) => void;
  archiveSupplierInvoice: (id: string) => void;
  updateSupplierInvoice: (
    id: string,
    patch: Partial<
      Omit<SupplierInvoice, "id" | "organizationId" | "archivedAt" | "voidedAt">
    >,
  ) => void;
  updateEmployee: (id: string, patch: Partial<Employee>) => void;
  addEmployee: (input: Omit<Employee, "id" | "organizationId" | "archivedAt">) => void;
  addVatEntry: (input: Omit<VatEntry, "id" | "organizationId" | "archivedAt">) => void;
  addTaxReserve: (kind: "moms" | "arbetsgivaravgift" | "personalskatt" | "semester", amount: number, label: string) => void;
  addTaxAccountEntry: (
    input: Omit<
      TaxAccountEntry,
      | "id"
      | "organizationId"
      | "archivedAt"
      | "linkedCashflowEventId"
      | "linkedRecurringCostId"
    >,
  ) => string;
  archiveTaxAccountEntry: (id: string) => void;
  addCashflowEvent: (
    input: Omit<CashflowEvent, "id" | "organizationId" | "archivedAt" | "scenarioWeights"> & {
      scenarioWeights?: CashflowEvent["scenarioWeights"];
    },
  ) => void;
  removeCashflowEvent: (id: string) => void;
  updateCashflowEvent: (
    id: string,
    patch: Partial<
      Pick<
        CashflowEvent,
        "date" | "type" | "description" | "amount" | "scenarioWeights" | "upcomingJob"
      >
    >,
  ) => void;
  addWorkLog: (input: Omit<WorkLog, "id" | "organizationId" | "archivedAt">) => void;
  updateWorkLog: (
    id: string,
    patch: Partial<Omit<WorkLog, "id" | "organizationId">>,
  ) => void;
  addCustomer: (name: string) => string;
  addSupplier: (name: string) => string;
  addProject: (
    name: string,
    customerId?: string | null,
    extras?: Partial<
      Pick<Project, "address" | "status" | "startDate" | "endDate" | "budget" | "origin">
    >,
  ) => string;
  updateProject: (
    id: string,
    patch: Partial<
      Pick<
        Project,
        | "name"
        | "customerId"
        | "address"
        | "status"
        | "startDate"
        | "endDate"
        | "budget"
        | "archivedAt"
      >
    >,
  ) => void;
  updateOrganization: (patch: Partial<Organization>) => void;
  updateProfileRole: (role: UserRole) => void;
  addQuote: (
    input: Omit<Quote, "id" | "organizationId" | "createdAt" | "archivedAt">,
  ) => string;
  updateQuote: (id: string, patch: Partial<Quote>) => void;
  addVehicle: (
    input: Omit<Vehicle, "id" | "organizationId" | "archivedAt">,
  ) => string;
  updateVehicle: (id: string, patch: Partial<Vehicle>) => void;
  addVehicleCost: (
    input: Omit<VehicleCost, "id" | "organizationId" | "archivedAt">,
  ) => string;
  archiveVehicleCost: (id: string) => void;
  addInventoryItem: (
    input: Omit<InventoryItem, "id" | "organizationId" | "archivedAt">,
  ) => string;
  addDocument: (
    input: Omit<DocumentMeta, "id" | "organizationId" | "createdAt" | "archivedAt">,
  ) => string;
  importCsvPreviewApply: (rows: Record<string, string>[], kind: "customers") => number;
  importBankTransactions: (input: {
    rows: ParsedBankRow[];
    updateBalance: boolean;
    latestBalance: number | null;
  }) => {
    added: number;
    skipped: number;
    recurringAdded: number;
    paymentsApplied: number;
  };
  /** Kör bank-automation på befintlig data (återkommande + säkra matchningar). */
  syncBankAutomations: () => {
    recurringAdded: number;
    paymentsApplied: number;
  };
  clearBankTransactions: () => void;
  addRecurringCost: (
    input: Omit<RecurringCost, "id" | "organizationId">,
  ) => string;
  removeRecurringCost: (id: string) => void;
  recordCustomerInvoicePayment: (input: {
    invoiceId: string;
    amount: number;
    paidAt: string;
    notes?: string;
    bankTransactionId?: string;
  }) => void;
  recordSupplierInvoicePayment: (input: {
    invoiceId: string;
    amount: number;
    paidAt: string;
    notes?: string;
    bankTransactionId?: string;
  }) => void;
  ignoreBankMatch: (bankTransactionId: string) => void;
  resetAllData: () => void;
}

const AppStoreContext = createContext<AppStoreValue | null>(null);

function persist(data: AppData) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function pushAudit(
  data: AppData,
  entry: Omit<AuditLog, "id" | "organizationId" | "userName" | "createdAt">,
): AppData {
  const log: AuditLog = {
    id: createId("aud"),
    organizationId: data.organization.id,
    userName: data.profile.fullName,
    createdAt: new Date().toISOString(),
    ...entry,
  };
  return { ...data, auditLogs: [log, ...data.auditLogs].slice(0, 200) };
}

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [data, setData] = useState<AppData>(() => createEmptyData());

  useEffect(() => {
    startTransition(() => {
      try {
        for (const key of LEGACY_KEYS) {
          localStorage.removeItem(key);
        }
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as AppData;
          let next: AppData = {
            ...parsed,
            organization: {
              ...parsed.organization,
              organizationNumber: parsed.organization.organizationNumber ?? "",
              industry: parsed.organization.industry ?? "bygg",
              hasOffice: parsed.organization.hasOffice ?? true,
              hasWorkshop: Boolean(parsed.organization.hasWorkshop),
              hasWarehouse: Boolean(parsed.organization.hasWarehouse),
              hdhEnabled: Boolean(parsed.organization.hdhEnabled),
              hdhSyncCustomers: Boolean(parsed.organization.hdhSyncCustomers),
              hdhSyncProjects: Boolean(parsed.organization.hdhSyncProjects),
              hdhSyncQuotes: Boolean(parsed.organization.hdhSyncQuotes),
              hdhSyncDocuments: Boolean(parsed.organization.hdhSyncDocuments),
            },
            profile: {
              ...parsed.profile,
              role: parseRole(parsed.profile?.role),
            },
            settings: normalizeSettings(parsed.settings),
            quotes: parsed.quotes ?? [],
            vehicles: (parsed.vehicles ?? []).map(migrateVehicle),
            vehicleCosts: parsed.vehicleCosts ?? [],
            inventoryItems: parsed.inventoryItems ?? [],
            documents: parsed.documents ?? [],
            taxAccountEntries: parsed.taxAccountEntries ?? [],
            customers: (parsed.customers ?? []).map((c) => ({
              ...c,
              origin: c.origin ?? "manual",
            })),
            projects: (parsed.projects ?? []).map((p) => ({
              ...p,
              status: p.status ?? "planerad",
              origin: p.origin ?? "manual",
            })),
            employees: (parsed.employees ?? []).map((e) => ({
              ...e,
              billableRateExVat: e.billableRateExVat ?? 0,
            })),
            workLogs: (parsed.workLogs ?? []).map((l) => ({
              ...l,
              employeeId: l.employeeId ?? null,
              hourlyRateExVat: l.hourlyRateExVat ?? 0,
              materialsCostExVat: l.materialsCostExVat ?? 0,
              customerInvoiceId: l.customerInvoiceId ?? null,
            })),
            customerInvoices: (parsed.customerInvoices ?? []).map((i) =>
              normalizeInvoiceTaxFields({
                ...i,
                // Äldre poster saknade fältet — bygg B2B defaultar till omvänd moms.
                reverseCharge:
                  i.reverseCharge === undefined || i.reverseCharge === null
                    ? true
                    : Boolean(i.reverseCharge),
              }),
            ),
            supplierInvoices: (parsed.supplierInvoices ?? []).map((i) => ({
              ...i,
              installmentPlanCount: i.installmentPlanCount ?? null,
              installmentsPaid: i.installmentsPaid ?? null,
            })),
            bankTransactions: parsed.bankTransactions ?? [],
          };
          const bankDeduped = dedupeBankTransactions(
            (next.bankTransactions ?? []).map((t) => ({
              ...t,
              linkedEntityType: t.linkedEntityType ?? null,
              linkedEntityId: t.linkedEntityId ?? null,
              matchIgnored: Boolean(t.matchIgnored),
            })),
          );
          next = { ...next, bankTransactions: bankDeduped.items };
          if (bankDeduped.removed > 0) {
            persist(next);
          }
          // Rätta fakturor som sparats utan omvänd moms men har utgående momsunderlag.
          const hasMisclassifiedVat = next.customerInvoices.some(
            (invoice) =>
              (!invoice.reverseCharge || invoice.vatAmount > 0.009) &&
              next.vatEntries.some(
                (entry) =>
                  !entry.archivedAt &&
                  entry.kind === "utgaende" &&
                  vatEntryMatchesInvoice(entry, invoice.invoiceNumber),
              ),
          );
          if (
            !localStorage.getItem(REVERSE_CHARGE_MIGRATE_KEY) ||
            hasMisclassifiedVat
          ) {
            next = migrateAllInvoicesToReverseCharge(next);
            localStorage.setItem(REVERSE_CHARGE_MIGRATE_KEY, "1");
            persist(next);
          } else {
            const reverseIds = next.customerInvoices
              .filter((i) => resolveTaxMode(i) === "reverse_charge")
              .map((i) => i.id);
            if (reverseIds.length > 0) {
              const reconciled = applyReverseChargeToCustomerInvoices(
                next,
                reverseIds,
              );
              if (
                reconciled.vatEntries.length !== next.vatEntries.length ||
                reconciled.customerInvoices.some(
                  (inv, idx) =>
                    inv.vatAmount !== next.customerInvoices[idx]?.vatAmount ||
                    inv.amountIncVat !==
                      next.customerInvoices[idx]?.amountIncVat,
                )
              ) {
                next = reconciled;
                persist(next);
              }
            }
          }
          setData(next);
        } else {
          setData(createEmptyData());
        }
        const sessionRaw = localStorage.getItem(SESSION_KEY);
        if (sessionRaw) setSession(JSON.parse(sessionRaw) as Session);
      } catch {
        setData(createEmptyData());
      } finally {
        setReady(true);
      }
    });
  }, []);

  const commit = useCallback((next: AppData) => {
    setData(next);
    persist(next);
  }, []);

  const login = useCallback((email: string, password: string) => {
    const normalized = email.trim().toLowerCase();
    if (!normalized || !password) {
      return { ok: false as const, error: "Fyll i e-post och lösenord." };
    }
    if (password.length < 6) {
      return { ok: false as const, error: "Lösenordet behöver minst 6 tecken." };
    }

    const guessedName = normalized
      .split("@")[0]
      ?.replace(/[._-]/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase()) || "";

    const nextSession = {
      email: normalized,
      fullName: guessedName,
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
    setSession(nextSession);

    setData((current) => {
      const updated = {
        ...current,
        profile: {
          ...current.profile,
          email: normalized,
          fullName: current.profile.fullName || guessedName,
          role: current.profile.role ?? "owner",
        },
      };
      persist(updated);
      return updated;
    });

    return { ok: true as const };
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(SESSION_KEY);
    setSession(null);
  }, []);

  const completeOnboarding = useCallback(
    (input: {
      companyName: string;
      fullName: string;
      bankBalance: number;
      hasCreditFacility: boolean;
      creditLimit: number;
      creditAvailable: number;
      vatRatePercent: number;
      employerFeePercent: number;
      vacationProvisionPercent: number;
    }) => {
      setData((current) => {
        let next: AppData = {
          ...current,
          organization: { ...current.organization, name: input.companyName },
          profile: { ...current.profile, fullName: input.fullName },
          settings: normalizeSettings({
            ...current.settings,
            bankBalance: input.bankBalance,
            hasCreditFacility: input.hasCreditFacility,
            creditLimit: input.hasCreditFacility ? input.creditLimit : 0,
            creditAvailable: input.hasCreditFacility
              ? input.creditAvailable
              : 0,
            vatRatePercent: input.vatRatePercent,
            employerFeePercent: input.employerFeePercent,
            vacationProvisionPercent: input.vacationProvisionPercent,
            onboardingCompleted: true,
          }),
        };
        next = pushAudit(next, {
          changeType: "slutförde onboarding",
          entityType: "organization",
          entityId: next.organization.id,
          valueBefore: "ej klar",
          valueAfter: input.companyName,
        });
        persist(next);
        if (session) {
          const s = { ...session, fullName: input.fullName };
          localStorage.setItem(SESSION_KEY, JSON.stringify(s));
          setSession(s);
        }
        return next;
      });
    },
    [session],
  );

  const updateSettings = useCallback(
    (patch: Partial<OrganizationSettings>) => {
      setData((current) => {
        let next: AppData = {
          ...current,
          settings: normalizeSettings({ ...current.settings, ...patch }),
        };
        next = pushAudit(next, {
          changeType: "uppdaterade inställningar",
          entityType: "settings",
          entityId: current.organization.id,
          valueBefore: JSON.stringify(current.settings),
          valueAfter: JSON.stringify(next.settings),
        });
        persist(next);
        return next;
      });
    },
    [],
  );

  const addCustomerInvoice = useCallback(
    (
      input: Omit<
        CustomerInvoice,
        | "id"
        | "organizationId"
        | "vatAmount"
        | "amountIncVat"
        | "paidAmount"
        | "remainingAmount"
        | "archivedAt"
        | "voidedAt"
      >,
      options?: { workLogIds?: string[] },
    ) => {
      setData((current) => {
        const taxMode: CustomerInvoiceTaxMode =
          input.taxMode ??
          (input.reverseCharge ? "reverse_charge" : "standard");
        const reverseCharge = taxMode === "reverse_charge";
        const vatAmount = reverseCharge
          ? 0
          : input.amountExVat * (current.settings.vatRatePercent / 100);
        const amountIncVat = input.amountExVat + vatAmount;
        const isPaid = input.status === "betald";
        const invoice: CustomerInvoice = {
          ...input,
          taxMode,
          reverseCharge,
          rotApplicationStatus: isPrivateDeductionMode(taxMode)
            ? (input.rotApplicationStatus ?? "skickad")
            : null,
          rotLaborExVat: isPrivateDeductionMode(taxMode)
            ? (input.rotLaborExVat ?? input.amountExVat)
            : null,
          id: createId("inv"),
          organizationId: current.organization.id,
          vatAmount,
          amountIncVat,
          paidAmount: isPaid ? amountIncVat : 0,
          remainingAmount: isPaid ? 0 : amountIncVat,
        };
        const workLogIds = new Set(options?.workLogIds ?? []);
        let next: AppData = {
          ...current,
          customerInvoices: [invoice, ...current.customerInvoices],
          workLogs:
            workLogIds.size > 0
              ? current.workLogs.map((log) =>
                  workLogIds.has(log.id)
                    ? { ...log, customerInvoiceId: invoice.id }
                    : log,
                )
              : current.workLogs,
          vatEntries: reverseCharge
            ? current.vatEntries
            : [
                {
                  id: createId("vat"),
                  organizationId: current.organization.id,
                  kind: "utgaende",
                  date: invoice.invoiceDate,
                  description: `Faktura ${invoice.invoiceNumber}`,
                  baseAmount: invoice.amountExVat,
                  vatAmount: invoice.vatAmount,
                },
                ...current.vatEntries,
              ],
        };
        next = pushAudit(next, {
          changeType: "skapade kundfaktura",
          entityType: "customer_invoice",
          entityId: invoice.id,
          valueBefore: "—",
          valueAfter: `${invoice.invoiceNumber} / ${Math.round(amountIncVat)} kr`,
        });
        persist(next);
        return next;
      });
    },
    [],
  );

  const applyCustomerInvoiceReverseCharge = useCallback(
    (invoiceIds?: string[]) => {
      setData((current) => {
        let next = applyReverseChargeToCustomerInvoices(current, invoiceIds);
        const idSet = invoiceIds ? new Set(invoiceIds) : null;
        next = {
          ...next,
          customerInvoices: next.customerInvoices.map((i) => {
            if (idSet && !idSet.has(i.id)) return i;
            return normalizeInvoiceTaxFields({
              ...i,
              taxMode: "reverse_charge",
              reverseCharge: true,
              rotApplicationStatus: null,
            });
          }),
        };
        const updated = pushAudit(next, {
          changeType: "satte omvänd moms på kundfaktura",
          entityType: "customer_invoice",
          entityId: invoiceIds?.join(",") || "alla",
          valueBefore: "vanlig moms",
          valueAfter: "omvänd moms",
        });
        persist(updated);
        return updated;
      });
    },
    [],
  );

  const setCustomerInvoiceTaxMode = useCallback(
    (
      invoiceId: string,
      mode: CustomerInvoiceTaxMode,
      rotStatus?: RotApplicationStatus | null,
      rotLaborExVat?: number | null,
    ) => {
      setData((current) => {
        const before = current.customerInvoices.find((i) => i.id === invoiceId);
        const next = applyCustomerInvoiceTaxMode(
          current,
          invoiceId,
          mode,
          rotStatus,
          rotLaborExVat,
        );
        const updated = pushAudit(next, {
          changeType: "ändrade moms/ROT-läge",
          entityType: "customer_invoice",
          entityId: invoiceId,
          valueBefore: before ? resolveTaxMode(before) : "—",
          valueAfter: isPrivateDeductionMode(mode)
            ? `${mode}:${rotStatus ?? "skickad"}`
            : mode,
        });
        persist(updated);
        return updated;
      });
    },
    [],
  );

  const setCustomerInvoiceRotLabor = useCallback(
    (invoiceId: string, rotLaborExVat: number | null) => {
      setData((current) => {
        const next = applyCustomerInvoiceRotLabor(
          current,
          invoiceId,
          rotLaborExVat,
        );
        const updated = pushAudit(next, {
          changeType: "uppdaterade ROT-arbetskostnad",
          entityType: "customer_invoice",
          entityId: invoiceId,
          valueBefore: "—",
          valueAfter:
            rotLaborExVat == null ? "hela beloppet" : String(rotLaborExVat),
        });
        persist(updated);
        return updated;
      });
    },
    [],
  );

  const archiveCustomerInvoice = useCallback((id: string) => {
    setData((current) => {
      const inv = current.customerInvoices.find((i) => i.id === id);
      const today = todayIso();
      let next: AppData = {
        ...current,
        customerInvoices: current.customerInvoices.map((i) =>
          i.id === id ? { ...i, archivedAt: today } : i,
        ),
        // Frigör dagboksposter så de kan faktureras igen.
        workLogs: current.workLogs.map((log) =>
          log.customerInvoiceId === id
            ? { ...log, customerInvoiceId: null }
            : log,
        ),
        // Rensa kopplat momsunderlag så fria pengar inte fortsätter belasta.
        vatEntries: inv
          ? current.vatEntries.map((entry) =>
              !entry.archivedAt &&
              entry.kind === "utgaende" &&
              vatEntryMatchesInvoice(entry, inv.invoiceNumber)
                ? { ...entry, archivedAt: today }
                : entry,
            )
          : current.vatEntries,
      };
      next = pushAudit(next, {
        changeType: "arkiverade kundfaktura",
        entityType: "customer_invoice",
        entityId: id,
        valueBefore: "aktiv",
        valueAfter: "arkiverad",
      });
      persist(next);
      return next;
    });
  }, []);

  const restoreCustomerInvoice = useCallback((id: string) => {
    setData((current) => {
      const inv = current.customerInvoices.find((i) => i.id === id);
      if (!inv?.archivedAt) return current;
      let next: AppData = {
        ...current,
        customerInvoices: current.customerInvoices.map((i) =>
          i.id === id ? { ...i, archivedAt: null } : i,
        ),
      };
      next = pushAudit(next, {
        changeType: "återställde kundfaktura",
        entityType: "customer_invoice",
        entityId: id,
        valueBefore: "arkiverad",
        valueAfter: "aktiv",
      });
      persist(next);
      return next;
    });
  }, []);

  const updateCustomerInvoice = useCallback(
    (
      id: string,
      patch: Partial<Pick<CustomerInvoice, "invoiceDate" | "dueDate" | "notes">>,
    ) => {
      setData((current) => {
        const prev = current.customerInvoices.find((i) => i.id === id);
        if (!prev) return current;

        const invoiceDate = patch.invoiceDate ?? prev.invoiceDate;
        const dueDate = patch.dueDate ?? prev.dueDate;
        if (dueDate < invoiceDate) return current;

        let next: AppData = {
          ...current,
          customerInvoices: current.customerInvoices.map((i) =>
            i.id === id ? { ...i, ...patch } : i,
          ),
        };

        if (patch.invoiceDate && patch.invoiceDate !== prev.invoiceDate) {
          next = {
            ...next,
            vatEntries: next.vatEntries.map((entry) =>
              !entry.archivedAt &&
              entry.kind === "utgaende" &&
              vatEntryMatchesInvoice(entry, prev.invoiceNumber)
                ? { ...entry, date: patch.invoiceDate! }
                : entry,
            ),
          };
        }

        const before = [
          patch.invoiceDate != null ? prev.invoiceDate : null,
          patch.dueDate != null ? prev.dueDate : null,
        ]
          .filter(Boolean)
          .join(" / ");
        const after = [
          patch.invoiceDate != null ? patch.invoiceDate : null,
          patch.dueDate != null ? patch.dueDate : null,
        ]
          .filter(Boolean)
          .join(" / ");

        next = pushAudit(next, {
          changeType: "ändrade kundfaktura",
          entityType: "customer_invoice",
          entityId: id,
          valueBefore: before || prev.invoiceNumber,
          valueAfter: after || prev.invoiceNumber,
        });
        persist(next);
        return next;
      });
    },
    [],
  );

  const addSupplierInvoice = useCallback(
    (
      input: Omit<
        SupplierInvoice,
        "id" | "organizationId" | "archivedAt" | "voidedAt"
      >,
    ) => {
      setData((current) => {
        const invoice: SupplierInvoice = {
          ...input,
          id: createId("sin"),
          organizationId: current.organization.id,
        };
        let next: AppData = {
          ...current,
          supplierInvoices: [invoice, ...current.supplierInvoices],
        };
        next = pushAudit(next, {
          changeType: "skapade leverantörsskuld",
          entityType: "supplier_invoice",
          entityId: invoice.id,
          valueBefore: "—",
          valueAfter: `${invoice.invoiceNumber} / ${Math.round(invoice.remainingDebt)} kr`,
        });
        persist(next);
        return next;
      });
    },
    [],
  );

  const archiveSupplierInvoice = useCallback((id: string) => {
    setData((current) => {
      let next: AppData = {
        ...current,
        supplierInvoices: current.supplierInvoices.map((inv) =>
          inv.id === id
            ? { ...inv, archivedAt: todayIso(), status: "arkiverad" }
            : inv,
        ),
      };
      next = pushAudit(next, {
        changeType: "arkiverade leverantörsskuld",
        entityType: "supplier_invoice",
        entityId: id,
        valueBefore: "aktiv",
        valueAfter: "arkiverad",
      });
      persist(next);
      return next;
    });
  }, []);

  const updateSupplierInvoice = useCallback(
    (
      id: string,
      patch: Partial<
        Omit<SupplierInvoice, "id" | "organizationId" | "archivedAt" | "voidedAt">
      >,
    ) => {
      setData((current) => {
        const prev = current.supplierInvoices.find((i) => i.id === id);
        if (!prev) return current;
        let next: AppData = {
          ...current,
          supplierInvoices: current.supplierInvoices.map((inv) =>
            inv.id === id ? { ...inv, ...patch } : inv,
          ),
        };
        next = pushAudit(next, {
          changeType: "ändrade leverantörsskuld",
          entityType: "supplier_invoice",
          entityId: id,
          valueBefore: prev.invoiceNumber,
          valueAfter: patch.invoiceNumber ?? prev.invoiceNumber,
        });
        persist(next);
        return next;
      });
    },
    [],
  );

  const updateEmployee = useCallback((id: string, patch: Partial<Employee>) => {
    setData((current) => {
      let next: AppData = {
        ...current,
        employees: current.employees.map((e) =>
          e.id === id ? { ...e, ...patch } : e,
        ),
      };
      next = pushAudit(next, {
        changeType: "uppdaterade anställd",
        entityType: "employee",
        entityId: id,
        valueBefore: "—",
        valueAfter: JSON.stringify(patch),
      });
      persist(next);
      return next;
    });
  }, []);

  const addEmployee = useCallback(
    (input: Omit<Employee, "id" | "organizationId" | "archivedAt">) => {
      setData((current) => {
        const employee: Employee = {
          ...input,
          id: createId("emp"),
          organizationId: current.organization.id,
        };
        let next: AppData = {
          ...current,
          employees: [...current.employees, employee],
        };
        next = pushAudit(next, {
          changeType: "lade till anställd",
          entityType: "employee",
          entityId: employee.id,
          valueBefore: "—",
          valueAfter: employee.name,
        });
        persist(next);
        return next;
      });
    },
    [],
  );

  const addVatEntry = useCallback(
    (input: Omit<VatEntry, "id" | "organizationId" | "archivedAt">) => {
      setData((current) => {
        const entry: VatEntry = {
          ...input,
          id: createId("vat"),
          organizationId: current.organization.id,
        };
        let next: AppData = {
          ...current,
          vatEntries: [entry, ...current.vatEntries],
        };
        next = pushAudit(next, {
          changeType: "registrerade momsunderlag",
          entityType: "vat_entry",
          entityId: entry.id,
          valueBefore: "—",
          valueAfter: `${entry.kind} ${Math.round(entry.vatAmount)} kr`,
        });
        persist(next);
        return next;
      });
    },
    [],
  );

  const addTaxReserve = useCallback(
    (
      kind: "moms" | "arbetsgivaravgift" | "personalskatt" | "semester",
      amount: number,
      label: string,
    ) => {
      setData((current) => {
        let next: AppData = {
          ...current,
          taxReserves: [
            {
              id: createId("tr"),
              organizationId: current.organization.id,
              kind,
              label,
              amount,
              reservedAt: todayIso(),
            },
            ...current.taxReserves,
          ],
        };
        next = pushAudit(next, {
          changeType: "reserverade pengar",
          entityType: "tax_reserve",
          entityId: kind,
          valueBefore: "—",
          valueAfter: `${label}: ${Math.round(amount)} kr`,
        });
        persist(next);
        return next;
      });
    },
    [],
  );

  const addTaxAccountEntry = useCallback(
    (
      input: Omit<
        TaxAccountEntry,
        | "id"
        | "organizationId"
        | "archivedAt"
        | "linkedCashflowEventId"
        | "linkedRecurringCostId"
      >,
    ) => {
      const id = createId("taxa");
      const amount = Math.abs(input.amount);
      setData((current) => {
        let linkedCashflowEventId: string | null = null;
        let linkedRecurringCostId: string | null = null;
        let cashflowEvents = current.cashflowEvents ?? [];
        let recurringCosts = current.recurringCosts ?? [];

        if (input.cadence === "monthly") {
          const recId = createId("rec");
          linkedRecurringCostId = recId;
          const day =
            input.dayOfMonth && input.dayOfMonth >= 1 && input.dayOfMonth <= 28
              ? input.dayOfMonth
              : Math.min(28, Math.max(1, Number(input.date.slice(8, 10)) || 12));
          recurringCosts = [
            ...recurringCosts,
            {
              id: recId,
              organizationId: current.organization.id,
              name: input.description.trim() || "Skatt (återkommande)",
              amount,
              dayOfMonth: day,
              active: true,
            },
          ];
        } else {
          const cfId = createId("cf");
          linkedCashflowEventId = cfId;
          // Intäktsränta = tillgodo (positivt kassaflöde); övrigt = ut (negativt).
          const signed =
            input.kind === "intaktsranta" ? amount : -amount;
          cashflowEvents = [
            {
              id: cfId,
              organizationId: current.organization.id,
              date: input.date,
              type: "skatt",
              description: input.description.trim() || "Skattekonto",
              amount: signed,
              scenarioWeights: {
                forsiktigt: 1,
                forvantat: 1,
                optimistiskt: 1,
              },
            },
            ...cashflowEvents,
          ];
        }

        const entry: TaxAccountEntry = {
          ...input,
          id,
          organizationId: current.organization.id,
          amount,
          description: input.description.trim(),
          dayOfMonth: input.dayOfMonth ?? null,
          linkedCashflowEventId,
          linkedRecurringCostId,
        };

        let taxReserves = current.taxReserves ?? [];
        // Momsbetalning till Skatteverket = redan "lagt undan"/betalt — minska stillToReserve.
        if (input.kind === "momsbetalning" && amount > 0) {
          taxReserves = [
            ...taxReserves,
            {
              id: createId("tres"),
              organizationId: current.organization.id,
              kind: "moms" as const,
              label: entry.description || "Momsbetalning",
              amount,
              reservedAt: input.date || todayIso(),
            },
          ];
        }

        let next: AppData = {
          ...current,
          taxAccountEntries: [entry, ...(current.taxAccountEntries ?? [])],
          cashflowEvents,
          recurringCosts,
          taxReserves,
        };
        next = pushAudit(next, {
          changeType: "lade till skattekonto-post",
          entityType: "tax_account_entry",
          entityId: id,
          valueBefore: "—",
          valueAfter: `${entry.description}: ${Math.round(amount)} kr`,
        });
        persist(next);
        return next;
      });
      return id;
    },
    [],
  );

  const archiveTaxAccountEntry = useCallback((id: string) => {
    setData((current) => {
      const entry = (current.taxAccountEntries ?? []).find((e) => e.id === id);
      if (!entry || entry.archivedAt) return current;

      let cashflowEvents = current.cashflowEvents ?? [];
      let recurringCosts = current.recurringCosts ?? [];

      if (entry.linkedCashflowEventId) {
        cashflowEvents = cashflowEvents.map((e) =>
          e.id === entry.linkedCashflowEventId
            ? { ...e, archivedAt: todayIso() }
            : e,
        );
      }
      if (entry.linkedRecurringCostId) {
        recurringCosts = recurringCosts.filter(
          (c) => c.id !== entry.linkedRecurringCostId,
        );
      }

      let next: AppData = {
        ...current,
        taxAccountEntries: (current.taxAccountEntries ?? []).map((e) =>
          e.id === id ? { ...e, archivedAt: todayIso() } : e,
        ),
        cashflowEvents,
        recurringCosts,
      };
      next = pushAudit(next, {
        changeType: "tog bort skattekonto-post",
        entityType: "tax_account_entry",
        entityId: id,
        valueBefore: entry.description,
        valueAfter: "arkiverad",
      });
      persist(next);
      return next;
    });
  }, []);

  const addCashflowEvent = useCallback(
    (
      input: Omit<CashflowEvent, "id" | "organizationId" | "archivedAt" | "scenarioWeights"> & {
        scenarioWeights?: CashflowEvent["scenarioWeights"];
      },
    ) => {
      setData((current) => {
        const event: CashflowEvent = {
          ...input,
          id: createId("cf"),
          organizationId: current.organization.id,
          scenarioWeights: input.scenarioWeights ?? {
            forsiktigt: 1,
            forvantat: 1,
            optimistiskt: 1,
          },
        };
        let next: AppData = {
          ...current,
          cashflowEvents: [event, ...current.cashflowEvents],
        };
        next = pushAudit(next, {
          changeType: "lade till kassaflödeshändelse",
          entityType: "cashflow_event",
          entityId: event.id,
          valueBefore: "—",
          valueAfter: event.description,
        });
        persist(next);
        return next;
      });
    },
    [],
  );

  const removeCashflowEvent = useCallback((id: string) => {
    setData((current) => {
      let next: AppData = {
        ...current,
        cashflowEvents: current.cashflowEvents.map((e) =>
          e.id === id ? { ...e, archivedAt: todayIso() } : e,
        ),
      };
      next = pushAudit(next, {
        changeType: "tog bort kassaflödeshändelse",
        entityType: "cashflow_event",
        entityId: id,
        valueBefore: "aktiv",
        valueAfter: "borttagen",
      });
      persist(next);
      return next;
    });
  }, []);

  const updateCashflowEvent = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<
          CashflowEvent,
          "date" | "type" | "description" | "amount" | "scenarioWeights" | "upcomingJob"
        >
      >,
    ) => {
      setData((current) => {
        const prev = current.cashflowEvents.find((e) => e.id === id);
        if (!prev) return current;
        let next: AppData = {
          ...current,
          cashflowEvents: current.cashflowEvents.map((e) =>
            e.id === id ? { ...e, ...patch } : e,
          ),
        };
        next = pushAudit(next, {
          changeType: "ändrade kassaflödeshändelse",
          entityType: "cashflow_event",
          entityId: id,
          valueBefore: prev.description,
          valueAfter: patch.description ?? prev.description,
        });
        persist(next);
        return next;
      });
    },
    [],
  );

  const addWorkLog = useCallback(
    (input: Omit<WorkLog, "id" | "organizationId" | "archivedAt">) => {
      setData((current) => {
        const log: WorkLog = {
          ...input,
          id: createId("wl"),
          organizationId: current.organization.id,
        };
        let next: AppData = {
          ...current,
          workLogs: [log, ...current.workLogs],
        };
        next = pushAudit(next, {
          changeType: "lade till byggdagbok",
          entityType: "work_log",
          entityId: log.id,
          valueBefore: "—",
          valueAfter: `${log.date}: ${log.workDescription}`,
        });
        persist(next);
        return next;
      });
    },
    [],
  );

  const updateWorkLog = useCallback(
    (
      id: string,
      patch: Partial<Omit<WorkLog, "id" | "organizationId">>,
    ) => {
      setData((current) => {
        let next: AppData = {
          ...current,
          workLogs: current.workLogs.map((log) =>
            log.id === id ? { ...log, ...patch } : log,
          ),
        };
        next = pushAudit(next, {
          changeType: "uppdaterade byggdagbok",
          entityType: "work_log",
          entityId: id,
          valueBefore: "—",
          valueAfter: JSON.stringify(patch),
        });
        persist(next);
        return next;
      });
    },
    [],
  );

  const addCustomer = useCallback((name: string) => {
    const id = createId("cus");
    setData((current) => {
      const customer: Customer = {
        id,
        organizationId: current.organization.id,
        name: name.trim(),
      };
      let next: AppData = {
        ...current,
        customers: [...current.customers, customer],
      };
      next = pushAudit(next, {
        changeType: "lade till kund",
        entityType: "customer",
        entityId: id,
        valueBefore: "—",
        valueAfter: customer.name,
      });
      persist(next);
      return next;
    });
    return id;
  }, []);

  const addSupplier = useCallback((name: string) => {
    const id = createId("sup");
    setData((current) => {
      const supplier: Supplier = {
        id,
        organizationId: current.organization.id,
        name: name.trim(),
      };
      let next: AppData = {
        ...current,
        suppliers: [...current.suppliers, supplier],
      };
      next = pushAudit(next, {
        changeType: "lade till leverantör",
        entityType: "supplier",
        entityId: id,
        valueBefore: "—",
        valueAfter: supplier.name,
      });
      persist(next);
      return next;
    });
    return id;
  }, []);

  const addProject = useCallback(
    (
      name: string,
      customerId?: string | null,
      extras?: Partial<
        Pick<
          Project,
          "address" | "status" | "startDate" | "endDate" | "budget" | "origin"
        >
      >,
    ) => {
      const id = createId("prj");
      setData((current) => {
        const project: Project = {
          id,
          organizationId: current.organization.id,
          customerId: customerId ?? null,
          name: name.trim(),
          status: extras?.status ?? "planerad",
          address: extras?.address,
          startDate: extras?.startDate ?? null,
          endDate: extras?.endDate ?? null,
          budget: extras?.budget ?? null,
          origin: extras?.origin ?? "manual",
        };
        let next: AppData = {
          ...current,
          projects: [...current.projects, project],
        };
        next = pushAudit(next, {
          changeType: "lade till projekt",
          entityType: "project",
          entityId: id,
          valueBefore: "—",
          valueAfter: project.name,
        });
        persist(next);
        return next;
      });
      return id;
    },
    [],
  );

  const updateProject = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<
          Project,
          | "name"
          | "customerId"
          | "address"
          | "status"
          | "startDate"
          | "endDate"
          | "budget"
          | "archivedAt"
        >
      >,
    ) => {
      setData((current) => {
        const before = current.projects.find((p) => p.id === id);
        if (!before) return current;
        let next: AppData = {
          ...current,
          projects: current.projects.map((p) =>
            p.id === id ? { ...p, ...patch } : p,
          ),
        };
        if (patch.status && patch.status !== before.status) {
          next = pushAudit(next, {
            changeType: "ändrade projektstatus",
            entityType: "project",
            entityId: id,
            valueBefore: before.status ?? "planerad",
            valueAfter: patch.status,
          });
        }
        persist(next);
        return next;
      });
    },
    [],
  );

  const updateOrganization = useCallback((patch: Partial<Organization>) => {
    setData((current) => {
      const next: AppData = {
        ...current,
        organization: { ...current.organization, ...patch },
      };
      persist(next);
      return next;
    });
  }, []);

  const updateProfileRole = useCallback((role: UserRole) => {
    setData((current) => {
      const next: AppData = {
        ...current,
        profile: { ...current.profile, role },
      };
      persist(next);
      return next;
    });
  }, []);

  const addQuote = useCallback(
    (input: Omit<Quote, "id" | "organizationId" | "createdAt" | "archivedAt">) => {
      const id = createId("quo");
      setData((current) => {
        const quote: Quote = {
          ...input,
          id,
          organizationId: current.organization.id,
          createdAt: todayIso(),
          origin: input.origin ?? "manual",
        };
        let next: AppData = {
          ...current,
          quotes: [quote, ...(current.quotes ?? [])],
        };
        next = pushAudit(next, {
          changeType: "skapade offert",
          entityType: "quote",
          entityId: id,
          valueBefore: "—",
          valueAfter: quote.quoteNumber,
        });
        persist(next);
        return next;
      });
      return id;
    },
    [],
  );

  const updateQuote = useCallback((id: string, patch: Partial<Quote>) => {
    setData((current) => {
      const before = (current.quotes ?? []).find((q) => q.id === id);
      if (!before) return current;
      let next: AppData = {
        ...current,
        quotes: (current.quotes ?? []).map((q) =>
          q.id === id ? { ...q, ...patch } : q,
        ),
      };
      next = pushAudit(next, {
        changeType: patch.archivedAt
          ? "tog bort offert"
          : "uppdaterade offert",
        entityType: "quote",
        entityId: id,
        valueBefore: before.title,
        valueAfter: patch.archivedAt
          ? "arkiverad"
          : (patch.title ?? before.title),
      });
      persist(next);
      return next;
    });
  }, []);

  const addVehicle = useCallback(
    (input: Omit<Vehicle, "id" | "organizationId" | "archivedAt">) => {
      const id = createId("veh");
      setData((current) => {
        const vehicle: Vehicle = {
          ...input,
          id,
          organizationId: current.organization.id,
        };
        let next: AppData = {
          ...current,
          vehicles: [vehicle, ...(current.vehicles ?? [])],
        };
        next = pushAudit(next, {
          changeType: "lade till fordon",
          entityType: "vehicle",
          entityId: id,
          valueBefore: "—",
          valueAfter: vehicle.registrationNumber,
        });
        persist(next);
        return next;
      });
      return id;
    },
    [],
  );

  const updateVehicle = useCallback((id: string, patch: Partial<Vehicle>) => {
    setData((current) => {
      const next: AppData = {
        ...current,
        vehicles: (current.vehicles ?? []).map((v) =>
          v.id === id ? { ...v, ...patch } : v,
        ),
      };
      persist(next);
      return next;
    });
  }, []);

  const addVehicleCost = useCallback(
    (input: Omit<VehicleCost, "id" | "organizationId" | "archivedAt">) => {
      const id = createId("vcost");
      setData((current) => {
        const cost: VehicleCost = {
          ...input,
          id,
          organizationId: current.organization.id,
        };
        const next: AppData = {
          ...current,
          vehicleCosts: [cost, ...(current.vehicleCosts ?? [])],
        };
        persist(next);
        return next;
      });
      return id;
    },
    [],
  );

  const archiveVehicleCost = useCallback((id: string) => {
    setData((current) => {
      const next: AppData = {
        ...current,
        vehicleCosts: (current.vehicleCosts ?? []).map((c) =>
          c.id === id ? { ...c, archivedAt: todayIso() } : c,
        ),
      };
      persist(next);
      return next;
    });
  }, []);

  const addInventoryItem = useCallback(
    (input: Omit<InventoryItem, "id" | "organizationId" | "archivedAt">) => {
      const id = createId("invt");
      setData((current) => {
        const item: InventoryItem = {
          ...input,
          id,
          organizationId: current.organization.id,
        };
        const next: AppData = {
          ...current,
          inventoryItems: [item, ...(current.inventoryItems ?? [])],
        };
        persist(next);
        return next;
      });
      return id;
    },
    [],
  );

  const addDocument = useCallback(
    (
      input: Omit<
        DocumentMeta,
        "id" | "organizationId" | "createdAt" | "archivedAt"
      >,
    ) => {
      const id = createId("doc");
      setData((current) => {
        const doc: DocumentMeta = {
          ...input,
          id,
          organizationId: current.organization.id,
          createdAt: todayIso(),
          origin: input.origin ?? "manual",
        };
        const next: AppData = {
          ...current,
          documents: [doc, ...(current.documents ?? [])],
        };
        persist(next);
        return next;
      });
      return id;
    },
    [],
  );

  const importCsvPreviewApply = useCallback(
    (rows: Record<string, string>[], kind: "customers") => {
      if (kind !== "customers") return 0;
      let added = 0;
      setData((current) => {
        const fresh: Customer[] = [];
        for (const row of rows) {
          const name = (row.name || row.namn || row.Name || "").trim();
          if (!name) continue;
          if (
            current.customers.some(
              (c) => c.name.toLowerCase() === name.toLowerCase(),
            ) ||
            fresh.some((c) => c.name.toLowerCase() === name.toLowerCase())
          ) {
            continue;
          }
          fresh.push({
            id: createId("cus"),
            organizationId: current.organization.id,
            name,
            email: row.email || row.epost || undefined,
            phone: row.phone || row.telefon || undefined,
            origin: "import",
          });
        }
        added = fresh.length;
        const next: AppData = {
          ...current,
          customers: [...fresh, ...current.customers],
        };
        persist(next);
        return next;
      });
      return added;
    },
    [],
  );

  const importBankTransactions = useCallback(
    (input: {
      rows: ParsedBankRow[];
      updateBalance: boolean;
      latestBalance: number | null;
    }) => {
      let result = {
        added: 0,
        skipped: 0,
        recurringAdded: 0,
        paymentsApplied: 0,
      };
      setData((current) => {
        const existing = new Set(
          (current.bankTransactions ?? []).map((t) =>
            bankTransactionFingerprint({
              bookedDate: t.bookedDate,
              amount: t.amount,
              reference: t.reference,
              text: t.text,
              transactionDate: t.transactionDate,
              valueDate: t.valueDate,
            }),
          ),
        );
        const now = new Date().toISOString();
        const fresh: BankTransaction[] = [];
        let added = 0;
        let skipped = 0;
        for (const row of input.rows) {
          const fp = bankTransactionFingerprint({
            bookedDate: row.bookedDate,
            amount: row.amount,
            reference: row.reference,
            text: row.text,
            transactionDate: row.transactionDate,
            valueDate: row.valueDate,
          });
          if (existing.has(fp)) {
            skipped += 1;
            continue;
          }
          existing.add(fp);
          fresh.push({
            id: createId("btx"),
            organizationId: current.organization.id,
            fingerprint: fp,
            source: row.source,
            bookedDate: row.bookedDate,
            transactionDate: row.transactionDate,
            valueDate: row.valueDate,
            reference: row.reference,
            text: row.text,
            amount: row.amount,
            balance: row.balance,
            category: row.category,
            importedAt: now,
            linkedEntityType: null,
            linkedEntityId: null,
            matchIgnored: false,
          });
          added += 1;
        }

        let next: AppData = {
          ...current,
          bankTransactions: dedupeBankTransactions([
            ...fresh,
            ...(current.bankTransactions ?? []),
          ]).items,
        };

        if (
          input.updateBalance &&
          input.latestBalance != null &&
          !Number.isNaN(input.latestBalance)
        ) {
          const balance = input.latestBalance;
          const settings = next.settings;
          const creditAvailable =
            settings.hasCreditFacility && settings.creditLimit > 0
              ? creditAvailableFromBalance(settings.creditLimit, balance)
              : settings.creditAvailable;
          next = {
            ...next,
            settings: {
              ...settings,
              bankBalance: balance,
              creditAvailable,
            },
          };
        }

        const auto = applyBankAutomations(next);
        next = auto.data;
        result = {
          added,
          skipped,
          recurringAdded: auto.recurringAdded,
          paymentsApplied: auto.paymentsApplied,
        };

        next = pushAudit(next, {
          changeType: "importerade banktransaktioner",
          entityType: "bank_transaction",
          entityId: "batch",
          valueBefore: String((current.bankTransactions ?? []).length),
          valueAfter: `${added} nya / ${skipped} överhoppade · auto ${auto.recurringAdded} återkommande / ${auto.paymentsApplied} betalningar`,
        });
        persist(next);
        return next;
      });
      return result;
    },
    [],
  );

  const syncBankAutomations = useCallback(() => {
    let result = { recurringAdded: 0, paymentsApplied: 0 };
    setData((current) => {
      if ((current.bankTransactions ?? []).length === 0) return current;
      const auto = applyBankAutomations(current);
      result = {
        recurringAdded: auto.recurringAdded,
        paymentsApplied: auto.paymentsApplied,
      };
      if (auto.recurringAdded === 0 && auto.paymentsApplied === 0) {
        return current;
      }
      let next = auto.data;
      next = pushAudit(next, {
        changeType: "auto från bank",
        entityType: "bank_transaction",
        entityId: "automation",
        valueBefore: "—",
        valueAfter: `${auto.recurringAdded} återkommande · ${auto.paymentsApplied} betalningar`,
      });
      persist(next);
      return next;
    });
    return result;
  }, []);

  const clearBankTransactions = useCallback(() => {
    setData((current) => {
      let next: AppData = {
        ...current,
        bankTransactions: [],
      };
      next = pushAudit(next, {
        changeType: "rensade banktransaktioner",
        entityType: "bank_transaction",
        entityId: "all",
        valueBefore: String((current.bankTransactions ?? []).length),
        valueAfter: "0",
      });
      persist(next);
      return next;
    });
  }, []);

  const addRecurringCost = useCallback(
    (input: Omit<RecurringCost, "id" | "organizationId">) => {
      const id = createId("rec");
      setData((current) => {
        const cost: RecurringCost = {
          ...input,
          id,
          organizationId: current.organization.id,
        };
        let next: AppData = {
          ...current,
          recurringCosts: [...current.recurringCosts, cost],
        };
        next = pushAudit(next, {
          changeType: "lade till återkommande kostnad",
          entityType: "recurring_cost",
          entityId: id,
          valueBefore: "—",
          valueAfter: `${cost.name} / ${Math.round(cost.amount)} kr`,
        });
        persist(next);
        return next;
      });
      return id;
    },
    [],
  );

  const removeRecurringCost = useCallback((id: string) => {
    setData((current) => {
      const prev = current.recurringCosts.find((c) => c.id === id);
      if (!prev) return current;
      let next: AppData = {
        ...current,
        recurringCosts: current.recurringCosts.filter((c) => c.id !== id),
      };
      next = pushAudit(next, {
        changeType: "tog bort återkommande kostnad",
        entityType: "recurring_cost",
        entityId: id,
        valueBefore: `${prev.name} / ${Math.round(prev.amount)} kr`,
        valueAfter: "borttagen",
      });
      persist(next);
      return next;
    });
  }, []);

  const recordCustomerInvoicePayment = useCallback(
    (input: {
      invoiceId: string;
      amount: number;
      paidAt: string;
      notes?: string;
      bankTransactionId?: string;
    }) => {
      setData((current) => {
        const inv = current.customerInvoices.find((i) => i.id === input.invoiceId);
        if (!inv || input.amount <= 0) return current;

        const payAmount = Math.min(input.amount, inv.remainingAmount);
        const paidAmount = inv.paidAmount + payAmount;
        const remainingAmount = Math.max(0, inv.remainingAmount - payAmount);
        const status =
          remainingAmount <= 0.009
            ? ("betald" as const)
            : ("delbetald" as const);

        const payment = {
          id: createId("cip"),
          organizationId: current.organization.id,
          invoiceId: inv.id,
          amount: payAmount,
          paidAt: input.paidAt,
          notes: input.notes,
        };

        let next: AppData = {
          ...current,
          customerInvoices: current.customerInvoices.map((i) =>
            i.id === inv.id
              ? { ...i, paidAmount, remainingAmount, status }
              : i,
          ),
          customerInvoicePayments: [
            payment,
            ...current.customerInvoicePayments,
          ],
          bankTransactions: input.bankTransactionId
            ? (current.bankTransactions ?? []).map((t) =>
                t.id === input.bankTransactionId
                  ? {
                      ...t,
                      linkedEntityType: "customer_invoice" as const,
                      linkedEntityId: inv.id,
                      matchIgnored: false,
                    }
                  : t,
              )
            : current.bankTransactions,
        };
        next = pushAudit(next, {
          changeType: "registrerade kundbetalning",
          entityType: "customer_invoice",
          entityId: inv.id,
          valueBefore: String(Math.round(inv.remainingAmount)),
          valueAfter: `${Math.round(payAmount)} kr betalt`,
        });
        persist(next);
        return next;
      });
    },
    [],
  );

  const recordSupplierInvoicePayment = useCallback(
    (input: {
      invoiceId: string;
      amount: number;
      paidAt: string;
      notes?: string;
      bankTransactionId?: string;
    }) => {
      setData((current) => {
        const inv = current.supplierInvoices.find((i) => i.id === input.invoiceId);
        if (!inv || input.amount <= 0) return current;

        const payAmount = Math.min(input.amount, inv.remainingDebt);
        const remainingDebt = Math.max(0, inv.remainingDebt - payAmount);
        let installmentsPaid = inv.installmentsPaid ?? null;
        if (
          inv.installmentAmount > 0 &&
          Math.abs(payAmount - inv.installmentAmount) <=
            Math.max(1, inv.installmentAmount * 0.05)
        ) {
          installmentsPaid = (installmentsPaid ?? 0) + 1;
        }
        const status =
          remainingDebt <= 0.009
            ? ("betald" as const)
            : ("delbetald" as const);

        const payment = {
          id: createId("sip"),
          organizationId: current.organization.id,
          invoiceId: inv.id,
          amount: payAmount,
          paidAt: input.paidAt,
          notes: input.notes,
        };

        let next: AppData = {
          ...current,
          supplierInvoices: current.supplierInvoices.map((i) =>
            i.id === inv.id
              ? {
                  ...i,
                  remainingDebt,
                  installmentsPaid,
                  status,
                  nextPaymentDate:
                    remainingDebt <= 0.009 ? null : i.nextPaymentDate,
                  installmentAmount:
                    remainingDebt <= 0.009 ? 0 : i.installmentAmount,
                }
              : i,
          ),
          supplierInvoicePayments: [
            payment,
            ...current.supplierInvoicePayments,
          ],
          bankTransactions: input.bankTransactionId
            ? (current.bankTransactions ?? []).map((t) =>
                t.id === input.bankTransactionId
                  ? {
                      ...t,
                      linkedEntityType: "supplier_invoice" as const,
                      linkedEntityId: inv.id,
                      matchIgnored: false,
                    }
                  : t,
              )
            : current.bankTransactions,
        };
        next = pushAudit(next, {
          changeType: "registrerade leverantörsbetalning",
          entityType: "supplier_invoice",
          entityId: inv.id,
          valueBefore: String(Math.round(inv.remainingDebt)),
          valueAfter: `${Math.round(payAmount)} kr betalt`,
        });
        persist(next);
        return next;
      });
    },
    [],
  );

  const ignoreBankMatch = useCallback((bankTransactionId: string) => {
    setData((current) => {
      const next: AppData = {
        ...current,
        bankTransactions: (current.bankTransactions ?? []).map((t) =>
          t.id === bankTransactionId ? { ...t, matchIgnored: true } : t,
        ),
      };
      persist(next);
      return next;
    });
  }, []);

  const resetAllData = useCallback(() => {
    const fresh = createEmptyData();
    commit(fresh);
  }, [commit]);

  const value = useMemo(
    () => ({
      ready,
      session,
      data,
      login,
      logout,
      completeOnboarding,
      updateSettings,
      addCustomerInvoice,
      archiveCustomerInvoice,
      restoreCustomerInvoice,
      updateCustomerInvoice,
      applyCustomerInvoiceReverseCharge,
      setCustomerInvoiceTaxMode,
      setCustomerInvoiceRotLabor,
      addSupplierInvoice,
      archiveSupplierInvoice,
      updateSupplierInvoice,
      updateEmployee,
      addEmployee,
      addVatEntry,
      addTaxReserve,
      addTaxAccountEntry,
      archiveTaxAccountEntry,
      addCashflowEvent,
      removeCashflowEvent,
      updateCashflowEvent,
      addWorkLog,
      updateWorkLog,
      addCustomer,
      addSupplier,
      addProject,
      updateProject,
      updateOrganization,
      updateProfileRole,
      addQuote,
      updateQuote,
      addVehicle,
      updateVehicle,
      addVehicleCost,
      archiveVehicleCost,
      addInventoryItem,
      addDocument,
      importCsvPreviewApply,
      importBankTransactions,
      syncBankAutomations,
      clearBankTransactions,
      addRecurringCost,
      removeRecurringCost,
      recordCustomerInvoicePayment,
      recordSupplierInvoicePayment,
      ignoreBankMatch,
      resetAllData,
    }),
    [
      ready,
      session,
      data,
      login,
      logout,
      completeOnboarding,
      updateSettings,
      addCustomerInvoice,
      archiveCustomerInvoice,
      restoreCustomerInvoice,
      updateCustomerInvoice,
      applyCustomerInvoiceReverseCharge,
      setCustomerInvoiceTaxMode,
      setCustomerInvoiceRotLabor,
      addSupplierInvoice,
      archiveSupplierInvoice,
      updateSupplierInvoice,
      updateEmployee,
      addEmployee,
      addVatEntry,
      addTaxReserve,
      addTaxAccountEntry,
      archiveTaxAccountEntry,
      addCashflowEvent,
      removeCashflowEvent,
      updateCashflowEvent,
      addWorkLog,
      updateWorkLog,
      addCustomer,
      addSupplier,
      addProject,
      updateProject,
      updateOrganization,
      updateProfileRole,
      addQuote,
      updateQuote,
      addVehicle,
      updateVehicle,
      addVehicleCost,
      archiveVehicleCost,
      addInventoryItem,
      addDocument,
      importCsvPreviewApply,
      importBankTransactions,
      syncBankAutomations,
      clearBankTransactions,
      addRecurringCost,
      removeRecurringCost,
      recordCustomerInvoicePayment,
      recordSupplierInvoicePayment,
      ignoreBankMatch,
      resetAllData,
    ],
  );

  return (
    <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>
  );
}

export function useAppStore() {
  const ctx = useContext(AppStoreContext);
  if (!ctx) throw new Error("useAppStore måste användas inom AppStoreProvider");
  return ctx;
}
