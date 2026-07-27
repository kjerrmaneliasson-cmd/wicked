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
import { createSeedData, DEMO_EMAIL, DEMO_PASSWORD } from "@/data/seed";
import { createId, todayIso } from "@/lib/format";
import type {
  AppData,
  AuditLog,
  CustomerInvoice,
  Employee,
  SupplierInvoice,
  VatEntry,
  WorkLog,
  CashflowEvent,
  OrganizationSettings,
} from "@/types";

const STORAGE_KEY = "elja-ekonomipilot-data-v1";
const SESSION_KEY = "elja-ekonomipilot-session";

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
  ) => void;
  archiveCustomerInvoice: (id: string) => void;
  addSupplierInvoice: (
    input: Omit<
      SupplierInvoice,
      "id" | "organizationId" | "archivedAt" | "voidedAt"
    >,
  ) => void;
  archiveSupplierInvoice: (id: string) => void;
  updateEmployee: (id: string, patch: Partial<Employee>) => void;
  addEmployee: (input: Omit<Employee, "id" | "organizationId" | "archivedAt">) => void;
  addVatEntry: (input: Omit<VatEntry, "id" | "organizationId" | "archivedAt">) => void;
  addTaxReserve: (kind: "moms" | "arbetsgivaravgift" | "personalskatt" | "semester", amount: number, label: string) => void;
  addCashflowEvent: (
    input: Omit<CashflowEvent, "id" | "organizationId" | "archivedAt" | "scenarioWeights"> & {
      scenarioWeights?: CashflowEvent["scenarioWeights"];
    },
  ) => void;
  addWorkLog: (input: Omit<WorkLog, "id" | "organizationId" | "archivedAt">) => void;
  resetDemoData: () => void;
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
  const [data, setData] = useState<AppData>(() => createSeedData());

  useEffect(() => {
    startTransition(() => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) setData(JSON.parse(raw) as AppData);
        const sessionRaw = localStorage.getItem(SESSION_KEY);
        if (sessionRaw) setSession(JSON.parse(sessionRaw) as Session);
      } catch {
        setData(createSeedData());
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

    const nextSession = {
      email: normalized,
      fullName:
        normalized === DEMO_EMAIL
          ? "Erik Elja"
          : normalized.split("@")[0]?.replace(/\./g, " ") || "Användare",
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
    setSession(nextSession);

    setData((current) => {
      const updated = {
        ...current,
        profile: {
          ...current.profile,
          email: normalized,
          fullName: nextSession.fullName.replace(/\b\w/g, (c) => c.toUpperCase()),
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
      vatRatePercent: number;
      employerFeePercent: number;
      vacationProvisionPercent: number;
    }) => {
      setData((current) => {
        let next: AppData = {
          ...current,
          organization: { ...current.organization, name: input.companyName },
          profile: { ...current.profile, fullName: input.fullName },
          settings: {
            ...current.settings,
            bankBalance: input.bankBalance,
            vatRatePercent: input.vatRatePercent,
            employerFeePercent: input.employerFeePercent,
            vacationProvisionPercent: input.vacationProvisionPercent,
            onboardingCompleted: true,
          },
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
          settings: { ...current.settings, ...patch },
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
    ) => {
      setData((current) => {
        const vatAmount =
          input.amountExVat * (current.settings.vatRatePercent / 100);
        const amountIncVat = input.amountExVat + vatAmount;
        const invoice: CustomerInvoice = {
          ...input,
          id: createId("inv"),
          organizationId: current.organization.id,
          vatAmount,
          amountIncVat,
          paidAmount: 0,
          remainingAmount: amountIncVat,
        };
        let next: AppData = {
          ...current,
          customerInvoices: [invoice, ...current.customerInvoices],
          vatEntries: [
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

  const archiveCustomerInvoice = useCallback((id: string) => {
    setData((current) => {
      let next: AppData = {
        ...current,
        customerInvoices: current.customerInvoices.map((inv) =>
          inv.id === id ? { ...inv, archivedAt: todayIso() } : inv,
        ),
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

  const resetDemoData = useCallback(() => {
    const fresh = createSeedData();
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
      addSupplierInvoice,
      archiveSupplierInvoice,
      updateEmployee,
      addEmployee,
      addVatEntry,
      addTaxReserve,
      addCashflowEvent,
      addWorkLog,
      resetDemoData,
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
      addSupplierInvoice,
      archiveSupplierInvoice,
      updateEmployee,
      addEmployee,
      addVatEntry,
      addTaxReserve,
      addCashflowEvent,
      addWorkLog,
      resetDemoData,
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

export { DEMO_EMAIL, DEMO_PASSWORD };
