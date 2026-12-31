/** Prices, shipping and discounts already include it. Same rate the catalog uses. */
export const SALE_VAT_RATE = 0.16;

function roundCents(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Payment summary that adds up on screen. `sale.subtotal` comes net of
 * promotions, so the list amount is rebuilt from the total:
 * merchandise − discounts − points + shipping = total = net + VAT.
 */
export function saleTotalsBreakdown(sale: {
  totalAmount: number;
  discountAmount: number;
  loyaltyPointsValue?: number;
  shippingAmount?: number;
}): { merchandise: number; shipping: number; net: number; vat: number } {
  const shipping = sale.shippingAmount ?? 0;
  const net = roundCents(sale.totalAmount / (1 + SALE_VAT_RATE));
  return {
    merchandise: roundCents(
      sale.totalAmount +
        sale.discountAmount +
        (sale.loyaltyPointsValue ?? 0) -
        shipping,
    ),
    shipping,
    net,
    vat: roundCents(sale.totalAmount - net),
  };
}
