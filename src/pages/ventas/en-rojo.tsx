import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import { Box, Button, Stack, Typography } from "@mui/material";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import numeral from "numeral";
import { Title, TabFilters, TableCrud, StatusChip } from "@/components";
import type { ListFilterField, ListFilterValues } from "@/components/ListFilters";
import type { Column, RowAction } from "@/components/TableCrud";
import type { StatusChipVariant } from "@/components/StatusChip/styles";
import { ConfirmModal } from "@/components/ConfirmModal";
import { usePaginatedList } from "@/hooks/usePaginatedList";
import { useDebouncedInput } from "@/hooks/useDebouncedValue";
import { getRedDeliveries, cancelRedDelivery } from "@/services/ventas.service";
import type {
  RedDeliveryClientSegment,
  RedDeliveryDateRangeField,
  RedDeliveryListItem,
  RedDeliverySortField,
  RedDeliverySortOrder,
  SaleStatus,
} from "@/types/ventas.types";
import { useSnackbarStore } from "@/store/useSnackbarStore";
import { formatDate } from "@/utils/date";
import {
  SALE_STATUS_CHIP_LABELS,
  SALE_STATUS_CHIP_VARIANTS,
} from "@/utils/saleStatus";

const SEARCH_DEBOUNCE_MS = 300;
const FILTER_ALL = "all";

const STATUS_FILTER_OPTIONS = [
  { value: FILTER_ALL, label: "Todas (sin canceladas)" },
  { value: "PAID", label: "Pagada" },
  { value: "PENDING_PAYMENT", label: "Pago pendiente" },
  { value: "PENDING_CASHIER", label: "Pendiente de cobro" },
  { value: "PENDING_DISCOUNT", label: "Descuento pendiente" },
  { value: "CANCELLED", label: "Cancelada" },
];

const CLIENT_SEGMENT_OPTIONS = [
  { value: FILTER_ALL, label: "Todos" },
  { value: "layaway", label: "Apartados" },
  { value: "withClient", label: "Con cliente" },
  { value: "withoutClient", label: "Sin cliente" },
];

const DATE_RANGE_FIELD_OPTIONS = [
  { value: "flaggedAt", label: "En revisión desde" },
  { value: "saleCreatedAt", label: "Fecha de venta" },
];

const SORTABLE_FIELDS = new Set<string>([
  "folio",
  "saleCreatedAt",
  "flaggedAt",
  "daysInReview",
  "daysUndelivered",
  "totalAmount",
]);

function urgencyVariant(days: number): StatusChipVariant {
  if (days >= 90) return "error";
  if (days >= 30) return "warning";
  return "info";
}

function formatDaysLabel(days: number): string {
  if (days === 1) return "1 día";
  return `${days} días`;
}

