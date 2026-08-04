"use client";

import { useEffect, useState } from "react";
import { PrimaryButton, SecondaryButton } from "@/components/ui/FormField";
import {
  HDH_DISMISS_KEY,
  HDH_FORETAG_URL,
  HDH_NAME,
  HDH_PITCH,
  HDH_POINTS,
  HDH_SHORT,
} from "@/lib/hdh";

type Variant = "banner" | "card" | "settings";

export function HdhPromo({
  variant = "banner",
  dismissible = false,
  className = "",
}: {
  variant?: Variant;
  /** Tillåt “Visa inte igen” (sparas lokalt). */
  dismissible?: boolean;
  className?: string;
}) {
  const [hidden, setHidden] = useState(!dismissible ? false : true);

  useEffect(() => {
    if (!dismissible) {
      setHidden(false);
      return;
    }
    try {
      setHidden(localStorage.getItem(HDH_DISMISS_KEY) === "1");
    } catch {
      setHidden(false);
    }
  }, [dismissible]);

  function dismiss() {
    try {
      localStorage.setItem(HDH_DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
    setHidden(true);
  }

  if (hidden) return null;

  const openHdh = () => {
    window.open(HDH_FORETAG_URL, "_blank", "noopener,noreferrer");
  };

  if (variant === "settings") {
    return (
      <div
        className={`max-w-full overflow-hidden rounded-[var(--radius)] border border-border bg-surface ${className}`}
      >
        <div className="relative h-36 w-full max-w-full overflow-hidden sm:h-40">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/hdh/foretag-hero.png"
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full max-w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#121514] via-[#121514]/55 to-transparent" />
          <div className="absolute bottom-3 left-4 right-4 flex items-end gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/hdh/logo-dark.svg"
              alt={HDH_NAME}
              className="h-8 w-auto max-w-[140px] object-contain drop-shadow"
            />
          </div>
        </div>
        <div className="space-y-3 p-4">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.14em] text-gold uppercase">
              Systerplattform · {HDH_SHORT}
            </p>
            <h3 className="mt-1 text-lg font-semibold text-ink">
              Få fler kunder via {HDH_NAME}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
              {HDH_PITCH}
            </p>
          </div>
          <ul className="grid gap-1.5 text-sm text-ink-muted sm:grid-cols-2">
            {HDH_POINTS.map((p) => (
              <li key={p} className="flex gap-2">
                <span className="text-gold" aria-hidden>
                  ·
                </span>
                <span>{p}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2 pt-1">
            <PrimaryButton type="button" onClick={openHdh}>
              Läs mer för företag
            </PrimaryButton>
          </div>
          <p className="text-xs text-ink-muted">
            Wicked Business är kontrollrummet. {HDH_SHORT} är där kunderna
            hittar dig. Synk mellan systemen kommer senare — frivilligt.
          </p>
        </div>
      </div>
    );
  }

  return (
    <section
      className={`relative max-w-full overflow-hidden rounded-2xl border border-white/12 bg-black/40 shadow-lg backdrop-blur-md ${className}`}
    >
      <div className="grid min-w-0 md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div className="relative min-h-[160px] min-w-0 overflow-hidden md:min-h-[220px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/hdh/foretag-hero.png"
            alt={`${HDH_NAME} — fler kunder till hantverksföretag`}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full max-w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/35 to-transparent md:via-black/25" />
          <div className="absolute bottom-4 left-4 right-4 md:bottom-5 md:left-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/hdh/logo-dark.svg"
              alt={HDH_NAME}
              className="h-9 w-auto max-w-[160px] object-contain drop-shadow-md sm:h-10"
            />
          </div>
        </div>

        <div className="flex min-w-0 flex-col justify-center px-4 py-5 sm:px-5 sm:py-6">
          <p className="text-[11px] font-semibold tracking-[0.16em] text-gold uppercase">
            Rekommenderas · {HDH_SHORT}
          </p>
          <h2 className="display mt-1.5 text-xl font-semibold tracking-tight text-ink sm:text-2xl">
            Hitta din hantverkare — i Wicked Business
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            {HDH_PITCH}
          </p>
          <ul className="mt-3 space-y-1 text-xs text-ink-muted sm:text-sm">
            {HDH_POINTS.slice(0, 3).map((p) => (
              <li key={p} className="flex gap-2">
                <span
                  className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-gold"
                  aria-hidden
                />
                {p}
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <PrimaryButton type="button" onClick={openHdh}>
              Öppna {HDH_SHORT} för företag
            </PrimaryButton>
            {dismissible ? (
              <SecondaryButton type="button" onClick={dismiss}>
                Dölj
              </SecondaryButton>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
