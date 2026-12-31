import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildPromotionScopePayload,
  emptyPromotionScope,
  promotionScopeFromDetail,
  validatePromotionScope,
} from "./promotionScope";

const detail = {
  product_ids: [],
  department_ids: [],
  line_ids: [],
  supplier_ids: [],
  product_selection: {
    select_all: false,
    line_ids: [],
    department_ids: [],
    excluded_product_ids: [],
    included_product_ids: [],
  },
};
const partial = { selectAll: false, excludedIds: [], includedIds: [9] };

describe("promotionScope", () => {
  it("saves a department promotion without suppliers", () => {
    const state = {
      ...emptyPromotionScope(),
      selectedLineIds: [4],
      productSelection: partial,
      selectedBranchIds: [],
    };
    assert.equal(validatePromotionScope(state), undefined);
    const payload = buildPromotionScopePayload(state);
    assert.equal(payload.productScopeMode, "DEPARTMENT");
    assert.deepEqual(payload.productSelection?.lineIds, [4]);
    assert.equal(payload.supplierIds, undefined);
  });

  it("accepts branches only in department mode", () => {
    const state = { ...emptyPromotionScope(), selectedBranchIds: [1] };
    assert.equal(validatePromotionScope(state), undefined);
    assert.match(
      validatePromotionScope({ ...state, selectedBranchIds: [] }) ?? "",
      /productos \(tab Departamentos\) o sucursales/,
    );
  });

  it("requires suppliers and products in supplier mode", () => {
    const state = { ...emptyPromotionScope("supplier"), selectedBranchIds: [1] };
    assert.match(validatePromotionScope(state) ?? "", /un proveedor/);
    const withSupplier = { ...state, selectedSupplierIds: [3] };
    assert.match(validatePromotionScope(withSupplier) ?? "", /un producto/);
    const valid = { ...withSupplier, productSelection: partial };
    assert.equal(validatePromotionScope(valid), undefined);
    const payload = buildPromotionScopePayload(valid);
    assert.equal(payload.productScopeMode, "SUPPLIER");
    assert.deepEqual(payload.supplierIds, [3]);
    assert.deepEqual(payload.productSelection?.supplierIds, [3]);
    assert.equal(payload.productSelection?.lineIds, undefined);
  });

  it("restores a supplier promotion", () => {
    const scope = promotionScopeFromDetail({
      ...detail,
      product_scope_mode: "SUPPLIER",
      supplier_ids: [3],
      product_selection: {
        ...detail.product_selection,
        supplier_ids: [3],
        included_product_ids: [9],
      },
    });
    assert.equal(scope.productScopeMode, "supplier");
    assert.deepEqual(scope.selectedSupplierIds, [3]);
    assert.deepEqual(scope.productSelection, partial);
  });

  it("keeps the stored scope of an untouched supplier-wide promotion", () => {
    for (const legacy of [
      { ...detail, supplier_ids: [3] },
      { ...detail, supplier_selection: { select_all: true, excluded_supplier_ids: [] } },
    ]) {
      const state = { ...promotionScopeFromDetail(legacy), selectedBranchIds: [] };
      assert.equal(validatePromotionScope(state), undefined);
      assert.deepEqual(buildPromotionScopePayload(state), {
        preserveScope: true,
        branchIds: [],
      });
    }
  });
});
