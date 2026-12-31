/**
 * Run: npx --yes tsx src/utils/saleTotalsBreakdown.test.ts
 */
import assert from "node:assert/strict";
import { saleTotalsBreakdown } from "./saleTotalsBreakdown";

// 1,200 list − 180 promotion, VAT included.
assert.deepEqual(
  saleTotalsBreakdown({ totalAmount: 1020, discountAmount: 180 }),
  {
    merchandise: 1034.48,
    discount: 155.17,
    loyaltyPoints: 0,
    shipping: 0,
    net: 879.31,
    vat: 140.69,
  },
);

// What the screen shows must add up to the cent, whatever the mix.
const cents = (value: number) => Math.round(value * 100);
for (const sale of [
  { totalAmount: 1170, discountAmount: 180, shippingAmount: 150 },
  { totalAmount: 970, discountAmount: 0, loyaltyPointsValue: 30 },
  {
    totalAmount: 1033.37,
    discountAmount: 99.99,
    loyaltyPointsValue: 0.2,
    shippingAmount: 133.33,
  },
]) {
  const t = saleTotalsBreakdown(sale);
  assert.equal(
    cents(t.merchandise) -
      cents(t.discount) -
      cents(t.loyaltyPoints) +
      cents(t.shipping),
    cents(t.net),
  );
  assert.equal(cents(t.net) + cents(t.vat), cents(sale.totalAmount));
}

console.log("saleTotalsBreakdown.test.ts: ok");
