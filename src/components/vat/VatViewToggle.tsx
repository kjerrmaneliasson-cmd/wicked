"use client";

import { useVatView } from "@/components/vat/VatViewProvider";

export function VatViewToggle({ className = "" }: { className?: string }) {
  const { vatView, setVatView } = useVatView();

  return (
    <div
      className={`inline-flex items-center gap-1.5 text-[11px] leading-none text-ink-muted ${className}`}
      role="group"
      aria-label="Visa belopp med eller utan moms"
    >
      <span className="opacity-70">Moms</span>
      <span className="opacity-40" aria-hidden>
        ·
      </span>
      <button
        type="button"
        onClick={() => setVatView("ex")}
        className={`rounded px-1 py-0.5 transition ${
          vatView === "ex"
            ? "text-ink/90"
            : "opacity-55 hover:opacity-90"
        }`}
        aria-pressed={vatView === "ex"}
      >
        exkl
      </button>
      <span className="opacity-30" aria-hidden>
        /
      </span>
      <button
        type="button"
        onClick={() => setVatView("inc")}
        className={`rounded px-1 py-0.5 transition ${
          vatView === "inc"
            ? "text-ink/90"
            : "opacity-55 hover:opacity-90"
        }`}
        aria-pressed={vatView === "inc"}
      >
        inkl
      </button>
    </div>
  );
}
