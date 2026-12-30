import { useMemo } from "react";
import { Alert, Box, CircularProgress, Stack, Typography } from "@mui/material";
import { MultiSelectChips } from "@/components/MultiSelectChips";
import { FormCard } from "@/styles/catalogos/productos.styles";
import type { PromotionFormState } from "@/types/promociones.types";
import { EMPTY_PRODUCT_SELECTION } from "@/types/promociones.types";
import { getProductsBySupplierIds } from "@/services/productos.service";
import type { SupplierCatalogItem } from "@/services/suppliers.service";
import { usePromotionSuppliersCatalog } from "@/hooks/usePromotionSuppliersCatalog";
import { getApiErrorMessage } from "@/lib/axios";
import {
  PromotionProductsTable,
  type PromotionProductsTableLabels,
} from "./PromotionProductsTable";

const MAX_VISIBLE_SUPPLIERS = 30;
const NO_SUPPLIERS: number[] = [];

const TABLE_LABELS: PromotionProductsTableLabels = {
  allSelected: (total) => `Todos los ${total} productos de los proveedores actuales`,
  selectAllHint: "Seleccionar todos aplica a los proveedores actuales, no solo a esta página",
  noScope: "Selecciona proveedores para ver productos",
  empty: "Sin productos para los proveedores seleccionados",
};

function supplierLabel(item: SupplierCatalogItem): string {
  const name = item.name?.trim() ?? "";
  const business = item.businessName?.trim() ?? "";
  if (name && business && name !== business) return `${name} - ${business}`;
  return business || name || `Proveedor ${item.id}`;
}

interface SuppliersScopeTabProps {
  formState: PromotionFormState;
  onFieldChange: (field: keyof PromotionFormState, value: unknown) => void;
}

export function SuppliersScopeTab({ formState, onFieldChange }: SuppliersScopeTabProps) {
  const catalogQuery = usePromotionSuppliersCatalog();
  const catalog = catalogQuery.data;
  const supplierIds = formState.selectedSupplierIds ?? NO_SUPPLIERS;

  const supplierItems = useMemo(() => {
    const items = (catalog ?? []).map((item) => ({ id: item.id, label: supplierLabel(item) }));
    const known = new Set(items.map((item) => item.id));
    const missing = supplierIds
      .filter((id) => !known.has(id))
      .map((id) => ({ id, label: `Proveedor ${id}` }));
    return [...items, ...missing];
  }, [catalog, supplierIds]);

  const extraParams = useMemo(() => ({ supplierIds }), [supplierIds]);

  const handleSupplierChange = (selectedIds: (string | number)[]) => {
    const nextIds = selectedIds.map(Number).filter((n) => Number.isFinite(n));
    onFieldChange("selectedSupplierIds", nextIds);
    const selection = formState.productSelection;
    if (nextIds.length === 0) {
      onFieldChange("productSelection", EMPTY_PRODUCT_SELECTION);
    } else if (
      supplierIds.length === 0 &&
      !selection.selectAll &&
      selection.includedIds.length === 0
    ) {
      onFieldChange("productSelection", { selectAll: true, excludedIds: [], includedIds: [] });
    }
  };

  return (
    <>
      <FormCard>
        <Typography variant="h6">Proveedores donde se aplicará la promoción</Typography>
        {catalogQuery.isError && (
          <Alert severity="error">{getApiErrorMessage(catalogQuery.error)}</Alert>
        )}
        <Stack spacing={0.5}>
          <Typography variant="subtitle1">Proveedores</Typography>
          {catalogQuery.isPending ? (
            <Box sx={{ display: "flex", justifyContent: "center", pt: 2 }}>
              <CircularProgress size={28} />
            </Box>
          ) : (
            <MultiSelectChips
              searchable
              hideToggleAll
              maxAvailable={MAX_VISIBLE_SUPPLIERS}
              searchPlaceholder="Buscar proveedor"
              items={supplierItems}
              selectedIds={supplierIds}
              onChange={handleSupplierChange}
            />
          )}
        </Stack>
      </FormCard>

      <PromotionProductsTable
        selection={formState.productSelection}
        onSelectionChange={(selection) => onFieldChange("productSelection", selection)}
        queryKey={["products-by-suppliers-promotion"]}
        queryFn={getProductsBySupplierIds}
        extraParams={extraParams}
        hasScope={supplierIds.length > 0}
        labels={TABLE_LABELS}
      />
    </>
  );
}
