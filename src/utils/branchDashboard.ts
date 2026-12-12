/** Days from which a slow product shows as "120+ días". */
export const SLOW_DAYS_CAP = 120;
/** Days from which a slow product is marked in red instead of orange. */
export const SLOW_DAYS_CRITICAL = 90;

const MONEY = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  maximumFractionDigits: 0,
});

/** "$1,240,000" */
export function formatMoney(value: number): string {
  return MONEY.format(value);
}

function trimDecimal(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/** "$3.2M", "$520k", "$950" for tight spaces. */
export function formatMoneyCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    return `$${trimDecimal(value / 1_000_000)}M`;
  }
  if (abs >= 1_000) {
    return `$${trimDecimal(value / 1_000)}k`;
  }
  return formatMoney(value);
}

/** "+15.4 %" / "-3 %" */
export function formatChange(percent: number): string {
  const sign = percent > 0 ? "+" : "";
  return `${sign}${percent.toLocaleString("es-MX", { maximumFractionDigits: 1 })} %`;
}

/** Up to two initials for an avatar: "Marco Antonio" → "MA". */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

/** "120+ días", "95 días", "1 día" or "Sin ventas" when never sold here. */
export function formatDaysWithoutSale(days: number | null): string {
  if (days == null) {
    return "Sin ventas";
  }
  if (days >= SLOW_DAYS_CAP) {
    return `${SLOW_DAYS_CAP}+ días`;
  }
  return days === 1 ? "1 día" : `${days} días`;
}

/** Never sold or past the critical mark is red; anything else, orange. */
export function slowDaysTone(days: number | null): "error" | "pending" {
  return days == null || days >= SLOW_DAYS_CRITICAL ? "error" : "pending";
}

const MONTHS = [
  "ene", "feb", "mar", "abr", "may", "jun",
  "jul", "ago", "sep", "oct", "nov", "dic",
];

/** "2026-10-01" → "01 oct" (date-only, no timezone shift). */
export function formatShortDate(ymd: string): string {
  const [, month, day] = ymd.split("-");
  return `${day} ${MONTHS[Number(month) - 1] ?? ""}`;
}

/** "vs mes ant." when compared with the same days of last month. */
export function comparisonLabel(kind: "previous_month" | "previous_period"): string {
  return kind === "previous_month" ? "vs mes ant." : "vs periodo ant.";
}

/** Chip color of a seller's performance badge. */
export function performanceChipVariant(
  level: "outstanding" | "good" | "regular" | "low" | "no_goal",
): "success" | "info" | "pending" | "error" | "default" {
  switch (level) {
    case "outstanding":
      return "success";
    case "good":
      return "info";
    case "regular":
      return "pending";
    case "low":
      return "error";
    default:
      return "default";
  }
}

/** Text tone of the margin status line. */
export function marginStatusTone(
  level: "optimal" | "in_range" | "below",
): "success" | "error" | "secondary" {
  if (level === "optimal") return "success";
  if (level === "below") return "error";
  return "secondary";
}
