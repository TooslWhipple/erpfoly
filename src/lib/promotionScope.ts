import type {
  PromotionDetail,
  SavePromotionPayload,
} from "@/services/promociones.service";
import type {
  PromotionFormState,
  PromotionScopeMode,
} from "@/types/promociones.types";

type ScopeState = Pick<
  PromotionFormState,
  | "productScopeMode"
  | "selectedSupplierIds"
  | "preserveLegacyScope"
  | "selectedDepartmentIds"
  | "selectedLineIds"
  | "selectedProductIds"
  | "productSelection"
>;

type ScopeDetail = Pick<
  PromotionDetail,
  | "product_scope_mode"
  | "product_ids"
  | "department_ids"
  | "line_ids"
  | "product_selection"
  | "products"
  | "supplier_ids"
  | "supplier_selection"
>;

export function emptyPromotionScope(mode: PromotionScopeMode = "department"): ScopeState {
  return {
    productScopeMode: mode,
    selectedSupplierIds: [],
    preserveLegacyScope: false,
    selectedDepartmentIds: [],
    selectedLineIds: [],
    selectedProductIds: [],
    productSelection: { selectAll: false, excludedIds: [], includedIds: [] },
  };
}

export function hasPromotionScopeSelection(state: ScopeState): boolean {
  return (
    Boolean(state.preserveLegacyScope) ||
    state.selectedDepartmentIds.length > 0 ||
    state.selectedLineIds.length > 0 ||
    (state.selectedSupplierIds?.length ?? 0) > 0 ||
    state.productSelection.selectAll ||
    state.productSelection.includedIds.length > 0
  );
}

export function promotionScopeFromDetail(detail: ScopeDetail): ScopeState {
  const selection = detail.product_selection;
  const selectAll = Boolean(selection?.select_all);
  const includedIds = selectAll
    ? []
    : [...(selection?.included_product_ids ?? detail.product_ids)];
  const productSelection = {
    selectAll,
    excludedIds: [...(selection?.excluded_product_ids ?? [])],
    includedIds,
  };
  const supplierIds = [...(selection?.supplier_ids ?? detail.supplier_ids ?? [])];

  if (detail.product_scope_mode === "SUPPLIER") {
    return {
      ...emptyPromotionScope("supplier"),
      selectedSupplierIds: supplierIds,
      selectedProductIds: [...includedIds],
      productSelection,
    };
  }

  const snapshots = detail.products ?? [];
  const departmentIds = detail.department_ids?.length
    ? [...detail.department_ids]
    : [...new Set(snapshots.map((p) => p.department_id))];
  const lineIds = detail.line_ids?.length
    ? [...detail.line_ids]
    : [...new Set(snapshots.map((p) => p.line_id))];

  const hasProducts = selectAll || includedIds.length > 0 || lineIds.length > 0;
  if (!hasProducts && detail.supplier_selection?.select_all) {
    return { ...emptyPromotionScope(), preserveLegacyScope: true };
  }
  if (!hasProducts && supplierIds.length > 0) {
    return {
      ...emptyPromotionScope("supplier"),
      selectedSupplierIds: supplierIds,
      preserveLegacyScope: true,
      productSelection: { selectAll: true, excludedIds: [], includedIds: [] },
    };
  }

  return {
    ...emptyPromotionScope(),
    selectedDepartmentIds: departmentIds,
    selectedLineIds: lineIds,
    selectedProductIds: [...includedIds],
    productSelection,
  };
}

type ScopeForm = ScopeState & Pick<PromotionFormState, "selectedBranchIds">;

function hasSelectedProducts(state: ScopeState): boolean {
  return state.productSelection.selectAll || state.productSelection.includedIds.length > 0;
}

export function validatePromotionScope(state: ScopeForm): string | undefined {
  if (state.preserveLegacyScope) return undefined;
  if (state.productScopeMode === "supplier") {
    if ((state.selectedSupplierIds?.length ?? 0) === 0) {
      return "Debes elegir al menos un proveedor (tab Proveedores).";
    }
    return hasSelectedProducts(state)
      ? undefined
      : "Debes elegir al menos un producto de los proveedores seleccionados.";
  }
  if (!hasSelectedProducts(state) && state.selectedBranchIds.length === 0) {
    return "Debes elegir al menos una opción: productos (tab Departamentos) o sucursales.";
  }
  return undefined;
}

export function buildPromotionScopePayload(
  state: ScopeForm,
): Pick<
  SavePromotionPayload,
  | "productScopeMode"
  | "preserveScope"
  | "productSelection"
  | "productIds"
  | "branchIds"
  | "supplierIds"
> {
  const branchIds = state.selectedBranchIds;
  if (state.preserveLegacyScope) return { preserveScope: true, branchIds };

  const { selectAll, excludedIds, includedIds } = state.productSelection;
  const selection = {
    selectAll,
    excludedProductIds: excludedIds,
    includedProductIds: includedIds,
  };

  if (state.productScopeMode === "supplier") {
    const supplierIds = state.selectedSupplierIds ?? [];
    return {
      productScopeMode: "SUPPLIER",
      productSelection: { ...selection, supplierIds },
      productIds: [],
      branchIds,
      supplierIds,
    };
  }

  return {
    productScopeMode: "DEPARTMENT",
    productSelection:
      state.selectedLineIds.length > 0 && hasSelectedProducts(state)
        ? { ...selection, lineIds: state.selectedLineIds }
        : undefined,
    productIds: selectAll ? [] : includedIds,
    branchIds,
  };
}
