import { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/router";
import { Button, Stack, Typography } from "@mui/material";
import numeral from "numeral";
import { useQuery } from "@tanstack/react-query";
import { Title, TabFilters, TableCrud, ConfirmModal } from "@/components";
import type { ListFilterField, ListFilterValues } from "@/components/ListFilters";
import type {
  Column,
  RowAction,
  StatusChipVariant,
} from "@/components/TableCrud";
import { usePaginatedList } from "@/hooks/usePaginatedList";
import { useDebouncedInput } from "@/hooks/useDebouncedValue";
import { usePermissions } from "@/hooks/usePermissions";
import { useSnackbarStore } from "@/store/useSnackbarStore";
import { getApiErrorMessage } from "@/lib/axios";
import {
  getCreditApplications,
  bulkDeleteCreditApplications,
  CREDIT_APPLICATION_ORIGIN_BRANCH_UNASSIGNED,
  type CreditApplicationListItem,
  type CreditApplicationListStatusTab,
  type CreditApplicationSortField,
  type CreditApplicationSortOrder,
  type CreditApplicationStatus,
  type CreditApplicationStatusTabCounts,
  type CreditApplicationTypeCode,
} from "@/services/creditApplicationList.service";
import { getBranchesCatalog } from "@/services/branches.service";
import { formatDate } from "@/utils/date";
import {
  CREDIT_APPLICATIONS_READ,
  CREDIT_APPLICATIONS_UPDATE,
} from "@/lib/permissions";

const SEARCH_DEBOUNCE_MS = 300;
const ORIGIN_BRANCH_FILTER_ALL = "";
const ORIGIN_BRANCH_FILTER_UNASSIGNED = String(
  CREDIT_APPLICATION_ORIGIN_BRANCH_UNASSIGNED,
);

const EMPTY_STATUS_COUNTS: CreditApplicationStatusTabCounts = {
  all: 0,
  draft: 0,
  in_review: 0,
  approved: 0,
  rejected: 0,
};

const STATUS_FILTER_OPTIONS: Array<{
  label: string;
  value: CreditApplicationListStatusTab;
}> = [
    { label: "Todas", value: "all" },
    { label: "Borradores", value: "draft" },
    { label: "Pendiente", value: "in_review" },
    { label: "Aceptadas", value: "approved" },
    { label: "Rechazadas", value: "rejected" },
  ];

const STATUS_CHIP_LABELS: Record<CreditApplicationStatus, string> = {
  DRAFT: "Borrador",
  SUBMITTED: "Enviada",
  IN_REVIEW: "Pendiente",
  APPROVED: "Aceptada",
  REJECTED: "Rechazada",
  CANCELLED: "Cancelada",
};

const STATUS_CHIP_VARIANTS: Record<CreditApplicationStatus, StatusChipVariant> =
{
  DRAFT: "default",
  SUBMITTED: "default",
  IN_REVIEW: "default",
  APPROVED: "success",
  REJECTED: "error",
  CANCELLED: "error",
};

const TIPO_CHIP_LABELS: Record<CreditApplicationTypeCode, string> = {
  NEW: "Nuevo",
  LINE_INCREASE: "Aumento",
};

const TIPO_CHIP_VARIANTS: Record<CreditApplicationTypeCode, StatusChipVariant> =
{
  NEW: "nuevo",
  LINE_INCREASE: "aumento",
};

function isIncompleteDraft(row: CreditApplicationListItem): boolean {
  return (
    row.status === "DRAFT" &&
    !row.fullName.trim() &&
    (row.phone == null || row.phone.trim() === "")
  );
}

export default function SolicitudesCredito() {
  const router = useRouter();
  const { hasPermission } = usePermissions();
  const canUpdate = hasPermission(CREDIT_APPLICATIONS_UPDATE);
  const showSuccess = useSnackbarStore((s) => s.showSuccess);
  const showError = useSnackbarStore((s) => s.showError);

  const [statusFilter, setStatusFilter] =
    useState<CreditApplicationListStatusTab>("all");
  const [sortField, setSortField] =
    useState<CreditApplicationSortField>("requestedAt");
  const [sortOrder, setSortOrder] =
    useState<CreditApplicationSortOrder>("desc");
  const [applicationType, setApplicationType] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [originBranchFilter, setOriginBranchFilter] = useState(
    ORIGIN_BRANCH_FILTER_ALL,
  );
  const [selectedRowKeys, setSelectedRowKeys] = useState<
    Set<string | number>
  >(new Set());
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const { data: branches = [] } = useQuery({
    queryKey: ["branches", "catalog", "credit-applications-list-filter"],
    queryFn: () => getBranchesCatalog(),
    staleTime: 5 * 60 * 1000,
  });

  const listExtraParams = useMemo(() => {
    const params: {
      statusTab?: CreditApplicationListStatusTab;
      sortField: CreditApplicationSortField;
      sortOrder: CreditApplicationSortOrder;
      applicationTypeCode?: CreditApplicationTypeCode;
      dateFrom?: string;
      dateTo?: string;
      origin_branch_id?: number;
    } = {
      sortField,
      sortOrder,
    };
    if (statusFilter !== "all") {
      params.statusTab = statusFilter;
    }
    if (applicationType !== "all") {
      params.applicationTypeCode = applicationType as CreditApplicationTypeCode;
    }
    if (dateFrom) {
      params.dateFrom = dateFrom;
    }
    if (dateTo) {
      params.dateTo = dateTo;
    }
    if (originBranchFilter !== ORIGIN_BRANCH_FILTER_ALL) {
      params.origin_branch_id = Number(originBranchFilter);
    }
    return params;
  }, [
    statusFilter,
    sortField,
    sortOrder,
    applicationType,
    dateFrom,
    dateTo,
    originBranchFilter,
  ]);

  const {
    data: solicitudes,
    total: totalRows,
    page,
    rowsPerPage,
    search: searchValue,
    setPage,
    setRowsPerPage,
    setSearch,
    isLoading: loading,
    refetch,
    statusTabCounts,
  } = usePaginatedList<CreditApplicationListItem>({
    queryKey: ["credit-applications"],
    queryFn: (params) =>
      getCreditApplications({
        page: params.page,
        limit: params.limit,
        search: typeof params.search === "string" ? params.search : undefined,
        statusTab:
          typeof params.statusTab === "string"
            ? (params.statusTab as CreditApplicationListStatusTab)
            : undefined,
        sortField:
          typeof params.sortField === "string"
            ? (params.sortField as CreditApplicationSortField)
            : undefined,
        sortOrder:
          params.sortOrder === "asc" || params.sortOrder === "desc"
            ? params.sortOrder
            : undefined,
        applicationTypeCode:
          params.applicationTypeCode === "NEW" ||
            params.applicationTypeCode === "LINE_INCREASE"
            ? params.applicationTypeCode
            : undefined,
        dateFrom:
          typeof params.dateFrom === "string" ? params.dateFrom : undefined,
        dateTo: typeof params.dateTo === "string" ? params.dateTo : undefined,
        origin_branch_id:
          typeof params.origin_branch_id === "number"
            ? params.origin_branch_id
            : undefined,
      }),
    initialPage: 0,
    initialRowsPerPage: 10,
    initialSearch: "",
    extraParams: listExtraParams,
  });

  const statusCounts = useMemo(
    () => ({
      ...EMPTY_STATUS_COUNTS,
      ...(statusTabCounts as CreditApplicationStatusTabCounts | undefined),
    }),
    [statusTabCounts],
  );

  const statusSelectOptions = useMemo(
    () =>
      STATUS_FILTER_OPTIONS.map((option) => ({
        value: option.value,
        label: `${option.label} (${statusCounts[option.value]})`,
      })),
    [statusCounts],
  );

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
    statusFilter,
    sortField,
    sortOrder,
    applicationType,
    dateFrom,
    dateTo,
    originBranchFilter,
    setPage,
  ]);

  useEffect(() => {
    setSelectedRowKeys(new Set());
  }, [
    statusFilter,
    debouncedSearch,
    applicationType,
    dateFrom,
    dateTo,
    originBranchFilter,
  ]);

  const handleSortChange = useCallback(
    (field: string, order: CreditApplicationSortOrder) => {
      setSortField(field as CreditApplicationSortField);
      setSortOrder(order);
    },
    [],
  );

  const branchFilterOptions = useMemo(
    () => [
      { label: "Sin sucursal asignada", value: ORIGIN_BRANCH_FILTER_UNASSIGNED },
      ...branches.map((branch) => ({
        label: branch.name,
        value: String(branch.id),
      })),
    ],
    [branches],
  );

  const listFilterFields: ListFilterField[] = useMemo(
    () => [
      {
        type: "select",
        id: "status",
        label: "Estatus",
        value: statusFilter,
        emptyValue: "all",
        options: statusSelectOptions,
      },
      {
        type: "select",
        id: "type",
        label: "Tipo",
        value: applicationType,
        emptyValue: "all",
        options: [
          { label: "Todos", value: "all" },
          { label: "Nuevo", value: "NEW" },
          { label: "Aumento", value: "LINE_INCREASE" },
        ],
      },
      {
        type: "select",
        id: "originBranch",
        label: "Sucursal de origen",
        value: originBranchFilter,
        emptyValue: ORIGIN_BRANCH_FILTER_ALL,
        options: branchFilterOptions,
      },
      {
        type: "dateRange",
        id: "requestedAt",
        label: "Fecha de solicitud",
        dateFrom,
        dateTo,
      },
    ],
    [
      statusFilter,
      applicationType,
      originBranchFilter,
      dateFrom,
      dateTo,
      statusSelectOptions,
      branchFilterOptions,
    ],
  );

  const handleListFiltersApply = useCallback((values: ListFilterValues) => {
    const status =
      typeof values.status === "string"
        ? (values.status as CreditApplicationListStatusTab)
        : "all";
    const type = typeof values.type === "string" ? values.type : "all";
    const origin =
      typeof values.originBranch === "string"
        ? values.originBranch
        : ORIGIN_BRANCH_FILTER_ALL;
    const date =
      values.requestedAt &&
        typeof values.requestedAt === "object" &&
        !Array.isArray(values.requestedAt)
        ? values.requestedAt
        : { dateFrom: "", dateTo: "" };

    setStatusFilter(status);
    setApplicationType(type);
    setOriginBranchFilter(origin);
    setDateFrom(date.dateFrom);
    setDateTo(date.dateTo);
  }, []);

  const handleEditar = (row: CreditApplicationListItem) => {
    void router.push(`/solicitudes-credito/${row.id}`);
  };

  const handleVerDetalle = (row: CreditApplicationListItem) => {
    void router.push(`/solicitudes-credito/${row.id}/revision`);
  };

  const handleConfirmBulkDelete = async () => {
    const ids = [...selectedRowKeys]
      .map((key) => Number(key))
      .filter((id) => Number.isInteger(id) && id > 0);
    if (ids.length === 0) {
      setConfirmDeleteOpen(false);
      return;
    }
    setDeleteLoading(true);
    try {
      const result = await bulkDeleteCreditApplications(ids);
      if (result.error) {
        throw new Error(result.error.message);
      }
      const deleted = result.data?.deletedCount ?? 0;
      showSuccess(
        deleted === 1
          ? "Se eliminó 1 borrador"
          : `Se eliminaron ${deleted} borradores`,
      );
      setSelectedRowKeys(new Set());
      setConfirmDeleteOpen(false);
      refetch();
    } catch (error) {
      showError(
        getApiErrorMessage(error) || "No se pudieron eliminar los borradores",
      );
    } finally {
      setDeleteLoading(false);
    }
  };

  const columns: Column<CreditApplicationListItem>[] = [
    {
      id: "id",
      label: "ID",
      type: "id",
      size: "xs",
      sortable: true,
    },
    {
      id: "fullName",
      label: "Nombre",
      size: "xl",
      truncate: true,
      sortable: true,
      format: (value, row) => {
        if (isIncompleteDraft(row)) {
          return (
            <Typography
              component="span"
              variant="body2"
              color="text.secondary"
              fontStyle="italic"
            >
              Incompleto
            </Typography>
          );
        }
        if (value == null || value === "") {
          return "—";
        }
        return String(value);
      },
    },
    {
      id: "phone",
      label: "Teléfono",
      size: "md",
      format: (value) => (value == null || value === "" ? "—" : String(value)),
    },
    {
      id: "requestedAt",
      label: "Solicitado",
      size: "lg",
      sortable: true,
      format: (value) => formatDate(String(value ?? ""), "datetimeShort12h"),
    },
    {
      id: "status",
      label: "Estatus",
      size: "sm",
      type: "chip",
      chipLabelMap: STATUS_CHIP_LABELS,
      chipVariantMap: STATUS_CHIP_VARIANTS,
      sortable: true,
    },
    {
      id: "applicationTypeCode",
      label: "Tipo",
      size: "sm",
      type: "chip",
      chipLabelMap: TIPO_CHIP_LABELS,
      chipVariantMap: TIPO_CHIP_VARIANTS,
    },
    {
      id: "originBranch",
      label: "Sucursal",
      size: "xl",
      truncate: true,
      format: (_value, row) => row.originBranch?.name?.trim() || "—",
    },
    {
      id: "formattedAddress",
      label: "Domicilio",
      size: "xl",
      truncate: true,
      format: (value) => (value == null || value === "" ? "—" : String(value)),
    },
    {
      id: "approvedCreditLineAmount",
      label: "Línea aprobada",
      size: "md",
      type: "currency",
      align: "right",
      format: (value) => {
        if (typeof value !== "number") {
          return "—";
        }
        return `$${numeral(value).format("0,0.00")}`;
      },
    },
  ];

  const actions: RowAction<CreditApplicationListItem>[] = [
    {
      id: "ver",
      label: "Ver detalle",
      onClick: handleVerDetalle,
      permission: CREDIT_APPLICATIONS_UPDATE,
    },
    {
      id: "editar",
      label: "Editar",
      onClick: handleEditar,
      permission: CREDIT_APPLICATIONS_READ,
    },
  ];

  const selectionEnabled = statusFilter === "draft" && canUpdate;

  return (
    <Stack direction="column" spacing={3}>
      <Title title="Solicitudes de crédito" />

      <TabFilters
        tabs={[]}
        activeTab=""
        onTabChange={() => undefined}
        showSearch
        searchValue={searchInput}
        onSearchChange={setSearchInput}
        searchPlaceholder="Buscar por ID, nombre o teléfono..."
        filterLayout="modal"
        listFilterFields={listFilterFields}
        onListFiltersApply={handleListFiltersApply}
      />

      {selectionEnabled && selectedRowKeys.size > 0 && (
        <Stack direction="row" spacing={2} alignItems="center">
          <Typography variant="body2" color="text.secondary">
            {selectedRowKeys.size} seleccionado
            {selectedRowKeys.size === 1 ? "" : "s"}
          </Typography>
          <Button
            variant="outlined"
            color="error"
            size="small"
            onClick={() => setConfirmDeleteOpen(true)}
          >
            Eliminar seleccionados
          </Button>
        </Stack>
      )}

      <TableCrud
        columns={columns}
        rows={solicitudes}
        actions={actions}
        loading={loading}
        rowKey="id"
        page={page}
        rowsPerPage={rowsPerPage}
        totalRows={totalRows}
        onPageChange={setPage}
        onRowsPerPageChange={setRowsPerPage}
        emptyMessage="No hay solicitudes de crédito"
        onRowClick={handleVerDetalle}
        sortField={sortField}
        sortOrder={sortOrder}
        onSortChange={handleSortChange}
        selectable={selectionEnabled}
        selectedRowKeys={selectionEnabled ? selectedRowKeys : undefined}
        onSelectedRowKeysChange={
          selectionEnabled ? setSelectedRowKeys : undefined
        }
      />

      <ConfirmModal
        open={confirmDeleteOpen}
        onClose={() => {
          if (!deleteLoading) {
            setConfirmDeleteOpen(false);
          }
        }}
        onConfirm={() => {
          void handleConfirmBulkDelete();
        }}
        loading={deleteLoading}
        title="Eliminar borradores"
        description={`Se eliminarán ${selectedRowKeys.size} borrador${selectedRowKeys.size === 1 ? "" : "es"
          }. Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        cancelLabel="Cancelar"
        type="error"
      />
    </Stack>
  );
}
