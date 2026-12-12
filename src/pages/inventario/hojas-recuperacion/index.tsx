import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import { Stack } from "@mui/material";
import { Title, TabFilters, TableCrud } from "@/components";
import type { ListFilterField, ListFilterValues } from "@/components/ListFilters";
import type { Column, StatusChipVariant } from "@/components/TableCrud";
import { usePaginatedList } from "@/hooks/usePaginatedList";
import { useDebouncedInput } from "@/hooks/useDebouncedValue";
import { getRecoverySheets } from "@/services/recovery-sheets.service";
import type {
  RecoverySheetListItem,
  RecoverySheetOrigin,
  RecoverySheetOriginFilter,
  RecoverySheetStatus,
} from "@/types/recovery-sheets.types";
import {
  RECOVERY_SHEET_INTAKE_LABELS,
  RECOVERY_SHEET_ORIGIN_LABELS,
  RECOVERY_SHEET_STATUS_LABELS,
} from "@/types/recovery-sheets.types";
import { formatDateOnly } from "@/utils/date";
import { useSnackbarStore } from "@/store/useSnackbarStore";

const SEARCH_DEBOUNCE_MS = 300;

const STATUS_FILTER_OPTIONS = [
  { label: "Todas", value: "all" },
  { label: "Pendientes", value: "pendiente" },
  { label: "Programadas", value: "programada" },
  { label: "Recuperadas", value: "recuperada" },
];

const ORIGIN_FILTER_OPTIONS = [
  { label: "Todos", value: "all" },
  {
    label: RECOVERY_SHEET_ORIGIN_LABELS.atencion_cliente,
    value: "atencion_cliente",
  },
  { label: RECOVERY_SHEET_ORIGIN_LABELS.cajas, value: "cajas" },
];

const STATUS_CHIP_VARIANTS: Record<RecoverySheetStatus, StatusChipVariant> = {
  pendiente: "pending",
  programada: "info",
  recuperada: "success",
  cancelada: "default",
};

export default function RecoverySheetsPage() {
  const router = useRouter();
  const showError = useSnackbarStore((state) => state.showError);
  const [activeTab, setActiveTab] = useState("all");
  const [originFilter, setOriginFilter] =
    useState<RecoverySheetOriginFilter>("all");

  const statusTabExtra =
    activeTab === "all" ? undefined : { statusTab: activeTab };

  const {
    data: rows,
    total: totalRows,
    page,
    rowsPerPage,
    search: searchValue,
    setPage,
    setRowsPerPage,
    setSearch,
    isLoading: loading,
    isError,
    error,
  } = usePaginatedList<RecoverySheetListItem>({
    queryKey: ["recovery-sheets", activeTab, originFilter],
    queryFn: (params) =>
      getRecoverySheets({
        ...params,
        originFilter,
        ...statusTabExtra,
      }),
    initialPage: 0,
    initialRowsPerPage: 10,
    initialSearch: "",
    extraParams: { ...statusTabExtra, originFilter },
  });

  const [searchInput, setSearchInput, debouncedSearch] = useDebouncedInput(
    searchValue,
    SEARCH_DEBOUNCE_MS,
  );

  useEffect(() => {
    setSearch(debouncedSearch);
  }, [debouncedSearch, setSearch]);

  useEffect(() => {
    if (isError) {
      showError(
        error?.message ?? "No se pudieron cargar las hojas de recuperación",
      );
    }
  }, [error?.message, isError, showError]);

  const listFilterFields: ListFilterField[] = useMemo(
    () => [
      {
        type: "select",
        id: "status",
        label: "Estatus",
        value: activeTab,
        emptyValue: "all",
        options: STATUS_FILTER_OPTIONS,
      },
      {
        type: "select",
        id: "origin",
        label: "Origen",
        value: originFilter,
        emptyValue: "all",
        options: ORIGIN_FILTER_OPTIONS,
      },
    ],
    [activeTab, originFilter],
  );

  const handleListFiltersApply = useCallback(
    (values: ListFilterValues) => {
      const status =
        typeof values.status === "string" ? values.status : "all";
      const origin =
        typeof values.origin === "string"
          ? (values.origin as RecoverySheetOriginFilter)
          : "all";
      setActiveTab(status);
      setOriginFilter(origin);
      setPage(0);
    },
    [setPage],
  );

  const columns: Column<RecoverySheetListItem>[] = [
    {
      id: "folio",
      label: "Folio",
      size: "sm",
      truncate: true,
    },
    {
      id: "origin",
      label: "Origen",
      size: "lg",
      format: (_value, row) =>
        RECOVERY_SHEET_ORIGIN_LABELS[row.origin as RecoverySheetOrigin],
    },
    {
      id: "articleCode",
      label: "Folio del artículo",
      size: "md",
    },
    {
      id: "articleDescription",
      label: "Nombre del artículo",
      size: "xl",
      truncate: true,
    },
    {
      id: "createdAt",
      label: "Fecha de creación",
      size: "lg",
      format: (_value, row) => formatDateOnly(row.createdAt, "dateLong"),
    },
    {
      id: "status",
      label: "Estatus",
      size: "md",
      type: "chip",
      chipLabelMap: RECOVERY_SHEET_STATUS_LABELS,
      chipVariantMap: STATUS_CHIP_VARIANTS,
    },
    {
      id: "warehouseIntake",
      label: "Ingreso",
      size: "xl",
      format: (_value, row) => {
        const intake = row.warehouseIntake;
        if (!intake) return "—";
        return RECOVERY_SHEET_INTAKE_LABELS[intake];
      },
    },
  ];

  return (
    <Stack spacing={3}>
      <Title title="Hojas de recuperación" />

      <TabFilters
        tabs={[]}
        activeTab=""
        onTabChange={() => {}}
        showSearch
        searchValue={searchInput}
        onSearchChange={setSearchInput}
        searchPlaceholder="Buscar"
        filterLayout="modal"
        listFilterFields={listFilterFields}
        onListFiltersApply={handleListFiltersApply}
      />

      <TableCrud
        columns={columns}
        rows={rows}
        rowKey="id"
        loading={loading}
        totalRows={totalRows}
        page={page}
        rowsPerPage={rowsPerPage}
        onPageChange={setPage}
        onRowsPerPageChange={setRowsPerPage}
        onRowClick={(row) => {
          void router.push(`/inventario/hojas-recuperacion/${row.id}`);
        }}
      />
    </Stack>
  );
}
