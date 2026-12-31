/**
 * Saved-quote snapshot for the special-discount request.
 * Run: npx --yes tsx src/utils/saleCartCoverage.test.ts
 */
import assert from "node:assert/strict";
import { cartReservedAtBranch, quoteCartMatchesSaved } from "./saleCartCoverage";

const saved = [
  { id: 10, quantity: 2 },
  { id: 11, quantity: 1 },
];

assert.equal(
  quoteCartMatchesSaved(
    [
      { saleItemId: 10, quantity: 2 },
      { saleItemId: 11, quantity: 1 },
    ],
    saved,
  ),
  true,
);

assert.equal(
  quoteCartMatchesSaved(
    [
      { saleItemId: 10, quantity: 3 },
      { saleItemId: 11, quantity: 1 },
    ],
    saved,
  ),
  false,
);

assert.equal(
  quoteCartMatchesSaved(
    [
      { saleItemId: 10, quantity: 2 },
      { quantity: 1 },
    ],
    saved,
  ),
  false,
);

assert.equal(
  quoteCartMatchesSaved([{ saleItemId: 10, quantity: 2 }], saved),
  false,
);

assert.equal(
  quoteCartMatchesSaved(
    [{ saleItemId: 10, quantity: 2, selectedPromotionId: 7 }],
    [{ id: 10, quantity: 2, selectedPromotionId: null }],
  ),
  false,
);

// Last piece reserved by the registered sale: live stock is 0, still a floor sale.
const reserved = {
  quantity: 1,
  backorderedQuantity: 0,
  sources: [
    {
      sourceKey: "branch-5",
      sourceType: "branch" as const,
      branchId: 5,
      label: "Centro",
      available: 0,
      quantity: 1,
    },
  ],
};
assert.equal(cartReservedAtBranch([reserved], 5), true);
assert.equal(cartReservedAtBranch([reserved], 6), false);
assert.equal(
  cartReservedAtBranch([{ ...reserved, backorderedQuantity: 1 }], 5),
  false,
);
assert.equal(cartReservedAtBranch([], 5), false);

console.log("saleCartCoverage.test.ts: ok");
