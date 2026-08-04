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

/** Ursprung för synkad data (SRS kap 9 HDH). */
export type DataOrigin = "manual" | "hdh" | "import";

export type CraftIndustry =
  | "bygg"
  | "el"
  | "vvs"
  | "maleri"
  | "mark"
  | "tak"
  | "snickeri"
  | "ovrigt";

export interface Organization {
  id: string;
  name: string;
  createdAt: string;
  organizationNumber?: string;
  industry?: CraftIndustry | null;
  /** Pixelvärld: har kontor */
  hasOffice?: boolean;
  /** Pixelvärld: egen/hyrd verkstad */
  hasWorkshop?: boolean;
  /** Pixelvärld: lagerbyggnad */
  hasWarehouse?: boolean;
  brandColor?: string | null;
  logoUrl?: string | null;
  /** Opt-in HDH-synk (SRS kap 9). */
  hdhEnabled?: boolean;
  hdhSyncCustomers?: boolean;
  hdhSyncProjects?: boolean;
  hdhSyncQuotes?: boolean;
  hdhSyncDocuments?: boolean;
}

export interface OrganizationSettings {
  organizationId: string;
  /** Verkligt kontosaldo (kan vara 0 eller negativt). */
  bankBalance: number;
  /** Om företaget har byggkredit/checkkredit. */
  hasCreditFacility: boolean;
  /** Total kreditlimit. */
  creditLimit: number;
  /** Kvar att utnyttja av krediten. */
  creditAvailable: number;
  vatRatePercent: number;
  employerFeePercent: number;
  vacationProvisionPercent: number;
  employeeTaxPercent: number;
  mileageRateSek: number;
  /** Momsredovisningsperiod hos Skatteverket. */
  vatPeriod: "manad" | "kvartal" | "ar";
  /**
   * Senaste kända saldo på skattekontot (info — räknas inte som banksaldo).
   * Positivt = tillgodo hos Skatteverket.
   */
  taxAccountBalance?: number;
  onboardingCompleted: boolean;
}

/** Poster från skattekontot / deklarationskalendern som påverkar kassaflödet. */
export type TaxAccountKind =
  | "preliminarskatt"
  | "forseningsavgift"
  | "kostnadsranta"
  | "intaktsranta"
  | "momsbetalning"
  | "arbetsgivaravgift"
  | "ovrigt";

export interface TaxAccountEntry {
  id: string;
  organizationId: string;
  date: string;
  kind: TaxAccountKind;
  description: string;
  /** Alltid positivt belopp i kr. */
  amount: number;
  /** once → kassaflödeshändelse; monthly → återkommande kostnad. */
  cadence: "once" | "monthly";
  dayOfMonth?: number | null;
  linkedCashflowEventId?: string | null;
  linkedRecurringCostId?: string | null;
  archivedAt?: string | null;
}

export type UserRole =
  | "owner"
  | "admin"
  | "finance"
  | "project_manager"
  | "employee"
  | "readonly";

export interface Profile {
  id: string;
  email: string;
  fullName: string;
  /** RBAC-roll (SRS kap 8). Default owner. */
  role?: UserRole;
}

export interface Customer {
  id: string;
  organizationId: string;
  name: string;
  notes?: string;
  phone?: string;
  email?: string;
  address?: string;
  contactPerson?: string;
  origin?: DataOrigin;
  archivedAt?: string | null;
}

export interface Supplier {
  id: string;
  organizationId: string;
  name: string;
  notes?: string;
  archivedAt?: string | null;
}

export type ProjectStatus =
  | "planerad"
  | "pagaende"
  | "pausad"
  | "avslutad"
  | "fakturerad";

export interface Project {
  id: string;
  organizationId: string;
  customerId?: string | null;
  name: string;
  address?: string;
  status?: ProjectStatus;
  startDate?: string | null;
  endDate?: string | null;
  budget?: number | null;
  origin?: DataOrigin;
  archivedAt?: string | null;
}

export type QuoteStatus = "utkast" | "skickad" | "godkand" | "nekad" | "utgangen";

export interface Quote {
  id: string;
  organizationId: string;
  customerId: string;
  projectId?: string | null;
  quoteNumber: string;
  title: string;
  amountExVat: number;
  status: QuoteStatus;
  validUntil?: string | null;
  notes?: string;
  origin?: DataOrigin;
  createdAt: string;
  archivedAt?: string | null;
}

export type VehicleStatus = "aktiv" | "service" | "avstalld";

export type VehicleCostCategory =
  | "bransle"
  | "service"
  | "besiktning"
  | "deck"
  | "parkering"
  | "forsakring"
  | "finansiering"
  | "ovrig";

export interface Vehicle {
  id: string;
  organizationId: string;
  registrationNumber: string;
  model: string;
  status: VehicleStatus;
  year?: number | null;
  mileage?: number | null;
  vin?: string | null;
  serviceDue?: string | null;
  inspectionDue?: string | null;
  insuranceDue?: string | null;
  color?: string | null;
  notes?: string;
  /** Försäkring */
  insuranceCompany?: string | null;
  insurancePolicyNumber?: string | null;
  insuranceAnnualCost?: number | null;
  insuranceType?: string | null;
  /** Finansiering / skuld på bilen */
  financeLender?: string | null;
  financeRemaining?: number | null;
  financeMonthly?: number | null;
  financeInterest?: number | null;
  financeDueDate?: string | null;
  financeNotes?: string | null;
  /** Schablon: skatt/parkering m.m. utöver försäkring */
  monthlyFixedCost?: number | null;
  archivedAt?: string | null;
}

