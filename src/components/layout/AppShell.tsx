"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAppStore } from "@/data/store";

const mainNav = [
  { href: "/dashboard", label: "Översikt" },
  { href: "/fakturor", label: "Fakturor" },
  { href: "/skulder", label: "Skulder" },
  { href: "/moms", label: "Moms" },
  { href: "/anstallda", label: "Personal" },
  { href: "/kassaflode", label: "Kassaflöde" },
  { href: "/byggdagbok", label: "Dagbok" },
  { href: "/installningar", label: "Inställningar" },
];

const mobileNav = [
  { href: "/dashboard", label: "Översikt" },
  { href: "/fakturor", label: "Fakturor" },
  { href: "/skulder", label: "Skulder" },
  { href: "/mer", label: "Mer" },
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
      className={`flex min-h-11 items-center rounded-[var(--radius)] px-3 py-2 text-sm font-medium transition ${
        active
          ? "bg-accent text-white"
          : "text-ink-muted hover:bg-surface-muted hover:text-ink"
      }`}
    >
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
    <div className="min-h-screen md:grid md:grid-cols-[240px_1fr]">
      <aside className="hidden border-r border-border bg-surface/80 p-4 md:flex md:flex-col">
        <div className="mb-8 px-2">
          <p className="display text-2xl font-semibold text-ink">Elja</p>
          <p className="text-sm text-ink-muted">Ekonomipilot</p>
          <p className="mt-3 text-xs leading-relaxed text-ink-muted">
            {data.organization.name}
          </p>
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {mainNav.map((item) => (
            <NavLink
              key={item.href}
              href={item.href}
              label={item.label}
              active={pathname.startsWith(item.href)}
            />
          ))}
        </nav>
        <button
          type="button"
          onClick={() => {
            logout();
            router.push("/login");
          }}
          className="mt-4 min-h-11 rounded-[var(--radius)] px-3 text-left text-sm text-ink-muted hover:bg-surface-muted"
        >
          Logga ut
        </button>
      </aside>

      <div className="flex min-h-screen flex-col">
        <header className="flex items-center justify-between border-b border-border bg-surface/70 px-4 py-3 md:hidden">
          <div>
            <p className="display text-xl font-semibold">Elja</p>
            <p className="text-xs text-ink-muted">{data.organization.name}</p>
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
        </header>

        <main className="flex-1 px-4 py-6 pb-28 md:px-8 md:pb-8">{children}</main>

        <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 px-2 py-2 backdrop-blur md:hidden">
          <div className="grid grid-cols-4 gap-1">
            {mobileNav.map((item) => {
              const active =
                item.href === "/mer"
                  ? ["/moms", "/anstallda", "/kassaflode", "/byggdagbok", "/installningar", "/mer"].some(
                      (p) => pathname.startsWith(p),
                    )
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
  );
}
