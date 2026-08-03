import { z } from "zod";

export const invoiceScanKindSchema = z.enum(["customer", "supplier"]);
export type InvoiceScanKind = z.infer<typeof invoiceScanKindSchema>;

export const invoiceScanResultSchema = z.object({
  customerName: z.string().nullable(),
  supplierName: z.string().nullable(),
  projectName: z.string().nullable(),
  invoiceNumber: z.string().nullable(),
  invoiceDate: z.string().nullable(),
  dueDate: z.string().nullable(),
  amountExVat: z.number().nullable(),
  amountIncVat: z.number().nullable(),
  vatAmount: z.number().nullable(),
  notes: z.string().nullable(),
  missingFields: z.array(z.string()),
  warnings: z.array(z.string()),
  confidence: z.enum(["high", "medium", "low"]),
});

export type InvoiceScanResult = z.infer<typeof invoiceScanResultSchema>;

export const FIELD_LABELS_SV: Record<string, string> = {
  customerName: "Kund",
  supplierName: "Leverantör",
  projectName: "Projekt",
  invoiceNumber: "Fakturanummer",
  invoiceDate: "Fakturadatum",
  dueDate: "Förfallodatum",
  amountExVat: "Belopp exklusive moms",
  amountIncVat: "Belopp inklusive moms",
  vatAmount: "Moms",
  notes: "Anteckningar",
};

export function labelFields(fields: string[]): string[] {
  return fields.map((f) => FIELD_LABELS_SV[f] ?? f);
}
