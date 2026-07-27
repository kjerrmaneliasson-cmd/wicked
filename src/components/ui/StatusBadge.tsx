export function StatusBadge({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: "neutral" | "ok" | "warn" | "danger";
}) {
  const tones = {
    neutral: "bg-surface-muted text-ink-muted border-border",
    ok: "bg-ok-soft text-ok border-ok/20",
    warn: "bg-warn-soft text-warn border-warn/20",
    danger: "bg-danger-soft text-danger border-danger/20",
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-1 text-xs font-medium ${tones[tone]}`}
      aria-label={`Status: ${label}`}
    >
      {label}
    </span>
  );
}

export function invoiceTone(
  status: string,
): "neutral" | "ok" | "warn" | "danger" {
  if (status === "betald") return "ok";
  if (status === "forfallen" || status === "bestridd") return "danger";
  if (status === "delbetald" || status === "skickad") return "warn";
  return "neutral";
}

export function priorityTone(
  priority: string,
): "neutral" | "ok" | "warn" | "danger" {
  if (priority === "kritisk") return "danger";
  if (priority === "hog") return "warn";
  if (priority === "lag") return "ok";
  return "neutral";
}
