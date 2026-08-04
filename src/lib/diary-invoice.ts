import type { AppData, WorkLog } from "@/types";
import { formatSek } from "@/lib/format";

export type DiaryProjectSummary = {
  projectId: string;
  projectName: string;
  customerId: string | null;
  customerName: string | null;
  logCount: number;
  billableHours: number;
  laborExVat: number;
  materialsExVat: number;
  mileageExVat: number;
  totalExVat: number;
  dateFrom: string;
  dateTo: string;
  /** Ofakturerade poster som ingår i summeringen. */
  workLogIds: string[];
};

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

function activeInvoicesByProject(data: AppData): Map<string, string> {
  /** projectId → senaste fakturadatum */
  const latest = new Map<string, string>();
  for (const inv of data.customerInvoices) {
    if (inv.archivedAt || inv.voidedAt || !inv.projectId) continue;
    const prev = latest.get(inv.projectId);
    if (!prev || inv.invoiceDate > prev) {
      latest.set(inv.projectId, inv.invoiceDate);
    }
  }
  return latest;
}

/** True om dagboksposten fortfarande kan faktureras. */
export function isWorkLogUnbilled(log: WorkLog, data: AppData): boolean {
  if (log.archivedAt || !log.projectId) return false;
  if (log.customerInvoiceId) {
    const inv = data.customerInvoices.find((i) => i.id === log.customerInvoiceId);
    // Aktiv faktura → redan hämtad. Arkiverad/makulerad → fri igen.
    if (inv && !inv.archivedAt && !inv.voidedAt) return false;
  }

  const project = data.projects.find((p) => p.id === log.projectId);
  if (!project || project.archivedAt) return false;
  if (project.status === "fakturerad") return false;

  // Äldre data utan koppling: poster t.o.m. senaste fakturadatum räknas som fakturerade.
  if (!log.customerInvoiceId) {
    const latestInvoiceDate = activeInvoicesByProject(data).get(log.projectId);
    if (latestInvoiceDate && log.date <= latestInvoiceDate) return false;
  }

  return true;
}

/** Projekt med ofakturerade dagboksposter, summerade exkl. moms. */
export function listDiaryProjectsForInvoice(
  data: AppData,
): DiaryProjectSummary[] {
  const unbilledLogs = data.workLogs.filter((l) => isWorkLogUnbilled(l, data));

  type Agg = {
    hours: number;
    labor: number;
    materials: number;
    mileage: number;
    count: number;
    dates: string[];
    workLogIds: string[];
    customerVotes: Map<string, number>;
  };

  const byProject = new Map<string, Agg>();

  for (const log of unbilledLogs) {
    const pid = log.projectId!;
    const current: Agg = byProject.get(pid) ?? {
      hours: 0,
      labor: 0,
      materials: 0,
      mileage: 0,
      count: 0,
      dates: [],
      workLogIds: [],
      customerVotes: new Map<string, number>(),
    };
    current.hours += log.billableHours || 0;
    current.labor += (log.billableHours || 0) * (log.hourlyRateExVat || 0);
    current.materials += log.materialsCostExVat || 0;
    current.mileage += log.mileageFee || 0;
    current.count += 1;
    current.dates.push(log.date);
    current.workLogIds.push(log.id);
    if (log.customerId) {
      current.customerVotes.set(
        log.customerId,
        (current.customerVotes.get(log.customerId) ?? 0) + 1,
      );
    }
    byProject.set(pid, current);
  }

  const summaries: DiaryProjectSummary[] = [];

  for (const [projectId, agg] of byProject) {
    const project = data.projects.find((p) => p.id === projectId);
    if (!project || project.archivedAt) continue;

    const votedCustomerId = [...agg.customerVotes.entries()].sort(
      (a, b) => b[1] - a[1],
    )[0]?.[0];
    const candidateId = project.customerId ?? votedCustomerId ?? null;
    const customer = candidateId
      ? data.customers.find((c) => c.id === candidateId)
      : null;
    const customerId = customer ? customer.id : null;

    const dates = agg.dates.slice().sort();
    summaries.push({
      projectId,
      projectName: project.name,
      customerId,
      customerName: customer?.name ?? null,
      logCount: agg.count,
      billableHours: round2(agg.hours),
      laborExVat: round2(agg.labor),
      materialsExVat: round2(agg.materials),
      mileageExVat: round2(agg.mileage),
      totalExVat: round2(agg.labor + agg.materials + agg.mileage),
      dateFrom: dates[0] ?? "",
      dateTo: dates[dates.length - 1] ?? "",
      workLogIds: agg.workLogIds,
    });
  }

  return summaries.sort((a, b) => b.totalExVat - a.totalExVat);
}

export function diarySummaryNotes(summary: DiaryProjectSummary): string {
  const parts = [
    `Hämtat från byggdagbok: ${summary.projectName}`,
    `${summary.billableHours.toLocaleString("sv-SE", { maximumFractionDigits: 1 })} fakturerbara timmar (${summary.logCount} ofakturerade poster)`,
    `Arbete ${formatSek(summary.laborExVat)} exkl. moms`,
    `Material ${formatSek(summary.materialsExVat)} exkl. moms`,
    `Bil ${formatSek(summary.mileageExVat)} exkl. moms`,
  ];
  if (summary.dateFrom && summary.dateTo) {
    parts.push(`Period ${summary.dateFrom} – ${summary.dateTo}`);
  }
  return parts.join("\n");
}

/**
 * Plocka ut arbetskostnad från dagboksanteckning:
 * "Arbete 2 240 kr exkl. moms"
 */
export function parseDiaryLaborExVatFromNotes(
  notes?: string | null,
): number | null {
  if (!notes) return null;
  const match = notes.match(/Arbete\s+([\d\s\u00a0]+(?:[.,]\d+)?)\s*kr/i);
  if (!match) return null;
  const value = Number(
    match[1].replace(/[\s\u00a0]/g, "").replace(",", "."),
  );
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 100) / 100;
}

export function parseDiaryMaterialsExVatFromNotes(
  notes?: string | null,
): number | null {
  if (!notes) return null;
  const match = notes.match(/Material\s+([\d\s\u00a0]+(?:[.,]\d+)?)\s*kr/i);
  if (!match) return null;
  const value = Number(
    match[1].replace(/[\s\u00a0]/g, "").replace(",", "."),
  );
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 100) / 100;
}
