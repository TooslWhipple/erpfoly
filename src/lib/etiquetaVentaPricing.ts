import type { EtiquetaVentaPromotionOption } from "@/services/labels.service";

/** Same default the label PDF uses when no credit promotion applies. */
export const DEFAULT_LABEL_CREDIT_TERM_MONTHS = 24;
export const DEFAULT_LABEL_DOWN_PAYMENT_PERCENT = 10;

export function roundMoney(amount: number): number {
  const safe = Number.isFinite(amount) ? amount : 0;
  return Math.round(safe * 100) / 100;
}

export function computePromotionalPrice(
  basePrice: number,
  discountRatePercent: number,
): number {
  const clamped = Math.min(100, Math.max(0, discountRatePercent));
  return roundMoney(basePrice * (1 - clamped / 100));
}

export function partitionPromotions(
  promotions: EtiquetaVentaPromotionOption[],
): {
  credit: EtiquetaVentaPromotionOption[];
  contado: EtiquetaVentaPromotionOption[];
} {
  return {
    credit: promotions.filter((promo) =>
      promo.purchaseTypeCodes.includes("CREDITO"),
    ),
    contado: promotions.filter((promo) =>
      promo.purchaseTypeCodes.includes("CONTADO"),
    ),
  };
}

/** Unique promotion is applied automatically; two or more need an explicit choice. */
export function autoSelectedPromotionId(
  promotions: EtiquetaVentaPromotionOption[],
): number | null {
  return promotions.length === 1 ? promotions[0].promotionId : null;
}

export function resolveLabelAdvancePercent(
  creditPromo: EtiquetaVentaPromotionOption | null,
): number {
  if (!creditPromo) return DEFAULT_LABEL_DOWN_PAYMENT_PERCENT;
  if (
    Number.isFinite(creditPromo.minDownPaymentPercent) &&
    creditPromo.minDownPaymentPercent > 0
  ) {
    return creditPromo.minDownPaymentPercent;
  }
  if (creditPromo.advanceRate > 0) return creditPromo.advanceRate;
  return DEFAULT_LABEL_DOWN_PAYMENT_PERCENT;
}

export function resolvePrintedCreditMonths(
  creditPromo: EtiquetaVentaPromotionOption | null,
): number {
  if (creditPromo?.printedCreditMonths && creditPromo.printedCreditMonths > 0) {
    return creditPromo.printedCreditMonths;
  }
  const months = (creditPromo?.creditTermMonths ?? []).filter(
    (value) => Number.isFinite(value) && value > 0,
  );
  if (months.length === 0) return DEFAULT_LABEL_CREDIT_TERM_MONTHS;
  return Math.max(...months);
}

export interface EtiquetaVentaPreview {
  listPrice: number;
  cashPrice: number;
  discountRate: number;
  discountAmount: number;
  advanceRate: number;
  printedMonths: number;
  downPaymentAmount: number;
  installmentAmount: number;
  validityLabel: string | null;
}

function formatValidityDate(ymd: string): string {
  const [year, month, day] = ymd.split("-");
  return `${day}/${month}/${year}`;
}

function latestEndDate(
  promotions: Array<EtiquetaVentaPromotionOption | null>,
): string | null {
  const dates = promotions
    .map((promo) => promo?.endDate ?? null)
    .filter((value): value is string => !!value)
    .sort();
  return dates.length > 0 ? dates[dates.length - 1] : null;
}

export function computePreview(
  shelfListPrice: number,
  selectedCredit: EtiquetaVentaPromotionOption | null,
  selectedContado: EtiquetaVentaPromotionOption | null,
): EtiquetaVentaPreview {
  const listPrice = roundMoney(Math.max(0, shelfListPrice));
  const discountRate = selectedContado?.discountRate ?? 0;
  const cashPrice = selectedContado
    ? computePromotionalPrice(listPrice, discountRate)
    : listPrice;
  const advanceRate = resolveLabelAdvancePercent(selectedCredit);
  const printedMonths = resolvePrintedCreditMonths(selectedCredit);
  const downPaymentAmount = roundMoney(listPrice * (advanceRate / 100));
  const installmentAmount = roundMoney(
    (listPrice - downPaymentAmount) / Math.max(1, printedMonths),
  );
  const latest = latestEndDate([selectedCredit, selectedContado]);

  return {
    listPrice,
    cashPrice,
    discountRate,
    discountAmount: Math.max(0, roundMoney(listPrice - cashPrice)),
    advanceRate,
    printedMonths,
    downPaymentAmount,
    installmentAmount,
    validityLabel: latest ? `Vigencia al ${formatValidityDate(latest)}` : null,
  };
}
