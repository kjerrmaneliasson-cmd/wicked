"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SecondaryButton } from "@/components/ui/FormField";
import { useAppStore } from "@/data/store";
import {
  dismissBankCsvReminderUntilNextFriday,
  getBankCsvReminder,
  isBankCsvReminderDismissed,
} from "@/lib/bank/reminder";
import { formatDateSv } from "@/lib/format";

export function BankCsvReminderBanner({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { data } = useAppStore();
  const [visible, setVisible] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [priority, setPriority] = useState<"high" | "medium">("high");
  const [lastLabel, setLastLabel] = useState<string | null>(null);

  useEffect(() => {
    const reminder = getBankCsvReminder(data.bankTransactions ?? []);
    if (!reminder.show || isBankCsvReminderDismissed()) {
      setVisible(false);
      return;
    }
    setVisible(true);
    setTitle(reminder.title);
    setBody(reminder.body);
    setPriority(reminder.priority);
    setLastLabel(
      reminder.lastImportAt
        ? formatDateSv(reminder.lastImportAt.toISOString().slice(0, 10))
        : null,
    );
  }, [data.bankTransactions]);

  if (!visible) return null;

  const boxClass =
    priority === "high"
      ? "border-warn/40 bg-warn-soft"
      : "border-border bg-surface-muted/50";

  return (
    <div
      className={`rounded-[var(--radius)] border px-4 py-3 ${boxClass} ${compact ? "" : "mb-4"}`}
      role="status"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink">{title}</p>
          <p className="mt-1 text-sm text-ink-muted">{body}</p>
          {lastLabel ? (
            <p className="mt-1 text-xs text-ink-muted">
              Senaste import: {lastLabel}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Link
            href="/bank"
            className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius)] bg-accent px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
          >
            Ladda upp CSV
          </Link>
          <SecondaryButton
            type="button"
            onClick={() => {
              dismissBankCsvReminderUntilNextFriday();
              setVisible(false);
            }}
          >
            Påminn nästa fredag
          </SecondaryButton>
        </div>
      </div>
    </div>
  );
}
