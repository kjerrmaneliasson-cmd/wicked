import { formatSek, formatSekExact } from "@/lib/format";

export function Money({
  amount,
  exact = false,
  size = "md",
  tone = "default",
  className = "",
}: {
  amount: number;
  exact?: boolean;
  size?: "sm" | "md" | "lg" | "xl";
  tone?: "default" | "ok" | "warn" | "danger" | "muted";
  className?: string;
}) {
  const sizeClass = {
    sm: "text-sm",
    md: "text-base",
    lg: "text-2xl",
    xl: "text-4xl md:text-5xl",
  }[size];

  const toneClass = {
    default: "text-ink",
    ok: "text-ok",
    warn: "text-warn",
    danger: "text-danger",
    muted: "text-ink-muted",
  }[tone];

  return (
    <span
      className={`tabular ${size === "xl" || size === "lg" ? "display" : ""} font-semibold ${sizeClass} ${toneClass} ${className}`}
    >
      {exact ? formatSekExact(amount) : formatSek(amount)}
    </span>
  );
}
