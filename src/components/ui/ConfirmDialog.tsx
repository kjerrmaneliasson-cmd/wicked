"use client";

import { PrimaryButton, SecondaryButton } from "@/components/ui/FormField";
import { useBodyScrollLock } from "@/lib/use-body-scroll-lock";

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Bekräfta",
  onConfirm,
  onCancel,
  danger = false,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  danger?: boolean;
}) {
  useBodyScrollLock(open);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center overflow-hidden overscroll-none bg-ink/40 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
    >
      <div className="w-full max-w-md rounded-[var(--radius)] border border-border bg-surface p-5 shadow-[var(--shadow)]">
        <h2 id="confirm-title" className="display text-xl font-semibold text-ink">
          {title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">{description}</p>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <SecondaryButton type="button" onClick={onCancel}>
            Avbryt
          </SecondaryButton>
          <PrimaryButton
            type="button"
            onClick={onConfirm}
            className={danger ? "bg-danger" : ""}
          >
            {confirmLabel}
          </PrimaryButton>
        </div>
      </div>
    </div>
  );
}
