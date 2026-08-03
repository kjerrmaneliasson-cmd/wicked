import { Money } from "@/components/ui/Money";
import { formatSek } from "@/lib/format";

export function CreditFacilityCard({
  creditLimit,
  creditAvailable,
  creditUsed,
}: {
  creditLimit: number;
  creditAvailable: number;
  creditUsed: number;
}) {
  const usedPct =
    creditLimit > 0 ? Math.min(100, (creditUsed / creditLimit) * 100) : 0;
  const availPct =
    creditLimit > 0 ? Math.min(100, (creditAvailable / creditLimit) * 100) : 0;

  const barTone =
    availPct < 15 ? "bg-danger" : availPct < 35 ? "bg-warn" : "bg-accent";

  return (
    <section className="rounded-[var(--radius)] border border-border bg-surface p-5 md:p-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="display text-xl font-semibold text-ink md:text-2xl">
            Byggkredit
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Lånade pengar — inte samma sak som fria pengar.
          </p>
        </div>
        <p className="text-sm text-ink-muted">
          Limit <span className="font-semibold text-ink">{formatSek(creditLimit)}</span>
        </p>
      </div>

      <div
        className="mt-5 h-3 overflow-hidden rounded-full bg-surface-muted"
        role="img"
        aria-label={`Utnyttjat ${Math.round(usedPct)} procent av krediten`}
      >
        <div
          className={`h-full rounded-full transition-all ${barTone}`}
          style={{ width: `${usedPct}%` }}
        />
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-[var(--radius)] border border-border bg-surface-muted/50 px-4 py-3">
          <p className="text-sm text-ink-muted">Kvar att utnyttja</p>
          <div className="mt-1">
            <Money
              amount={creditAvailable}
              size="lg"
              tone={creditAvailable < creditLimit * 0.2 ? "warn" : "ok"}
            />
          </div>
        </div>
        <div className="rounded-[var(--radius)] border border-border bg-surface-muted/50 px-4 py-3">
          <p className="text-sm text-ink-muted">Redan utnyttjat</p>
          <div className="mt-1">
            <Money amount={creditUsed} size="lg" tone="warn" />
          </div>
        </div>
        <div className="rounded-[var(--radius)] border border-border bg-surface-muted/50 px-4 py-3">
          <p className="text-sm text-ink-muted">Total limit</p>
          <div className="mt-1">
            <Money amount={creditLimit} size="lg" />
          </div>
        </div>
      </div>
    </section>
  );
}