export interface VehicleCost {
  id: string;
  organizationId: string;
  vehicleId: string;
  date: string;
  category: VehicleCostCategory;
  amount: number;
  description: string;
  archivedAt?: string | null;
}

export interface InventoryItem {
  id: string;
  organizationId: string;
  name: string;
  quantity: number;
  unit?: string;
  supplierName?: string;
  unitPrice?: number | null;
  location?: string;
  archivedAt?: string | null;
}

export interface DocumentMeta {
  id: string;
  organizationId: string;
  fileName: string;
  mimeType?: string;
  /** Relaterad entitet */
  linkedEntityType?:
    | "customer"
    | "project"
    | "vehicle"
    | "employee"
    | "invoice"
    | "quote"
    | null;
  linkedEntityId?: string | null;
  tags?: string[];
  createdAt: string;
  /** Lokal stub — fil lagras separat i framtiden */
  storageKey?: string | null;
  origin?: DataOrigin;
  archivedAt?: string | null;
}

/** Moms/ROT-läge — ROT är privatperson + ansökan, inte samma sak som omvänd moms. */
export type CustomerInvoiceTaxMode =
  | "standard"
  | "reverse_charge"
  | "rot"
  | "rut";

export type RotApplicationStatus =
  | "ej_skickad"
  | "skickad"
  | "beviljad"
  | "avslagen";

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
  /** Omvänd skattskyldighet — vanlig vid byggtjänster mellan företag. */
  reverseCharge: boolean;
  /**
   * canonical läge. reverseCharge speglas från detta.
   * ROT = vanlig moms + ROT-ansökan (privatperson).
   */
  taxMode?: CustomerInvoiceTaxMode;
  /** Status för ROT-ansökan hos Skatteverket (bara när taxMode = rot). */
  rotApplicationStatus?: RotApplicationStatus | null;
  /**
   * Arbetskostnad exkl. moms som ROT kan sökas på.
   * null/undefined = hela amountExVat räknas som arbete.
   * Material ska inte ingå.
   */
  rotLaborExVat?: number | null;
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
  /** Totalt antal delbetalningar i planen (t.ex. 4). */
  installmentPlanCount?: number | null;
  /** Antal delbetalningar som redan är gjorda (t.ex. 1 → "1/4 betalda"). */
  installmentsPaid?: number | null;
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
  /** Timlön till den anställde (kostnad). */
  hourlyWage: number;
  /** Timpeng mot kund, exklusive moms (intäkt). */
  billableRateExVat: number;
  hoursWorked: number;
  archivedAt?: string | null;
}

export interface WorkLog {
  id: string;
  organizationId: string;
  date: string;
  customerId?: string | null;
  projectId?: string | null;
  employeeId?: string | null;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  billableHours: number;
  /** Timpeng för posten, exklusive moms. */
  hourlyRateExVat: number;
  mileageFee: number;
  workDescription: string;
  materials: string;
  /** Materialkostnad exklusive moms. */
  materialsCostExVat: number;
  /** Satt när posten hämtats till en kundfaktura — döljs vid ny hämtning. */
  customerInvoiceId?: string | null;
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

/** Strukturerad data för kommande jobb (så de går att redigera pålitligt). */
export interface UpcomingJobDetails {
  jobName: string;
  customerLabel?: string;
  projectDays?: number;
  hoursPerDay?: number;
  hoursPerWorker?: number;
  hourlyRate?: number;
  workers?: number;
  travel?: number;
  materials?: number;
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
  upcomingJob?: UpcomingJobDetails | null;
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

/** Bankkälla för CSV-import (fler banker läggs till som egna adaptrar). */
export type BankSource = "swedbank" | "unknown";

export type BankCategory =
  | "lon"
  | "skatt_moms"
  | "leverantor"
  | "kundinbetalning"
  | "drivmedel"
  | "finansiering"
  | "kreditkostnad"
  | "abonnemang"
  | "verktyg_digitalt"
  | "privat_fritid"
  | "utlagg"
  | "okant";

export type BankLinkEntity =
  | "customer_invoice"
  | "supplier_invoice"
  | "recurring_cost";

export interface BankTransaction {
  id: string;
  organizationId: string;
  /** Unik nyckel för dedupe vid ominport. */
  fingerprint: string;
  source: BankSource;
  bookedDate: string;
  transactionDate?: string | null;
  valueDate?: string | null;
  reference: string;
  text: string;
  amount: number;
  balance?: number | null;
  category: BankCategory;
  importedAt: string;
  /** Kopplad till faktura/skuld/återkommande kostnad efter matchning. */
  linkedEntityType?: BankLinkEntity | null;
  linkedEntityId?: string | null;
  /** Användaren hoppade över matchningsförslag. */
  matchIgnored?: boolean;
}

export interface AppData {
  organization: Organization;
  settings: OrganizationSettings;
  profile: Profile;
  customers: Customer[];
  suppliers: Supplier[];
  projects: Project[];
  quotes: Quote[];
  vehicles: Vehicle[];
  vehicleCosts: VehicleCost[];
  inventoryItems: InventoryItem[];
  documents: DocumentMeta[];
  customerInvoices: CustomerInvoice[];
  customerInvoicePayments: CustomerInvoicePayment[];
  supplierInvoices: SupplierInvoice[];
  supplierInvoicePayments: SupplierInvoicePayment[];
  employees: Employee[];
  workLogs: WorkLog[];
  recurringCosts: RecurringCost[];
  cashflowEvents: CashflowEvent[];
  taxReserves: TaxReserve[];
  taxAccountEntries: TaxAccountEntry[];
  vatEntries: VatEntry[];
  auditLogs: AuditLog[];
  bankTransactions: BankTransaction[];
}
