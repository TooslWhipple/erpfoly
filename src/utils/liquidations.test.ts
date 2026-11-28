import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canAutoDiscontinue,
  describeLiquidationOrigin,
} from "./liquidations";

describe("canAutoDiscontinue", () => {
  it("needs a 'less' rule with a discount", () => {
    assert.equal(canAutoDiscontinue({ operator: "less", promotionPercent: 20 }), true);
    assert.equal(canAutoDiscontinue({ operator: "greater", promotionPercent: 20 }), false);
    assert.equal(canAutoDiscontinue({ operator: "less", promotionPercent: 0 }), false);
  });
});

describe("describeLiquidationOrigin", () => {
  it("says which rule sent it and the discount it had", () => {
    assert.equal(
      describeLiquidationOrigin({
        automatic: true,
        date: "2026-11-20T18:00:00.000Z",
        rule: "Menos de 2 ventas en 30 días",
        promotionPercent: 20,
      }),
      "Automático · 20/11/2026 · Menos de 2 ventas en 30 días · tenía 20 %",
    );
  });

  it("marks manual ones and stays empty without history", () => {
    assert.equal(
      describeLiquidationOrigin({
        automatic: false,
        date: "2026-11-20T18:00:00.000Z",
        rule: null,
        promotionPercent: null,
      }),
      "Manual · 20/11/2026",
    );
    assert.equal(describeLiquidationOrigin(null), null);
  });
});
