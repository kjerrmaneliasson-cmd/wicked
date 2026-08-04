"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { VatViewProvider } from "@/components/vat/VatViewProvider";
import { VatViewToggle } from "@/components/vat/VatViewToggle";
import { useAppStore } from "@/data/store";
import { formatOrganizationNumber } from "@/lib/format";

type NavItem = { href: string; label: string };

const navGroups: { label: string; items: NavItem[] }[] = [
  {
    label: "Pengar",
    items: [
      { href: "/dashboard", label: "Översikt" },
      { href: "/overlevnad", label: "Överlevnad" },
      { href: "/fakturor", label: "Fakturor" },
      { href: "/skulder", label: "Skulder" },
      { href: "/bank", label: "Bank" },
      { href: "/moms", label: "Moms" },
      { href: "/revisor", label: "Till revisorn" },
      { href: "/kassaflode", label: "Kassaflöde" },
    ],
  },
  {
    label: "Jobb",
    items: [
      { href: "/kunder", label: "Kunder" },
      { href: "/projekt", label: "Projekt" },
      { href: "/offerter", label: "Offerter" },
      { href: "/byggdagbok", label: "Dagbok" },
    ],
  },
  {
    label: "Företag",
    items: [
      { href: "/anstallda", label: "Personal" },
      { href: "/fordon", label: "Fordon" },
      { href: "/lager", label: "Lager" },
      { href: "/dokument", label: "Dokument" },
      { href: "/import", label: "Import" },
      { href: "/simulering", label: "Simulering" },
      { href: "/installningar", label: "Inställningar" },
    ],
  },
];

const mobileNav = [
  { href: "/dashboard", label: "Översikt" },
  { href: "/fakturor", label: "Fakturor" },
  { href: "/skulder", label: "Skulder" },
  { href: "/mer", label: "Mer" },
];

/** Paths that light up the mobile “Mer” tab. */
const MER_ACTIVE_PATHS = [
  "/mer",
  "/overlevnad",
  "/kunder",
  "/projekt",
  "/offerter",
  "/fordon",
  "/lager",
  "/dokument",
  "/import",
  "/simulering",
  "/bank",
  "/moms",
  "/revisor",
  "/anstallda",
  "/kassaflode",
  "/byggdagbok",
  "/installningar",
];

function NavLink({
  href,
  label,
  active,
}: {
  href: string;
  label: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={`relative flex min-h-11 items-center rounded-xl px-3 py-2 text-sm font-medium transition ${
        active
          ? "bg-accent-soft text-gold"
          : "text-ink-muted hover:bg-surface-muted hover:text-ink"
      }`}
    >
      {active ? (
        <span className="absolute top-1/2 left-0 h-6 w-0.5 -translate-y-1/2 rounded-full bg-gold" />
      ) : null}
      {label}
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { ready, session, data, logout } = useAppStore();

  useEffect(() => {
    if (!ready) return;
    if (!session) {
      router.replace("/login");
      return;
    }
    if (!data.settings.onboardingCompleted && pathname !== "/onboarding") {
      router.replace("/onboarding");
    }
  }, [ready, session, data.settings.onboardingCompleted, pathname, router]);

  if (!ready || !session) {
    return (
      <div className="flex min-h-screen items-center justify-center text-ink-muted">
        Laddar…
      </div>
    );
  }

  return (
    <VatViewProvider>
      <div className="min-h-screen md:grid md:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="sticky top-0 z-30 hidden h-screen border-r border-border bg-bg/95 p-4 backdrop-blur-sm md:flex md:flex-col">
          <div className="mb-6 shrink-0 px-2">
            <div className="flex items-center gap-2.5">
              <span className="wicked-mark">W</span>
              <div>
                <p className="text-[11px] font-semibold tracking-[0.18em] text-gold uppercase">
                  Wicked Business
                </p>
                <p className="text-xs text-ink-muted">Kontrollrum</p>
              </div>
            </div>
            {data.organization.name ? (
              <p className="mt-4 rounded-xl border border-border bg-surface/40 px-3 py-2 text-xs leading-relaxed text-ink-muted">
                {data.organization.name}
                {data.organization.organizationNumber
                  ? ` · ${formatOrganizationNumber(data.organization.organizationNumber)}`
                  : ""}
              </p>
            ) : null}
            <div className="mt-3">
              <VatViewToggle />
            </div>
          </div>
          <nav className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain pr-1">
            {navGroups.map((group) => (
              <div key={group.label}>
                <p className="mb-1.5 px-3 text-[10px] font-semibold tracking-[0.16em] text-ink-muted/80 uppercase">
                  {group.label}
                </p>
                <div className="flex flex-col gap-0.5">
                  {group.items.map((item) => (
                    <NavLink
                      key={item.href}
                      href={item.href}
                      label={item.label}
                      active={pathname.startsWith(item.href)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </nav>
          <button
            type="button"
            onClick={() => {
              logout();
              router.push("/login");
            }}
            className="mt-3 shrink-0 min-h-11 rounded-[var(--radius)] border border-border bg-surface px-3 text-left text-sm font-medium text-ink-muted hover:bg-surface-muted hover:text-ink"
          >
            Logga ut
          </button>
        </aside>

        <div className="flex min-h-screen min-w-0 flex-col overflow-x-clip">
          <header className="border-b border-border bg-surface/70 px-4 py-3 md:hidden">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="display text-xl font-semibold">Wicked</p>
                {data.organization.name ? (
                  <p className="truncate text-xs text-ink-muted">
                    {data.organization.name}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => {
                  logout();
                  router.push("/login");
                }}
                className="min-h-11 rounded-md px-3 text-sm text-ink-muted"
              >
                Logga ut
              </button>
            </div>
            <div className="mt-2 flex justify-end">
              <VatViewToggle />
            </div>
          </header>

          <main className="min-w-0 flex-1 overflow-x-clip px-4 py-6 pb-28 md:px-8 md:pb-8">
            {children}
          </main>

          <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 px-2 py-2 backdrop-blur md:hidden">
            <div className="grid grid-cols-4 gap-1">
              {mobileNav.map((item) => {
                const active =
                  item.href === "/mer"
                    ? MER_ACTIVE_PATHS.some((p) => pathname.startsWith(p))
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex min-h-12 flex-col items-center justify-center rounded-[var(--radius)] text-xs font-medium ${
                      active ? "bg-accent-soft text-accent" : "text-ink-muted"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </nav>
        </div>
      </div>
    </VatViewProvider>
  );
}
