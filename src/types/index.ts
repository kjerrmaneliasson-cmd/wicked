export type InvoiceStatus =
  | "utkast"
  | "skickad"
  | "delbetald"
  | "betald"
  | "forfallen"
  | "bestridd";

export type Priority = "kritisk" | "hog" | "normal" | "lag";

export type SupplierInvoiceStatus =
  | "obeslutad"
  | "planerad"
  | "delbetald"
  | "betald"
  | "forfallen"
  | "arkiverad";

export type CashflowEventType =
  | "kundbetalning"
  | "lon"
  | "skatt"
  | "leverantor"
  | "avbetalning"
  | "fast_kostnad"
  | "manuell";

export type CashflowScenario = "forsiktigt" | "forvantat" | "optimistiskt";

export interface Organization {
  id: string;
  name: string;
  createdAt: string;
}

export interface OrganizationSettings {
  organizationId: string;
  bankBalance: number;
  vatRatePercent: number;
  employerFeePercent: number;
  vacationProvisionPercent: number;
  employeeTaxPercent: number;
  mileageRateSek: number;
  vatPeriod: "manad" | "kvartal";
  onboardingCompleted: boolean;
}

export interface Profile {
  id: string;
  email: string;
  fullName: string;
}

export interface Customer {
  id: string;
  organizationId: string;
  name: string;
  notes?: string;
  archivedAt?: string | null;
}

export interface Supplier {
  id: string;
  organizationId: string;
  name: string;
  notes?: string;
  archivedAt?: string | null;
}

export interface Project {
  id: string;
  organizationId: string;
  customerId?: string | null;
  name: string;
  archivedAt?: string | null;
}

export interface CustomerInvoice {
  id: string;
  organizationId: string;
  customerId: string;
  projectId?: string | null;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  amountExVat: number;
  vatAmount: number;
  amountIncVat: number;
  status: InvoiceStatus;
  paidAmount: number;
  remainingAmount: number;
  notes?: string;
  archivedAt?: string | null;
  voidedAt?: string | null;
}

export interface CustomerInvoicePayment {
  id: string;
  organizationId: string;
  invoiceId: string;
  amount: number;
  paidAt: string;
  notes?: string;
}

export interface SupplierInvoice {
  id: string;
  organizationId: string;
  supplierId: string;
  invoiceNumber: string;
  originalAmount: number;
  remainingDebt: number;
  interest: number;
  dueDate: string;
  priority: Priority;
  installmentAmount: number;
  nextPaymentDate?: string | null;
  status: SupplierInvoiceStatus;
  notes?: string;
  archivedAt?: string | null;
  voidedAt?: string | null;
}

export interface SupplierInvoicePayment {
  id: string;
  organizationId: string;
  invoiceId: string;
  amount: number;
  paidAt: string;
  notes?: string;
}

export interface Employee {
  id: string;
  organizationId: string;
  name: string;
  hourlyWage: number;
  hoursWorked: number;
  archivedAt?: string | null;
}

export interface WorkLog {
  id: string;
  organizationId: string;
  date: string;
  customerId?: string | null;
  projectId?: string | null;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  billableHours: number;
  mileageFee: number;
  workDescription: string;
  materials: string;
  archivedAt?: string | null;
}

export interface RecurringCost {
  id: string;
  organizationId: string;
  name: string;
  amount: number;
  dayOfMonth: number;
  active: boolean;
}

export interface CashflowEvent {
  id: string;
  organizationId: string;
  date: string;
  type: CashflowEventType;
  description: string;
  amount: number;
  scenarioWeights: {
    forsiktigt: number;
    forvantat: number;
    optimistiskt: number;
  };
  archivedAt?: string | null;
}

export interface TaxReserve {
  id: string;
  organizationId: string;
  kind: "moms" | "arbetsgivaravgift" | "personalskatt" | "semester";
  label: string;
  amount: number;
  reservedAt: string;
  notes?: string;
}

export interface VatEntry {
  id: string;
  organizationId: string;
  kind: "utgaende" | "ingaende";
  date: string;
  description: string;
  baseAmount: number;
  vatAmount: number;
  archivedAt?: string | null;
}

export interface AuditLog {
  id: string;
  organizationId: string;
  userName: string;
  createdAt: string;
  changeType: string;
  entityType: string;
  entityId: string;
  valueBefore: string;
  valueAfter: string;
}

export interface AppData {
  organization: Organization;
  settings: OrganizationSettings;
  profile: Profile;
  customers: Customer[];
  suppliers: Supplier[];
  projects: Project[];
  customerInvoices: CustomerInvoice[];
  customerInvoicePayments: CustomerInvoicePayment[];
  supplierInvoices: SupplierInvoice[];
  supplierInvoicePayments: SupplierInvoicePayment[];
  employees: Employee[];
  workLogs: WorkLog[];
  recurringCosts: RecurringCost[];
  cashflowEvents: CashflowEvent[];
  taxReserves: TaxReserve[];
  vatEntries: VatEntry[];
  auditLogs: AuditLog[];
}
