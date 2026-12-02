import assert from "node:assert/strict";
import test from "node:test";
import {
  QUOTATION_VALIDITY_DAYS,
  resolveQuotationFollowUpStatus,
} from "./quotationValidity";

test("usa 7 días de vigencia comercial", () => {
  assert.equal(QUOTATION_VALIDITY_DAYS, 7);
});

test("prioriza cotizaciones sin artículos", () => {
  assert.equal(
    resolveQuotationFollowUpStatus({
      itemCount: 0,
      daysUntilExpiry: 5,
    }),
    "empty",
  );
});

test("marca vigente, por vencer y vencida según días restantes", () => {
  assert.equal(
    resolveQuotationFollowUpStatus({
      itemCount: 2,
      daysUntilExpiry: 5,
    }),
    "vigente",
  );
  assert.equal(
    resolveQuotationFollowUpStatus({
      itemCount: 2,
      daysUntilExpiry: 2,
    }),
    "por_vencer",
  );
  assert.equal(
    resolveQuotationFollowUpStatus({
      itemCount: 2,
      daysUntilExpiry: -1,
    }),
    "vencida",
  );
});
