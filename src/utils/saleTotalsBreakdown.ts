/** Prices, shipping and discounts already include it. Same rate the catalog uses. */
export const SALE_VAT_RATE = 0.16;

function roundCents(value: number): number {
  return Math.round(value * 100) / 100;
}

function withoutVat(amount: number): number {
  return roundCents(amount / (1 + SALE_VAT_RATE));
}

/**
 * Payment summary that adds up on screen, every line without VAT:
 * merchandise − discounts − points + shipping = net; net + VAT = total.
 * Merchandise is rebuilt from the others, so it absorbs the rounding cents.
 */
export function saleTotalsBreakdown(sale: {
  totalAmount: number;
  discountAmount: number;
  loyaltyPointsValue?: number;
  shippingAmount?: number;
}): {
  merchandise: number;
  discount: number;
  loyaltyPoints: number;
  shipping: number;
  net: number;
  vat: number;
} {
  const net = withoutVat(sale.totalAmount);
  const discount = withoutVat(sale.discountAmount);
  const loyaltyPoints = withoutVat(sale.loyaltyPointsValue ?? 0);
  const shipping = withoutVat(sale.shippingAmount ?? 0);
  return {
    merchandise: roundCents(net + discount + loyaltyPoints - shipping),
    discount,
    loyaltyPoints,
    shipping,
    net,
    vat: roundCents(sale.totalAmount - net),
  };
}
