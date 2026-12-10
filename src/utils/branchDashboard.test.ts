import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  comparisonLabel,
  formatChange,
  marginStatusTone,
  performanceChipVariant,
  formatDaysWithoutSale,
  formatMoneyCompact,
  formatShortDate,
  initials,
  slowDaysTone,
} from "./branchDashboard";

describe("branch dashboard formatting", () => {
  it("shortens money for tight spaces", () => {
    assert.equal(formatMoneyCompact(3_200_000), "$3.2M");
    assert.equal(formatMoneyCompact(520_000), "$520k");
    assert.equal(formatMoneyCompact(14_500), "$14.5k");
    assert.equal(formatMoneyCompact(950), "$950");
  });

  it("signs the change", () => {
    assert.equal(formatChange(15.4), "+15.4 %");
    assert.equal(formatChange(-3), "-3 %");
    assert.equal(formatChange(0), "0 %");
  });

  it("takes up to two initials", () => {
    assert.equal(initials("Marco Antonio Pérez"), "MA");
    assert.equal(initials("lucía"), "L");
  });

  it("labels days without sale", () => {
    assert.equal(formatDaysWithoutSale(null), "Sin ventas");
    assert.equal(formatDaysWithoutSale(150), "120+ días");
    assert.equal(formatDaysWithoutSale(95), "95 días");
    assert.equal(formatDaysWithoutSale(1), "1 día");
    assert.equal(slowDaysTone(null), "error");
    assert.equal(slowDaysTone(95), "error");
    assert.equal(slowDaysTone(40), "pending");
  });

  it("formats date-only values without shifting the day", () => {
    assert.equal(formatShortDate("2026-10-01"), "01 oct");
    assert.equal(formatShortDate("2026-10-31"), "31 oct");
  });
});

describe("branch dashboard rules on screen", () => {
  it("names the comparison", () => {
    assert.equal(comparisonLabel("previous_month"), "vs mes ant.");
    assert.equal(comparisonLabel("previous_period"), "vs periodo ant.");
  });

  it("colors the seller badge and the margin status", () => {
    assert.equal(performanceChipVariant("outstanding"), "success");
    assert.equal(performanceChipVariant("low"), "error");
    assert.equal(performanceChipVariant("no_goal"), "default");
    assert.equal(marginStatusTone("optimal"), "success");
    assert.equal(marginStatusTone("in_range"), "secondary");
    assert.equal(marginStatusTone("below"), "error");
  });
});
