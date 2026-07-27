import type {
  CashflowEventType,
  CashflowScenario,
  InvoiceStatus,
  Priority,
  SupplierInvoiceStatus,
} from "@/types";

export const invoiceStatusLabel: Record<InvoiceStatus, string> = {
  utkast: "Utkast",
  skickad: "Skickad",
  delbetald: "Delvis betald",
  betald: "Betald",
  forfallen: "Förfallen",
  bestridd: "Bestridd",
};

export const supplierStatusLabel: Record<SupplierInvoiceStatus, string> = {
  obeslutad: "Ej planerad",
  planerad: "Planerad",
  delbetald: "Delvis betald",
  betald: "Betald",
  forfallen: "Förfallen",
  arkiverad: "Arkiverad",
};

export const priorityLabel: Record<Priority, string> = {
  kritisk: "Kritisk",
  hog: "Hög",
  normal: "Normal",
  lag: "Låg",
};

export const cashflowTypeLabel: Record<CashflowEventType, string> = {
  kundbetalning: "Kundbetalning",
  lon: "Lön",
  skatt: "Skatt",
  leverantor: "Leverantör",
  avbetalning: "Avbetalning",
  fast_kostnad: "Fast kostnad",
  manuell: "Övrigt",
};

export const scenarioLabel: Record<CashflowScenario, string> = {
  forsiktigt: "Försiktigt",
  forvantat: "Förväntat",
  optimistiskt: "Optimistiskt",
};

export const FORECAST_DISCLAIMER =
  "Uppskattning / prognos — inte ett bokföringsbesked.";
