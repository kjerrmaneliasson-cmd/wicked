"use client";

import Link from "next/link";
import { useState } from "react";
import { Money } from "@/components/ui/Money";
import { formatSek } from "@/lib/format";

/**
 * Förklaring av fria pengar / handlingsutrymme / prognos.
 * Ihopfälld som standard — öppnas när man trycker.
 */
export function MoneyGuide({
  freeMoney,
  roomToAct,
  forecastNow,
  hasCreditFacility,
  freeTone,
  roomTone,
}: {
  freeMoney: number;
  roomToAct: number;
  forecastNow: number;
  hasCreditFacility: boolean;
  freeTone: "ok" | "warn" | "danger" | "default";
  roomTone: "ok" | "warn" | "danger" | "default";
}) {
  const [open, setOpen] = useState(false);

  return (
    <section className="rounded-2xl border border-white/12 bg-black/35 shadow-lg backdrop-blur-md">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left sm:px-5"
      >
        <span>
          <span className="block text-sm font-semibold text-ink">
            Vad betyder siffrorna?
          </span>
          <span className="mt-0.5 block text-xs text-ink-muted">
            Fria pengar · handlingsutrymme · prognos
          </span>
        </span>
        <span className="shrink-0 text-xs font-medium text-gold">
          {open ? "Dölj" : "Visa"}
        </span>
      </button>

      {open ? (
        <div className="border-t border-white/10 px-4 pb-4 pt-3 sm:px-5 sm:pb-5">
          <p className="mb-3 text-xs text-ink-muted">
            Tre olika mått — blanda inte ihop dem.
          </p>
          <dl className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-border/70 bg-black/20 px-3 py-3">
              <dt className="text-xs font-medium text-ink-muted">Fria pengar</dt>
              <dd className="mt-1">
                <Money amount={freeMoney} size="md" tone={freeTone} />
              </dd>
              <dd className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                Kontosaldo efter moms, nettolön, AG/skatt/semester och
                leverantörsskuld. Utan outnyttjad kredit.
              </dd>
            </div>
            <div className="rounded-xl border border-border/70 bg-black/20 px-3 py-3">
              <dt className="text-xs font-medium text-ink-muted">
                Handlingsutrymme
              </dt>
              <dd className="mt-1">
                {hasCreditFacility ? (
                  <Money amount={roomToAct} size="md" tone={roomTone} />
                ) : (
                  <span className="text-sm text-ink-muted">= fria pengar</span>
                )}
              </dd>
              <dd className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                {hasCreditFacility
                  ? "Fria pengar + kvarvarande byggkredit. Vad du kan agera med om det kniper."
                  : "Utan kredit är handlingsutrymme samma sak som fria pengar."}
              </dd>
            </div>
            <div className="rounded-xl border border-border/70 bg-black/20 px-3 py-3">
              <dt className="text-xs font-medium text-ink-muted">
                Likviditetsprognos (nu)
              </dt>
              <dd className="mt-1 tabular text-lg font-semibold text-ink">
                {formatSek(forecastNow)}
              </dd>
              <dd className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                Bank + kredit ± kommande flöden. Se staplarna nedan eller{" "}
                <Link href="/kassaflode" className="text-gold hover:underline">
                  kassaflöde
                </Link>
                .
              </dd>
            </div>
          </dl>
        </div>
      ) : null}
    </section>
  );
}
