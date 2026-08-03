export { PixelWorldCanvas } from "./PixelWorldCanvas";
export { LivingYardScene } from "./LivingYardScene";
export { PIXEL_MANIFEST, PIXEL_ASSETS_READY } from "./manifest";
export { probePixelAssets, loadWorldTextures } from "./WorldRenderer";
export type { PixelHotspot, PixelWorldSnapshot } from "./types";

export function snapshotFromApp(data: {
  organization: {
    name: string;
    hasOffice?: boolean;
    hasWorkshop?: boolean;
    hasWarehouse?: boolean;
  };
  vehicles?: { status: string; archivedAt?: string | null }[];
  employees: { archivedAt?: string | null }[];
}): import("./types").PixelWorldSnapshot {
  return {
    companyName: data.organization.name,
    vehicleCount: (data.vehicles ?? []).filter(
      (v) => !v.archivedAt && v.status === "aktiv",
    ).length,
    employeeCount: data.employees.filter((e) => !e.archivedAt).length,
    hasOffice: data.organization.hasOffice ?? true,
    hasWorkshop: Boolean(data.organization.hasWorkshop),
    hasWarehouse: Boolean(data.organization.hasWarehouse),
  };
}
