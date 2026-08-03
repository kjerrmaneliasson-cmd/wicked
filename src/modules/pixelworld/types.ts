export interface PixelWorldSnapshot {
  companyName: string;
  vehicleCount: number;
  employeeCount: number;
  hasOffice: boolean;
  hasWorkshop: boolean;
  hasWarehouse: boolean;
  /** Simulering — tillfälliga extras */
  previewExtraVehicles?: number;
  previewExtraEmployees?: number;
}

export type PixelHotspot =
  | "vehicles"
  | "employees"
  | "office"
  | "workshop"
  | "warehouse";