export default function VentasEnRojo() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const snackbar = useSnackbarStore();

  const [cancelTarget, setCancelTarget] = useState<RedDeliveryListItem | null>(
    null,
  );
  const [bulkCancelOpen, setBulkCancelOpen] = useState(false);
  const [bulkCancelLoading, setBulkCancelLoading] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState<Set<string | number>>(
    () => new Set(),
  );

  const [sortField, setSortField] =
    useState<RedDeliverySortField>("flaggedAt");
  const [sortOrder, setSortOrder] = useState<RedDeliverySortOrder>("asc");
  const [statusFilter, setStatusFilter] = useState(FILTER_ALL);
  const [clientSegment, setClientSegment] = useState(FILTER_ALL);
  const [dateRangeField, setDateRangeField] =
    useState<RedDeliveryDateRangeField>("flaggedAt");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const listExtraParams = useMemo(() => {
    const params: {
      sortField: RedDeliverySortField;
      sortOrder: RedDeliverySortOrder;
      saleStatus?: SaleStatus;
      excludeCancelled?: boolean;
      dateFrom?: string;
      dateTo?: string;
      dateRangeField?: RedDeliveryDateRangeField;
      clientSegment?: RedDeliveryClientSegment;
    } = {
      sortField,
      sortOrder,
      dateRangeField,
    };

    if (statusFilter === FILTER_ALL) {
      params.excludeCancelled = true;
    } else {
      params.saleStatus = statusFilter as SaleStatus;
      if (statusFilter === "CANCELLED") {
        params.excludeCancelled = false;
      }
    }

    if (clientSegment !== FILTER_ALL) {
      params.clientSegment = clientSegment as RedDeliveryClientSegment;
    }
    if (dateFrom) params.dateFrom = dateFrom;
    if (dateTo) params.dateTo = dateTo;

    return params;
  }, [
    sortField,
    sortOrder,
    statusFilter,
    clientSegment,
    dateRangeField,
    dateFrom,
    dateTo,
  ]);

  const {
    data: deliveries,
    total: totalRows,
    page,
    rowsPerPage,
    search: searchValue,
    setPage,
    setRowsPerPage,
    setSearch,
    isLoading: loading,
    refetch,
  } = usePaginatedList<RedDeliveryListItem>({
    queryKey: ["red-deliveries"],
    queryFn: (params) =>
      getRedDeliveries({
        page: params.page,
        limit: params.limit,
        search: typeof params.search === "string" ? params.search : undefined,
        sortField:
          typeof params.sortField === "string"
            ? (params.sortField as RedDeliverySortField)
            : undefined,
        sortOrder:
          params.sortOrder === "asc" || params.sortOrder === "desc"
            ? params.sortOrder
            : undefined,
        saleStatus:
          typeof params.saleStatus === "string"
            ? (params.saleStatus as SaleStatus)
            : undefined,
        excludeCancelled:
          typeof params.excludeCancelled === "boolean"
            ? params.excludeCancelled
            : undefined,
        dateFrom:
          typeof params.dateFrom === "string" ? params.dateFrom : undefined,
        dateTo: typeof params.dateTo === "string" ? params.dateTo : undefined,
        dateRangeField:
          params.dateRangeField === "saleCreatedAt" ||
          params.dateRangeField === "flaggedAt"
            ? params.dateRangeField
            : undefined,
        clientSegment:
          params.clientSegment === "layaway" ||
          params.clientSegment === "withClient" ||
          params.clientSegment === "withoutClient" ||
          params.clientSegment === "all"
            ? params.clientSegment
            : undefined,
      }),
    initialPage: 0,
    initialRowsPerPage: 10,
    initialSearch: "",
    extraParams: listExtraParams,
  });

  const [searchInput, setSearchInput, debouncedSearch] = useDebouncedInput(
    searchValue,
    SEARCH_DEBOUNCE_MS,
  );
  useEffect(() => {
    setSearch(debouncedSearch);
  }, [debouncedSearch, setSearch]);

  useEffect(() => {
    setPage(0);
    setSelectedRowKeys(new Set());
  }, [
    statusFilter,
    clientSegment,
    dateRangeField,
    dateFrom,
    dateTo,
    sortField,
    sortOrder,
    setPage,
  ]);

  const cancelMutation = useMutation({
    mutationFn: async (saleId: number) => {
      const res = await cancelRedDelivery(saleId, {});
      if (res.error) throw new Error(res.error.message);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["red-deliveries"] });
      snackbar.showSuccess("Venta cancelada, la mercancía regresó a stock");
      setCancelTarget(null);
    },
    onError: (err: Error) => snackbar.showError(err.message),
  });

  const handleSortChange = useCallback((field: string, order: "asc" | "desc") => {
    if (!SORTABLE_FIELDS.has(field)) return;
    setSortField(field as RedDeliverySortField);
    setSortOrder(order);
  }, []);

  const selectedSaleIds = useMemo(() => {
    const byId = new Map(deliveries.map((row) => [row.id, row]));
    return Array.from(selectedRowKeys)
      .map((key) => byId.get(Number(key)))
      .filter((row): row is RedDeliveryListItem => Boolean(row))
      .filter((row) => row.saleStatus !== "CANCELLED")
      .map((row) => row.saleId);
  }, [deliveries, selectedRowKeys]);

  const handleBulkCancel = useCallback(async () => {
    if (selectedSaleIds.length === 0) return;
    setBulkCancelLoading(true);
    try {
      const results = await Promise.allSettled(
        selectedSaleIds.map((saleId) => cancelRedDelivery(saleId, {})),
      );
      let successCount = 0;
      let failCount = 0;
      for (const result of results) {
        if (result.status === "rejected") {
          failCount += 1;
          continue;
        }
        if (result.value.error) {
          failCount += 1;
        } else {
          successCount += 1;
        }
      }
      if (successCount > 0) {
        snackbar.showSuccess(
          successCount === 1
            ? "1 venta cancelada"
            : `${successCount} ventas canceladas`,
        );
      }
      if (failCount > 0) {
        snackbar.showError(
          failCount === 1
            ? "1 venta no se pudo cancelar"
            : `${failCount} ventas no se pudieron cancelar`,
        );
      }
      setSelectedRowKeys(new Set());
      setBulkCancelOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["red-deliveries"] });
      refetch();
    } finally {
      setBulkCancelLoading(false);
    }
  }, [queryClient, refetch, selectedSaleIds, snackbar]);

  const columns: Column<RedDeliveryListItem>[] = useMemo(
    () => [
      {
        id: "folio",
        label: "FOLIO",
        size: "sm",
        sortable: true,
      },
      {
        id: "clientName",
        label: "CLIENTE",
        size: "lg",
        format: (value) => String(value ?? "—"),
      },
      {
        id: "saleStatus",
        label: "ESTATUS VENTA",
        size: "sm",
        type: "chip",
        chipLabelMap: SALE_STATUS_CHIP_LABELS,
        chipVariantMap: SALE_STATUS_CHIP_VARIANTS,
      },
      {
        id: "saleCreatedAt",
        label: "FECHA DE VENTA",
        size: "md",
        sortable: true,
        format: (value) => formatDate(value as string, "dateNumeric"),
      },
      {
        id: "flaggedAt",
        label: "EN REVISIÓN DESDE",
        size: "md",
        sortable: true,
        format: (value) => formatDate(value as string, "dateNumeric"),
      },
      {
        id: "daysInReview",
        label: "DÍAS EN REVISIÓN",
        size: "sm",
        sortable: true,
        format: (value) => {
          const days = typeof value === "number" ? value : 0;
          return (
            <StatusChip
              label={formatDaysLabel(days)}
              variant={urgencyVariant(days)}
              size="small"
            />
          );
        },
      },
      {
        id: "daysUndelivered",
        label: "DÍAS SIN ENTREGAR",
        size: "sm",
        sortable: true,
        format: (value) => {
          const days = typeof value === "number" ? value : 0;
          return (
            <StatusChip
              label={formatDaysLabel(days)}
              variant={urgencyVariant(days)}
              size="small"
            />
          );
        },
      },
      {
        id: "totalAmount",
        label: "MONTO TOTAL",
        size: "sm",
        sortable: true,
        align: "right",
        format: (value) =>
          typeof value === "number"
            ? numeral(value).format("$0,0.00")
            : "—",
      },
      {
        id: "actionsQuick",
        label: "ACCIÓN",
        size: "md",
        format: (_value, row) => (
          <Button
            variant="outlined"
            color="error"
            size="small"
            disabled={row.saleStatus === "CANCELLED"}
            onClick={(event) => {
              event.stopPropagation();
              setCancelTarget(row);
            }}
          >
            Cancelar venta
          </Button>
        ),
      },
    ],
    [],
  );

  const actions: RowAction<RedDeliveryListItem>[] = useMemo(
    () => [
      {
        id: "cancel",
        label: "Cancelar venta",
        color: "error",
        hidden: (row) => row.saleStatus === "CANCELLED",
        onClick: (row) => setCancelTarget(row),
      },
    ],
    [],
  );

  const listFilterFields: ListFilterField[] = useMemo(
    () => [
      {
        type: "select",
        id: "status",
        label: "Estatus de venta",
        value: statusFilter,
        emptyValue: FILTER_ALL,
        options: STATUS_FILTER_OPTIONS,
      },
      {
        type: "select",
        id: "clientSegment",
        label: "Cliente / tipo",
        value: clientSegment,
        emptyValue: FILTER_ALL,
        options: CLIENT_SEGMENT_OPTIONS,
      },
      {
        type: "select",
        id: "dateRangeField",
        label: "Aplicar rango a",
        value: dateRangeField,
        emptyValue: "flaggedAt",
        options: DATE_RANGE_FIELD_OPTIONS,
      },
      {
        type: "dateRange",
        id: "date",
        label: "Rango de fechas",
        dateFrom,
        dateTo,
      },
    ],
    [statusFilter, clientSegment, dateRangeField, dateFrom, dateTo],
  );

  const handleListFiltersApply = useCallback((values: ListFilterValues) => {
    const status =
      typeof values.status === "string" ? values.status : FILTER_ALL;
    const segment =
      typeof values.clientSegment === "string"
        ? values.clientSegment
        : FILTER_ALL;
    const rangeField =
      values.dateRangeField === "saleCreatedAt" ||
      values.dateRangeField === "flaggedAt"
        ? values.dateRangeField
        : "flaggedAt";
    const date =
      values.date &&
      typeof values.date === "object" &&
      !Array.isArray(values.date)
        ? values.date
        : { dateFrom: "", dateTo: "" };

    setStatusFilter(status);
    setClientSegment(segment);
    setDateRangeField(rangeField);
    setDateFrom(date.dateFrom);
    setDateTo(date.dateTo);
  }, []);

  const selectedCount = selectedRowKeys.size;

  return (
    <Stack direction="column" spacing={3}>
      <Title
        title="Ventas en rojo"
        description="Ventas con 90 días o más sin entregar, pendientes de decisión de cancelación."
      />

      <Typography variant="body2" color="text.secondary">
        {totalRows === 1
          ? "1 registro en la cola"
          : `${totalRows} registros en la cola`}
      </Typography>

      <TabFilters
        tabs={[]}
        activeTab=""
        onTabChange={() => {}}
        showSearch
        searchValue={searchInput}
        onSearchChange={setSearchInput}
        searchPlaceholder="Buscar por folio o cliente"
        filterLayout="modal"
        listFilterFields={listFilterFields}
        onListFiltersApply={handleListFiltersApply}
        actions={
          selectedCount > 0
            ? [
                {
                  label:
                    selectedSaleIds.length === 1
                      ? "Cancelar seleccionada"
                      : `Cancelar seleccionadas (${selectedSaleIds.length})`,
                  onClick: () => setBulkCancelOpen(true),
                  variant: "outlined",
                  color: "error",
                  disabled:
                    selectedSaleIds.length === 0 || bulkCancelLoading,
                },
              ]
            : undefined
        }
      />

      {selectedCount > 0 ? (
        <Box>
          <Button
            variant="text"
            size="small"
            onClick={() => setSelectedRowKeys(new Set())}
            disabled={bulkCancelLoading}
          >
            Limpiar selección
          </Button>
        </Box>
      ) : null}

      <TableCrud
        columns={columns}
        rows={deliveries}
        loading={loading || bulkCancelLoading}
        rowKey="id"
        page={page}
        rowsPerPage={rowsPerPage}
        totalRows={totalRows}
        onPageChange={setPage}
        onRowsPerPageChange={setRowsPerPage}
        onRowClick={(row) => void router.push(`/ventas/${row.saleId}`)}
        emptyMessage="No hay ventas en rojo pendientes de revisión"
        actions={actions}
        sortField={sortField}
        sortOrder={sortOrder}
        onSortChange={handleSortChange}
        selectable
        selectedRowKeys={selectedRowKeys}
        onSelectedRowKeysChange={setSelectedRowKeys}
        minTableWidth={1400}
      />

      <ConfirmModal
        open={cancelTarget !== null}
        onClose={() => setCancelTarget(null)}
        onConfirm={async () => {
          if (!cancelTarget) return;
          await cancelMutation.mutateAsync(cancelTarget.saleId);
        }}
        loading={cancelMutation.isPending}
        title="Cancelar venta en rojo"
        description="Esta acción cancelará la venta y regresará la mercancía a stock. Esta decisión no se puede deshacer. ¿Deseas continuar?"
        confirmLabel="Cancelar venta"
        cancelLabel="Volver"
        confirmColor="error"
      />

      <ConfirmModal
        open={bulkCancelOpen}
        onClose={() => setBulkCancelOpen(false)}
        onConfirm={handleBulkCancel}
        loading={bulkCancelLoading}
        title="Cancelar ventas seleccionadas"
        description={
          selectedSaleIds.length === 1
            ? "Se cancelará 1 venta y la mercancía regresará a stock. Esta decisión no se puede deshacer."
            : `Se cancelarán ${selectedSaleIds.length} ventas y la mercancía regresará a stock. Esta decisión no se puede deshacer.`
        }
        confirmLabel={
          selectedSaleIds.length === 1
            ? "Cancelar venta"
            : `Cancelar ${selectedSaleIds.length} ventas`
        }
        cancelLabel="Volver"
        confirmColor="error"
      />
    </Stack>
  );
}
