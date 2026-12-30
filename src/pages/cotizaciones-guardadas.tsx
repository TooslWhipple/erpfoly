import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import { Box, Button, Stack } from "@mui/material";
import {
  Delete as DeleteIcon,
  PlayArrow as ResumeIcon,
  Visibility as ViewIcon,
} from "@mui/icons-material";
import { Title, TableCrud, TabFilters, StatusChip } from "@/components";
import type { ListFilterField, ListFilterValues } from "@/components/ListFilters";
import type { Column, RowAction } from "@/components/TableCrud";
import type { StatusChipVariant } from "@/components/StatusChip/styles";
import { usePaginatedList } from "@/hooks/usePaginatedList";
import { useDebouncedInput } from "@/hooks/useDebouncedValue";
import { cancelSale, getSales } from "@/services/ventas.service";
import { formatDate } from "@/utils/date";
import dayjs from "@/lib/dayjs";
import type {
  SaleFollowUpStatusFilter,
  SaleListItem,
  SaleListSortField,
  SaleListSortOrder,
  SalePaymentType,
} from "@/types/ventas.types";
import { QUOTATIONS_READ, SALES_UPDATE } from "@/lib/permissions";
import { useSnackbarStore } from "@/store/useSnackbarStore";
import {
  resolveQuotationFollowUpStatus,
  type QuotationFollowUpStatus,
} from "@/utils/quotationValidity";

const SEARCH_DEBOUNCE_MS = 300;
const FILTER_ALL = "all";

const PAYMENT_TYPE_LABELS: Record<SalePaymentType, string> = {
  CREDIT: "Crédito",
  CASH: "Contado",
  LAYAWAY: "Apartado",
  MSI: "Tarjeta a MSI",
};
const PAYMENT_TYPE_CHIP_VARIANTS: Record<SalePaymentType, StatusChipVariant> = {
  CREDIT: "warning",
  CASH: "success",
  LAYAWAY: "infoAlt",
  MSI: "info",
};

const FOLLOW_UP_LABELS: Record<QuotationFollowUpStatus, string> = {
  empty: "Sin artículos",
  vigente: "Vigente",
  por_vencer: "Por vencer",
  vencida: "Vencida",
};
const FOLLOW_UP_VARIANTS: Record<QuotationFollowUpStatus, StatusChipVariant> = {
  empty: "default",
  vigente: "success",
  por_vencer: "warning",
  vencida: "error",
};

const PAYMENT_TYPE_OPTIONS = [
  { value: FILTER_ALL, label: "Todos" },
  { value: "CASH", label: "Contado" },
  { value: "CREDIT", label: "Crédito" },
  { value: "LAYAWAY", label: "Apartado" },
  { value: "MSI", label: "Tarjeta a MSI" },
];

const FOLLOW_UP_OPTIONS = [
  { value: FILTER_ALL, label: "Todos" },
  { value: "empty", label: "Sin artículos" },
  { value: "expiring", label: "Por vencer" },
  { value: "expired", label: "Vencida" },
];

function formatItemCount(count: number): string {
  if (count === 1) return "1 artículo";
  return `${count} artículos`;
}

function formatRelativeCreatedAt(value: unknown): string {
  const d = dayjs(value as string | number | Date);
  if (!d.isValid()) return "—";
  const diffMin = dayjs().diff(d, "minute");
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const diffH = dayjs().diff(d, "hour");
  if (diffH < 24) return `Hace ${diffH} h`;
  return formatDate(d, "D MMM YYYY");
}

function formatValidityCell(row: SaleListItem): string {
  if (row.validUntil) {
    const d = dayjs(row.validUntil);
    if (d.isValid()) {
      return formatDate(d, "D MMM YYYY");
    }
  }
  if (typeof row.daysUntilExpiry === "number") {
    if (row.daysUntilExpiry < 0) {
      return `Vencida (${Math.abs(row.daysUntilExpiry)} d)`;
    }
    if (row.daysUntilExpiry === 0) return "Vence hoy";
    return `Vence en ${row.daysUntilExpiry} d`;
  }
  return "—";
}

