import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { EtiquetaVentaPromotionOption } from "@/services/labels.service";
import {
  autoSelectedPromotionId,
  computePreview,
  partitionPromotions,
  resolveLabelAdvancePercent,
  resolvePrintedCreditMonths,
} from "./etiquetaVentaPricing";

function promo(
  overrides: Partial<EtiquetaVentaPromotionOption> & {
    promotionId: number;
    purchaseTypeCodes: string[];
  },
): EtiquetaVentaPromotionOption {
  return {
    code: `P-${overrides.promotionId}`,
    name: `Promo ${overrides.promotionId}`,
    discountRate: 0,
    advanceRate: 0,
    creditTermMonths: [],
    printedCreditMonths: null,
    minDownPaymentPercent: 10,
    startDate: "2026-10-01",
    endDate: "2026-12-31",
    ...overrides,
  };
}

describe("etiquetaVentaPricing", () => {
  it("prints the BURO DIXI credit line and cash discount together", () => {
    const credit = promo({
      promotionId: 1,
      purchaseTypeCodes: ["CREDITO"],
      creditTermMonths: [3, 6, 9, 12],
      printedCreditMonths: 12,
      minDownPaymentPercent: 10,
      endDate: "2027-01-28",
    });
    const contado = promo({
      promotionId: 2,
      purchaseTypeCodes: ["CONTADO"],
      discountRate: 15,
      endDate: "2026-12-31",
    });

    const preview = computePreview(3100, credit, contado);

    assert.equal(preview.downPaymentAmount, 310);
    assert.equal(preview.printedMonths, 12);
    assert.equal(preview.installmentAmount, 232.5);
    assert.equal(preview.cashPrice, 2635);
    assert.equal(preview.validityLabel, "Vigencia al 28/01/2027");
  });

  it("uses the minimum down payment when advance_rate is 0", () => {
    const credit = promo({
      promotionId: 1,
      purchaseTypeCodes: ["CREDITO"],
      advanceRate: 0,
      minDownPaymentPercent: 10,
      creditTermMonths: [12, 3],
      printedCreditMonths: 12,
    });
    assert.equal(resolveLabelAdvancePercent(credit), 10);
    assert.equal(resolvePrintedCreditMonths(credit), 12);
  });

  it("defaults to 10% and 24 months without a credit promotion", () => {
    const preview = computePreview(3100, null, null);
    assert.equal(preview.advanceRate, 10);
    assert.equal(preview.printedMonths, 24);
    assert.equal(preview.downPaymentAmount, 310);
    assert.equal(preview.installmentAmount, 116.25);
    assert.equal(preview.cashPrice, 3100);
  });

  it("partitions promotions and auto-selects a single method", () => {
    const credit = promo({
      promotionId: 1,
      purchaseTypeCodes: ["CREDITO"],
    });
    const extraCredit = promo({
      promotionId: 3,
      purchaseTypeCodes: ["CREDITO"],
    });
    const contado = promo({
      promotionId: 2,
      purchaseTypeCodes: ["CONTADO"],
    });

    const oneEach = partitionPromotions([credit, contado]);
    assert.deepEqual(
      oneEach.credit.map((item) => item.promotionId),
      [1],
    );
    assert.equal(autoSelectedPromotionId(oneEach.credit), 1);
    assert.equal(autoSelectedPromotionId(oneEach.contado), 2);

    const twoCredit = partitionPromotions([credit, extraCredit, contado]);
    assert.equal(autoSelectedPromotionId(twoCredit.credit), null);
    assert.equal(autoSelectedPromotionId(twoCredit.contado), 2);
  });
});
