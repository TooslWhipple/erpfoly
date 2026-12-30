import { useEffect, useMemo } from "react";
import { useQueries } from "@tanstack/react-query";

import { Typography, Stack } from "@mui/material";
import { MultiSelectChips } from "@/components/MultiSelectChips";
import { FormCard } from "@/styles/catalogos/productos.styles";
import type { PromotionFormState } from "@/types/promociones.types";
import { EMPTY_PRODUCT_SELECTION } from "@/types/promociones.types";
import type { DepartmentCatalogItem } from "@/services/departments.service";
import { getDepartmentLines } from "@/services/departments.service";
import { getProductsByLineIds } from "@/services/productos.service";
import {
  PromotionProductsTable,
  type PromotionProductsTableLabels,
} from "./PromotionProductsTable";

const TABLE_LABELS: PromotionProductsTableLabels = {
  allSelected: (total) => `Todos los ${total} productos de las líneas actuales`,
  selectAllHint: "Seleccionar todos aplica a las líneas actuales, no solo a esta página",
  noScope: "Selecciona líneas para ver productos",
  empty: "Sin productos para las líneas seleccionadas",
};

interface DepartmentsTabProps {
  formState: PromotionFormState;
  onFieldChange: (field: keyof PromotionFormState, value: unknown) => void;
  departmentCatalog: DepartmentCatalogItem[];
  departmentsCatalogLoading: boolean;
  departmentsCatalogError: string | null;
}

export function DepartmentsTab({
  formState,
  onFieldChange,
  departmentCatalog,
}: DepartmentsTabProps) {  const departmentItems = useMemo(() => {
    const rows = Array.isArray(departmentCatalog) ? departmentCatalog : [];
    return rows.map((dept) => ({
      id: dept.id,
      label: dept.code ? `${dept.code} — ${dept.name}` : dept.name,
    }));
  }, [departmentCatalog]);

  const lineQueries = useQueries({
    queries: formState.selectedDepartmentIds.map((deptId) => ({
      queryKey: ["department-lines", deptId],
      queryFn: () => getDepartmentLines(deptId),
      staleTime: 5 * 60 * 1000,
      enabled: Number.isFinite(deptId),
    })),
  });

  const mergedLines = useMemo(() => {
    const map = new Map<number, { id: number; label: string }>();
    lineQueries.forEach((q) => {
      const data = Array.isArray(q.data) ? q.data : [];
      if (data.length === 0) return;
      for (const line of data) {
        if (map.has(line.id)) continue;
        const label = line.code ? `${line.code} — ${line.name}` : line.name;
        map.set(line.id, { id: line.id, label });
      }
    });
    return [...map.values()].sort((a, b) => a.label.localeCompare(b.label));
  }, [lineQueries]);

  const allowedLineIdsKey = mergedLines
    .map((l) => l.id)
    .sort((a, b) => a - b)
    .join(",");

  const linesLoading = lineQueries.some((q) => q.isPending || q.isFetching);
  const linesReady =
    formState.selectedDepartmentIds.length > 0 &&
    lineQueries.length === formState.selectedDepartmentIds.length &&
    lineQueries.every((q) => q.isFetched);

  useEffect(() => {
    if (!linesReady) return;
    const allowed = new Set(mergedLines.map((l) => l.id));
    const filtered = formState.selectedLineIds.filter((id) => allowed.has(id));
    if (filtered.length !== formState.selectedLineIds.length) {
      onFieldChange("selectedLineIds", filtered);
    }
  }, [allowedLineIdsKey, linesReady, formState.selectedLineIds, onFieldChange]);

  const lineIds = formState.selectedLineIds;
  const extraParams = useMemo(
    () => ({
      lineIds,
    }),
    [lineIds],
  );

  useEffect(() => {
    if (lineIds.length > 0) return;
    const selection = formState.productSelection;
    if (
      selection.selectAll ||
      selection.excludedIds.length > 0 ||
      selection.includedIds.length > 0
    ) {
      onFieldChange("productSelection", EMPTY_PRODUCT_SELECTION);
    }
  }, [lineIds.length, formState.productSelection, onFieldChange]);

  const handleDepartmentChange = (selectedIds: (string | number)[]) => {
    onFieldChange(
      "selectedDepartmentIds",
      selectedIds.map((id) => Number(id)).filter((n) => Number.isFinite(n)),
    );
  };

  const handleLineChange = (selectedIds: (string | number)[]) => {
    const nextLineIds = selectedIds
      .map((id) => Number(id))
      .filter((n) => Number.isFinite(n));
    onFieldChange("selectedLineIds", nextLineIds);
    if (
      formState.selectedLineIds.length === 0 &&
      nextLineIds.length > 0 &&
      !formState.productSelection.selectAll &&
      formState.productSelection.includedIds.length === 0
    ) {
      onFieldChange("productSelection", {
        selectAll: true,
        excludedIds: [],
        includedIds: [],
      });
    }
  };

  return (
    <>
      <FormCard>
        <Typography variant="h6">Departamentos donde se aplicará la promoción</Typography>
        <Stack spacing={0.5}>
          <Typography variant="subtitle1">Departamentos</Typography>
          <MultiSelectChips
            searchable
            searchPlaceholder="Buscar departamento"
            items={departmentItems}
            selectedIds={formState.selectedDepartmentIds || []}
            onChange={handleDepartmentChange}
          />
        </Stack>
        {formState.selectedDepartmentIds.length > 0 && (
          <Stack spacing={0.5}>
            <Typography variant="subtitle1">Líneas</Typography>
            <MultiSelectChips
              searchable
              searchPlaceholder="Buscar línea"
              items={mergedLines.map((l) => ({ id: l.id, label: l.label }))}
              selectedIds={formState.selectedLineIds || []}
              onChange={handleLineChange}
            />
          </Stack>
        )}
      </FormCard>
      <PromotionProductsTable
        selection={formState.productSelection}
        onSelectionChange={(selection) => onFieldChange("productSelection", selection)}
        queryKey={["products-by-lines-promotion"]}
        queryFn={getProductsByLineIds}
        extraParams={extraParams}
        hasScope={lineIds.length > 0}
        scopeLoading={linesLoading}
        labels={TABLE_LABELS}
      />
    </>
  );
}