export default function CotizacionesGuardadas() {
  const router = useRouter();
  const showSuccess = useSnackbarStore((s) => s.showSuccess);
  const showError = useSnackbarStore((s) => s.showError);

  const [sortField, setSortField] = useState<SaleListSortField>("createdAt");
  const [sortOrder, setSortOrder] = useState<SaleListSortOrder>("desc");
  const [paymentTypeFilter, setPaymentTypeFilter] = useState(FILTER_ALL);
  const [followUpFilter, setFollowUpFilter] = useState(FILTER_ALL);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selectedRowKeys, setSelectedRowKeys] = useState<Set<string | number>>(
    () => new Set(),
  );
  const [isDeleting, setIsDeleting] = useState(false);

  const listExtraParams = useMemo(() => {
    const params: {
      status: "DRAFT";
      sortField: SaleListSortField;
      sortOrder: SaleListSortOrder;
      paymentType?: SalePaymentType;
      followUpStatus?: SaleFollowUpStatusFilter;
      dateFrom?: string;
      dateTo?: string;
    } = {
      status: "DRAFT",
      sortField,
      sortOrder,
    };
    if (paymentTypeFilter !== FILTER_ALL) {
      params.paymentType = paymentTypeFilter as SalePaymentType;
    }
    if (followUpFilter !== FILTER_ALL) {
      params.followUpStatus = followUpFilter as SaleFollowUpStatusFilter;
    }
    if (dateFrom) params.dateFrom = dateFrom;
    if (dateTo) params.dateTo = dateTo;
    return params;
  }, [
    sortField,
    sortOrder,
    paymentTypeFilter,
    followUpFilter,
    dateFrom,
    dateTo,
  ]);

  const {
    data: cotizaciones,
    total: totalRows,
    page,
    rowsPerPage,
    search: searchValue,
    setPage,
    setRowsPerPage,
    setSearch,
    isLoading: loading,
    refetch,
  } = usePaginatedList<SaleListItem>({
    queryKey: ["sale-drafts"],
    queryFn: getSales,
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
  }, [
    paymentTypeFilter,
    followUpFilter,
    dateFrom,
    dateTo,
    sortField,
    sortOrder,
    setPage,
  ]);

  useEffect(() => {
    setSelectedRowKeys(new Set());
  }, [
    page,
    rowsPerPage,
    debouncedSearch,
    paymentTypeFilter,
    followUpFilter,
    dateFrom,
    dateTo,
    sortField,
    sortOrder,
  ]);

  const handleSortChange = useCallback((field: string, order: "asc" | "desc") => {
    setSortField(field as SaleListSortField);
    setSortOrder(order);
  }, []);

  const handleResume = useCallback(
    (row: SaleListItem) => {
      void router.push(`/cotizaciones/${row.id}`);
    },
    [router],
  );

  const deleteQuotations = useCallback(
    async (ids: number[]) => {
      if (ids.length === 0) return;
      setIsDeleting(true);
      try {
        const results = await Promise.all(
          ids.map(async (id) => {
            const result = await cancelSale(id);
            return { id, error: result.error };
          }),
        );
        const failed = results.filter((r) => r.error != null);
        const succeeded = results.length - failed.length;
        if (succeeded > 0) {
          showSuccess(
            succeeded === 1
              ? "Cotización eliminada correctamente."
              : `${succeeded} cotizaciones eliminadas correctamente.`,
          );
        }
        if (failed.length > 0) {
          showError(
            failed.length === 1
              ? (failed[0]?.error?.message ??
                "No se pudo eliminar la cotización.")
              : `${failed.length} cotizaciones no se pudieron eliminar.`,
          );
        }
        setSelectedRowKeys(new Set());
        refetch();
      } finally {
        setIsDeleting(false);
      }
    },
    [refetch, showError, showSuccess],
  );

  const handleDeleteOne = useCallback(
    (row: SaleListItem) => {
      const confirmed = window.confirm(
        `¿Eliminar la cotización #${row.id}? Esta acción no se puede deshacer.`,
      );
      if (!confirmed) return;
      void deleteQuotations([row.id]);
    },
    [deleteQuotations],
  );

  const handleBulkDelete = useCallback(() => {
    const ids = Array.from(selectedRowKeys)
      .map((key) => Number(key))
      .filter((id) => Number.isInteger(id) && id > 0);
    if (ids.length === 0) return;
    const confirmed = window.confirm(
      ids.length === 1
        ? `¿Eliminar la cotización #${ids[0]}? Esta acción no se puede deshacer.`
        : `¿Eliminar ${ids.length} cotizaciones seleccionadas? Esta acción no se puede deshacer.`,
    );
    if (!confirmed) return;
    void deleteQuotations(ids);
  }, [deleteQuotations, selectedRowKeys]);

  const listFilterFields: ListFilterField[] = useMemo(
    () => [
      {
        type: "select",
        id: "paymentType",
        label: "Tipo",
        value: paymentTypeFilter,
        emptyValue: FILTER_ALL,
        options: PAYMENT_TYPE_OPTIONS,
      },
      {
        type: "select",
        id: "followUp",
        label: "Estatus",
        value: followUpFilter,
        emptyValue: FILTER_ALL,
        options: FOLLOW_UP_OPTIONS,
      },
      {
        type: "dateRange",
        id: "date",
        label: "Fecha",
        dateFrom,
        dateTo,
      },
    ],
    [paymentTypeFilter, followUpFilter, dateFrom, dateTo],
  );

  const handleListFiltersApply = useCallback((values: ListFilterValues) => {
    const paymentType =
      typeof values.paymentType === "string" ? values.paymentType : FILTER_ALL;
    const followUp =
      typeof values.followUp === "string" ? values.followUp : FILTER_ALL;
    const date =
      values.date &&
      typeof values.date === "object" &&
      !Array.isArray(values.date)
        ? values.date
        : { dateFrom: "", dateTo: "" };

    setPaymentTypeFilter(paymentType);
    setFollowUpFilter(followUp);
    setDateFrom(date.dateFrom);
    setDateTo(date.dateTo);
  }, []);

  const columns: Column<SaleListItem>[] = useMemo(
    () => [
      {
        id: "id",
        label: "ID",
        size: "xs",
        sortable: true,
      },
      {
        id: "status",
        label: "Estatus",
        size: "md",
        format: (_value, row) => {
          const followUp = resolveQuotationFollowUpStatus({
            itemCount: row.itemCount,
            daysUntilExpiry: row.daysUntilExpiry,
          });
          return (
            <StatusChip
              label={FOLLOW_UP_LABELS[followUp]}
              size="small"
              variant={FOLLOW_UP_VARIANTS[followUp]}
            />
          );
        },
      },
      {
        id: "itemCount",
        label: "Nº artículos",
        size: "sm",
        sortable: true,
        format: (value) =>
          formatItemCount(typeof value === "number" ? value : 0),
      },
      {
        id: "clientName",
        label: "Cliente",
        size: "lg",
        truncate: true,
        sortable: true,
        format: (value) =>
          value == null || value === "" ? "—" : String(value),
      },
      {
        id: "sellerName",
        label: "Vendedor",
        size: "md",
        truncate: true,
        sortable: true,
        format: (value) =>
          value == null || value === "" ? "—" : String(value),
      },
      {
        id: "totalAmount",
        label: "Monto total",
        size: "md",
        type: "currency",
        align: "right",
        sortable: true,
      },
      {
        id: "createdAt",
        label: "Fecha",
        size: "lg",
        sortable: true,
        format: (value) => formatRelativeCreatedAt(value),
      },
      {
        id: "validUntil",
        label: "Vigencia",
        size: "md",
        format: (_value, row) => formatValidityCell(row),
      },
      {
        id: "paymentType",
        label: "Tipo",
        size: "sm",
        format: (value) => {
          const type = value as SalePaymentType;
          const label = PAYMENT_TYPE_LABELS[type] ?? String(value ?? "—");
          return (
            <StatusChip
              label={label}
              size="small"
              variant={PAYMENT_TYPE_CHIP_VARIANTS[type] ?? "default"}
            />
          );
        },
      },
    ],
    [],
  );

  const actions: RowAction<SaleListItem>[] = useMemo(
    () => [
      {
        id: "ver",
        label: "Ver cotización",
        icon: <ViewIcon fontSize="small" />,
        onClick: handleResume,
        permission: QUOTATIONS_READ,
      },
      {
        id: "retomar",
        label: "Retomar",
        icon: <ResumeIcon fontSize="small" />,
        onClick: handleResume,
        permission: QUOTATIONS_READ,
      },
      {
        id: "eliminar",
        label: "Eliminar",
        icon: <DeleteIcon fontSize="small" />,
        onClick: handleDeleteOne,
        permission: SALES_UPDATE,
      },
    ],
    [handleDeleteOne, handleResume],
  );

  const selectedCount = selectedRowKeys.size;

  return (
    <Stack direction="column" spacing={3}>
      <Title title="Cotizaciones guardadas" />

      <TabFilters
        tabs={[]}
        activeTab=""
        onTabChange={() => {}}
        showSearch
        searchValue={searchInput}
        onSearchChange={setSearchInput}
        searchPlaceholder="Buscar por ID, cliente o vendedor"
        filterLayout="modal"
        listFilterFields={listFilterFields}
        onListFiltersApply={handleListFiltersApply}
        actions={
          selectedCount > 0
            ? [
                {
                  label:
                    selectedCount === 1
                      ? "Eliminar seleccionada"
                      : `Eliminar seleccionadas (${selectedCount})`,
                  onClick: handleBulkDelete,
                  variant: "outlined",
                  color: "error",
                  disabled: isDeleting,
                  permission: SALES_UPDATE,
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
            disabled={isDeleting}
          >
            Limpiar selección
          </Button>
        </Box>
      ) : null}

      <TableCrud
        columns={columns}
        rows={cotizaciones}
        actions={actions}
        loading={loading || isDeleting}
        rowKey="id"
        page={page}
        rowsPerPage={rowsPerPage}
        totalRows={totalRows}
        onPageChange={setPage}
        onRowsPerPageChange={setRowsPerPage}
        emptyMessage="No hay cotizaciones guardadas"
        onRowClick={handleResume}
        sortField={sortField}
        sortOrder={sortOrder}
        onSortChange={handleSortChange}
        selectable
        selectedRowKeys={selectedRowKeys}
        onSelectedRowKeysChange={setSelectedRowKeys}
        minTableWidth={1200}
      />
    </Stack>
  );
}
