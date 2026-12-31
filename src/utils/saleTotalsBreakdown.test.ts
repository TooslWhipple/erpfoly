/**
 * Run: npx --yes tsx src/utils/saleTotalsBreakdown.test.ts
 */
import assert from "node:assert/strict";
import { saleTotalsBreakdown } from "./saleTotalsBreakdown";

// 1,200 list − 180 promotion + 150 shipping.
assert.deepEqual(
  saleTotalsBreakdown({
    totalAmount: 1170,
    discountAmount: 180,
    loyaltyPointsValue: 0,
    shippingAmount: 150,
  }),
  { merchandise: 1200, shipping: 150, net: 1008.62, vat: 161.38 },
);

const withPoints = saleTotalsBreakdown({
  totalAmount: 970,
  discountAmount: 0,
  loyaltyPointsValue: 30,
});
assert.equal(withPoints.merchandise, 1000);
assert.equal(withPoints.net + withPoints.vat, 970);

console.log("saleTotalsBreakdown.test.ts: ok");
