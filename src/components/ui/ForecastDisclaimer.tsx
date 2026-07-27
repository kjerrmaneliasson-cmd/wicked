"use client";

import { useState } from "react";
import { FORECAST_DISCLAIMER } from "@/lib/copy";

export function ForecastDisclaimer({
  details = [
    "Banksaldo minus moms, personalavgifter, semester och förfallna/reserverade skulder.",
    "Siffran hjälper dig styra — den ersätter inte bokföring eller deklaration.",
  ],
}: {
  details?: string[];
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-[var(--radius)] border border-border bg-surface-muted/80 px-4 py-3 text-sm text-ink-muted">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium text-ink">{FORECAST_DISCLAIMER}</p>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="min-h-11 rounded-md px-3 py-2 text-accent underline-offset-2 hover:underline"
          aria-expanded={open}
        >
          {open ? "Dölj förklaring" : "Hur räknas detta?"}
        </button>
      </div>
      {open ? (
        <ul className="mt-3 list-disc space-y-1 pl-5">
          {details.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
