/**
 * Cart line math: discountAmount is the full line, not per unit.
 * Run: npx --yes tsx src/utils/saleCartPricing.test.ts
 */
import assert from "node:assert/strict";
import type { CartItem } from "@/types/ventas.types";
import {
  cartLineDiscounts,
  cartListSubtotal,
  approvedSpecialDiscount,
  extendUnitQuote,
  lineTotal,
  merchandiseTotal,
  patchCartLinePrices,
  selectCartLinePromotion,
} from "./saleCartPricing";

const line = { originalPrice: 15500, discountAmount: 2325, quantity: 1 };
assert.equal(lineTotal(line), 13175);
assert.equal(cartListSubtotal([line]), 15500);
assert.equal(cartLineDiscounts([line]), 2325);
assert.equal(merchandiseTotal([line]), 13175);

const two = { originalPrice: 1000, discountAmount: 300, quantity: 2 };
assert.equal(lineTotal(two), 1700);

const unit = { originalPrice: 999, discountAmount: 0, finalPrice: 999 };
assert.deepEqual(extendUnitQuote(unit, 0), {
  originalPrice: 999,
  discountAmount: 0,
  total: 999,
});
assert.deepEqual(extendUnitQuote(unit, 2), {
  originalPrice: 999,
  discountAmount: 0,
  total: 1998,
});
assert.deepEqual(
  extendUnitQuote({ originalPrice: 1000, discountAmount: 100, finalPrice: 900 }, 2),
  { originalPrice: 1000, discountAmount: 200, total: 1800 },
);
assert.equal(cartLineDiscounts([two]), 300);
assert.equal(merchandiseTotal([two], 100), 1600);

const partial = approvedSpecialDiscount({
  lines: [
    { saleItemId: 1, originalPrice: 500, discountAmount: 0, quantity: 2 },
    { saleItemId: 2, originalPrice: 800, discountAmount: 0, quantity: 1 },
  ],
  approvedDiscountPct: 10,
  approvedDiscountAmount: null,
  items: [{ saleItemId: 1, quantity: 1, allocatedAmount: null }],
});
assert.equal(partial.bySaleItemId[1], 50);
assert.equal(partial.bySaleItemId[2], undefined);
assert.equal(partial.total, 50);

const granular = approvedSpecialDiscount({
  lines: [
    { saleItemId: 1, originalPrice: 1000, discountAmount: 0, quantity: 1 },
    { saleItemId: 2, originalPrice: 1000, discountAmount: 0, quantity: 1 },
  ],
  approvedDiscountPct: 10,
  approvedDiscountAmount: null,
  items: [
    { saleItemId: 1, quantity: 1, allocatedAmount: 100 },
    { saleItemId: 2, quantity: 1, allocatedAmount: 50 },
  ],
});
assert.equal(granular.bySaleItemId[1], 100);
assert.equal(granular.bySaleItemId[2], 50);
assert.equal(granular.total, 150);

const patched = patchCartLinePrices(
  [
    {
      productId: 1,
      originalPrice: 15500,
      discountAmount: 0,
      quantity: 1,
      unitPrice: 15500,
    },
  ],
  [{ productId: 1, originalPrice: 15500, discountAmount: 2325, totalAmount: 13175 }],
);
assert.equal(patched[0].discountAmount, 2325);
assert.equal(patched[0].unitPrice, 13175);

const promotions = [
  { id: 2, name: "Mejor", discountRate: 20, discountAmount: 400 },
  { id: 1, name: "A plazos", discountRate: 5, discountAmount: 100 },
];
const [quoted] = patchCartLinePrices<
  Pick<
    CartItem,
    | "productId"
    | "originalPrice"
    | "discountAmount"
    | "quantity"
    | "unitPrice"
    | "selectedPromotionId"
    | "promotionId"
    | "promotions"
    | "lowRotation"
  >
>(
  [
    {
      productId: 1,
      originalPrice: 1000,
      discountAmount: 0,
      quantity: 2,
      unitPrice: 1000,
    },
  ],
  [
    {
      productId: 1,
      originalPrice: 1000,
      discountAmount: 400,
      totalAmount: 1600,
      promotionId: 2,
      promotions,
    },
  ],
);
const picked = selectCartLinePromotion(quoted, 1);
assert.equal(picked.promotionId, 1);
assert.equal(picked.selectedPromotionId, 1);
assert.equal(lineTotal(picked), 1900);
assert.equal(picked.unitPrice, 950);
const automatic = selectCartLinePromotion(picked, 2);
assert.equal(automatic.selectedPromotionId, null);
assert.equal(automatic.discountAmount, 400);
assert.equal(selectCartLinePromotion(quoted, 99), quoted);
// Low rotation (10 % of 2,000) stays when the seller changes the promotion.
const [withLowRotation] = patchCartLinePrices(
  [quoted],
  [
    {
      productId: 1,
      originalPrice: 1000,
      discountAmount: 560,
      totalAmount: 1440,
      promotionId: 2,
      promotions: [
        { id: 2, name: "Mejor", discountRate: 20, discountAmount: 360 },
        { id: 1, name: "A plazos", discountRate: 5, discountAmount: 90 },
      ],
      lowRotation: { discountRate: 10, discountAmount: 200 },
    },
  ],
);
const pickedOverLowRotation = selectCartLinePromotion(withLowRotation, 1);
assert.equal(pickedOverLowRotation.discountAmount, 290);
assert.equal(lineTotal(pickedOverLowRotation), 1710);
// A quote without promotions (purchase-type change) keeps the ones on screen.
assert.equal(
  patchCartLinePrices(
    [picked],
    [{ productId: 1, originalPrice: 1000, discountAmount: 0, totalAmount: 2000 }],
  )[0].promotions,
  promotions,
);

console.log("saleCartPricing.test.ts: ok");
