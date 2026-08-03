/** Rollbaserad behörighet (SRS kap 8). */
export type UserRole =
  | "owner"
  | "admin"
  | "finance"
  | "project_manager"
  | "employee"
  | "readonly";

export const ROLE_LABELS_SV: Record<UserRole, string> = {
  owner: "Företagsägare",
  admin: "Administratör",
  finance: "Ekonomi",
  project_manager: "Projektledare",
  employee: "Medarbetare",
  readonly: "Läsbehörighet",
};

export type Permission =
  | "settings.manage"
  | "users.manage"
  | "finance.view"
  | "finance.manage"
  | "projects.view"
  | "projects.manage"
  | "customers.manage"
  | "import.run"
  | "integrations.manage";

const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  owner: [
    "settings.manage",
    "users.manage",
    "finance.view",
    "finance.manage",
    "projects.view",
    "projects.manage",
    "customers.manage",
    "import.run",
    "integrations.manage",
  ],
  admin: [
    "settings.manage",
    "users.manage",
    "finance.view",
    "finance.manage",
    "projects.view",
    "projects.manage",
    "customers.manage",
    "import.run",
    "integrations.manage",
  ],
  finance: ["finance.view", "finance.manage", "customers.manage", "import.run"],
  project_manager: [
    "projects.view",
    "projects.manage",
    "customers.manage",
    "finance.view",
  ],
  employee: ["projects.view", "finance.view"],
  readonly: ["projects.view", "finance.view"],
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function parseRole(value: unknown): UserRole {
  if (
    value === "owner" ||
    value === "admin" ||
    value === "finance" ||
    value === "project_manager" ||
    value === "employee" ||
    value === "readonly"
  ) {
    return value;
  }
  return "owner";
}
