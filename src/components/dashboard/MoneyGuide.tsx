import Link from "next/link";
import { Money } from "@/components/ui/Money";
import { formatSek } from "@/lib/format";

/**
 * Kort förklaring av de tre pengabegreppen — alltid synlig på översikten.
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
  return (
    <section className="rounded-2xl border border-white/12 bg-black/35 px-4 py-4 shadow-lg backdrop-blur-md sm:px-5">
      <p className="text-sm font-semibold text-ink">Vad betyder siffrorna?</p>
      <p className="mt-1 text-xs text-ink-muted">
        Tre olika mått — blanda inte ihop dem.
      </p>
      <dl className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border/70 bg-black/20 px-3 py-3">
          <dt className="text-xs font-medium text-ink-muted">Fria pengar</dt>
          <dd className="mt-1">
            <Money amount={freeMoney} size="md" tone={freeTone} />
          </dd>
          <dd className="mt-1.5 text-xs leading-relaxed text-ink-muted">
            Kontosaldo efter moms, personalreserver och leverantörsskuld. Utan
            outnyttjad kredit.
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
    </section>
  );
}
