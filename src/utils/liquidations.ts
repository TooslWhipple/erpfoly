import type {
  LiquidationOrigin,
  LiquidationRule,
} from "@/types/liquidaciones.types";

export const AUTO_DISCONTINUE_LABEL =
  "Enviar automáticamente a liquidación si persiste sin ventas tras la promoción";

export const AUTO_DISCONTINUE_HELP =
  "Sin ventas al terminar el periodo, pasa a liquidación y ya no se pide al proveedor.";

export const AUTO_DISCONTINUE_UNAVAILABLE =
  "Solo para reglas de «Menor» con una promoción mayor a 0 %.";

/** Only "less" rules that apply a discount can send products to liquidation (FOLY-278). */
export function canAutoDiscontinue(
  rule: Pick<LiquidationRule, "operator" | "promotionPercent">,
): boolean {
  return rule.operator === "less" && rule.promotionPercent > 0;
}

const DATE_FORMAT = new Intl.DateTimeFormat("es-MX", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

/** e.g. "Automático · 20/11/2026 · Menos de 2 ventas en 30 días · tenía 20 %" */
export function describeLiquidationOrigin(
  origin: LiquidationOrigin | null,
): string | null {
  if (!origin) {
    return null;
  }
  const date = DATE_FORMAT.format(new Date(origin.date));
  if (!origin.automatic) {
    return `Manual · ${date}`;
  }
  return [
    "Automático",
    date,
    origin.rule,
    origin.promotionPercent != null ? `tenía ${origin.promotionPercent} %` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}
