import type {
  CartItemLowRotation,
  CartItemPromotion,
} from "@/types/ventas.types";

export type PricedCartLine = {
  originalPrice: number;
  discountAmount: number;
  quantity: number;
};

/** Line discount is already the full-line amount (list * qty * rate), never per-unit. */
export function lineTotal(item: PricedCartLine): number {
  const net = item.originalPrice * item.quantity - item.discountAmount;
  return net < 0 ? 0 : net;
}

export type UnitQuote = {
  originalPrice: number;
  discountAmount: number;
  finalPrice: number;
};

/**
 * Product-detail prices are a one-piece quote. List price stays per piece.
 * Discount and total are the line amounts (percent of list × quantity).
 * Zero pieces still shows one piece: the card is not $0 before a source is picked.
 */
export function extendUnitQuote(
  quote: UnitQuote,
  quantity: number,
): { originalPrice: number; discountAmount: number; total: number } {
  const pieces = quantity > 0 ? quantity : 1;
  return {
    originalPrice: quote.originalPrice,
    discountAmount: quote.discountAmount * pieces,
    total: quote.finalPrice * pieces,
  };
}

export function cartListSubtotal(items: PricedCartLine[]): number {
  return items.reduce((sum, item) => sum + item.originalPrice * item.quantity, 0);
}

export function cartLineDiscounts(items: PricedCartLine[]): number {
  return items.reduce((sum, item) => sum + item.discountAmount, 0);
}

export function merchandiseTotal(
  items: PricedCartLine[],
  specialDiscountAmount = 0,
): number {
  const net = items.reduce((sum, item) => sum + lineTotal(item), 0);
  return Math.max(0, net - specialDiscountAmount);
}

function roundCents(value: number): number {
  return Math.round(value * 100) / 100;
}

export type SpecialDiscountSelection = {
  saleItemId: number;
  quantity: number;
  allocatedAmount: number | null;
};

/** Per-line special discount. Empty map means a legacy whole-cart discount. */
export function approvedSpecialDiscount(input: {
  lines: Array<PricedCartLine & { saleItemId?: number }>;
  approvedDiscountPct: number | null;
  approvedDiscountAmount: number | null;
  items?: SpecialDiscountSelection[] | null;
}): { total: number; bySaleItemId: Record<number, number> } {
  const selections = input.items ?? [];
  if (selections.length === 0) {
    const net = input.lines.reduce((sum, line) => sum + lineTotal(line), 0);
    const total =
      input.approvedDiscountAmount ??
      roundCents(net * ((input.approvedDiscountPct ?? 0) / 100));
    return { total: roundCents(Math.max(0, total)), bySaleItemId: {} };
  }

  const bySaleItemId: Record<number, number> = {};
  for (const selection of selections) {
    const line = input.lines.find((row) => row.saleItemId === selection.saleItemId);
    if (!line || line.quantity <= 0) continue;
    const portion = lineTotal(line) * (selection.quantity / line.quantity);
    const amount =
      selection.allocatedAmount != null
        ? selection.allocatedAmount
        : input.approvedDiscountAmount != null
          ? 0
          : portion * ((input.approvedDiscountPct ?? 0) / 100);
    bySaleItemId[selection.saleItemId] = roundCents(Math.max(0, amount));
  }
  const total = roundCents(
    Object.values(bySaleItemId).reduce((sum, amount) => sum + amount, 0),
  );
  return { total, bySaleItemId };
}

export type PreviewPricedLine = {
  productId: number;
  originalPrice: number;
  discountAmount: number;
  totalAmount: number;
  promotionId?: number | null;
  promotions?: CartItemPromotion[];
  lowRotation?: CartItemLowRotation | null;
};

type PromotionFields = {
  selectedPromotionId?: number | null;
  promotionId?: number | null;
  promotions?: CartItemPromotion[];
  lowRotation?: CartItemLowRotation | null;
};

/**
 * Applies the promotion the seller picked, before the server quote comes back.
 * The first one is what the system picks alone, so it is stored as no choice.
 */
export function selectCartLinePromotion<
  T extends PricedCartLine & PromotionFields & { unitPrice: number },
>(item: T, promotionId: number): T {
  const promotions = item.promotions ?? [];
  const promotion = promotions.find((option) => option.id === promotionId);
  if (!promotion) return item;
  const priced = {
    ...item,
    discountAmount: roundCents(
      (item.lowRotation?.discountAmount ?? 0) + promotion.discountAmount,
    ),
  };
  return {
    ...priced,
    promotionId,
    selectedPromotionId: promotion === promotions[0] ? null : promotionId,
    unitPrice:
      item.quantity > 0
        ? lineTotal(priced) / item.quantity
        : item.originalPrice,
  };
}

export function patchCartLinePrices<
  T extends PricedCartLine &
    PromotionFields & { productId: number; unitPrice: number },
>(cart: T[], lines: PreviewPricedLine[]): T[] {
  const byProduct = new Map(lines.map((line) => [line.productId, line]));
  return cart.map((item) => {
    const priced = byProduct.get(item.productId);
    if (!priced) return item;
    return {
      ...item,
      originalPrice: priced.originalPrice,
      discountAmount: priced.discountAmount,
      unitPrice:
        item.quantity > 0
          ? priced.totalAmount / item.quantity
          : priced.originalPrice,
      ...(priced.promotions
        ? {
            promotions: priced.promotions,
            promotionId: priced.promotionId ?? null,
            lowRotation: priced.lowRotation ?? null,
          }
        : {}),
    };
  });
}
