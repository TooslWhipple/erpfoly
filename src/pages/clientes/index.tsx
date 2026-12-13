import { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/router";
import { Visibility as ViewIcon, Store as StoreIcon } from "@mui/icons-material";
import { useQuery } from "@tanstack/react-query";
import { StatusChip, Title, TabFilters, TableCrud } from "@/components";
import type { Column, RowAction } from "@/components";
import type { StatusChipVariant } from "@/components/TableCrud";
import type { ListFilterField, ListFilterValues } from "@/components/ListFilters";
import {
  CLIENT_STATUS_LABELS,
  CLIENT_STATUS_VARIANTS,
} from "@/utils/clientStatus";
import { CUSTOMERS_READ, CUSTOMERS_UPDATE } from "@/lib/permissions";
import { usePaginatedList } from "@/hooks/usePaginatedList";
import { useDebouncedInput } from "@/hooks/useDebouncedValue";
import {
  getClients,
  CLIENT_ORIGIN_BRANCH_UNASSIGNED,
  type Client,
  type ClientSortField,
  type ClientSortOrder,
  type ClientCreditStatus,
  type ClientStatus,
  type ClientType,
} from "@/services/clients.service";
import { getBranchesCatalog } from "@/services/branches.service";
import { Stack } from "@mui/material";
import { AssignClientOriginBranchModal } from "./components/AssignClientOriginBranchModal";

const SEARCH_DEBOUNCE_MS = 300;
const STATUS_FILTER_ALL = "all";
const CLIENT_TYPE_FILTER_ALL = "all";
const ORIGIN_BRANCH_FILTER_ALL = "";
const ORIGIN_BRANCH_FILTER_UNASSIGNED = String(CLIENT_ORIGIN_BRANCH_UNASSIGNED);

type StatusFilter = typeof STATUS_FILTER_ALL | ClientStatus;
type ClientTypeFilter = typeof CLIENT_TYPE_FILTER_ALL | ClientType;

const CREDIT_STATUS_LABELS = {
  ACTIVE: "Al corriente",
  MOROSO: "Moroso",
} as const;

const CREDIT_STATUS_VARIANTS: Record<
  keyof typeof CREDIT_STATUS_LABELS,
  StatusChipVariant
> = {
  ACTIVE: "success",
  MOROSO: "error",
};

const CLIENT_TYPE_CHIP_LABELS: Record<ClientType, string> = {
  CASH: "Contado",
  CREDIT: "Crédito",
};

const CLIENT_TYPE_CHIP_VARIANTS: Record<ClientType, StatusChipVariant> = {
  CASH: "info",
  CREDIT: "warning",
};

const STATUS_FILTER_OPTIONS = [
  { label: "Todos", value: STATUS_FILTER_ALL },
  ...(
    Object.entries(CLIENT_STATUS_LABELS) as Array<[ClientStatus, string]>
  ).map(([value, label]) => ({ label, value })),
];

const CLIENT_TYPE_FILTER_OPTIONS = [
  { label: "Todos", value: CLIENT_TYPE_FILTER_ALL },
  ...(
    Object.entries(CLIENT_TYPE_CHIP_LABELS) as Array<[ClientType, string]>
  ).map(([value, label]) => ({ label, value })),
];

const columns: Column<Client>[] = [
  {
    id: "id",
    label: "ID",
    type: "number",
    size: "xs",
    sortable: true,
  },
  {
    id: "fullName",
    label: "Nombre",
    type: "text",
    size: "xl",
    sortable: true,
  },
  {
    id: "phoneNumber",
    label: "Teléfono",
    type: "text",
    size: "md",
  },
  {
    id: "email",
    label: "Correo electrónico",
    type: "text",
    size: "lg",
  },
  {
    id: "originBranch",
    label: "Sucursal de origen",
    size: "md",
    truncate: true,
    format: (_value, row) => row.originBranch?.name?.trim() || "Sin asignar",
  },
  {
    id: "clientType",
    label: "Tipo",
    type: "chip",
    size: "sm",
    chipLabelMap: CLIENT_TYPE_CHIP_LABELS,
    chipVariantMap: CLIENT_TYPE_CHIP_VARIANTS,
  },
  {
    id: "status",
    label: "Estatus",
    type: "chip",
    size: "sm",
    chipLabelMap: CLIENT_STATUS_LABELS,
    chipVariantMap: CLIENT_STATUS_VARIANTS,
  },
  {
    id: "creditStatus",
    label: "Estatus de crédito",
    size: "md",
    format: (value, row) => {
      if (row.clientType === "CASH") {
        return "—";
      }
      if (value == null) {
        return "—";
      }
      const key = String(value) as ClientCreditStatus;
      if (key !== "ACTIVE" && key !== "MOROSO") {
        return "—";
      }
      return (
        <StatusChip
          label={CREDIT_STATUS_LABELS[key]}
          variant={CREDIT_STATUS_VARIANTS[key]}
          size="small"
        />
      );
    },
  },
  {
    id: "primaryAddressFormatted",
    label: "Domicilio",
    size: "xl",
    truncate: true,
  },
];

export default function Clientes() {
  const router = useRouter();
  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>(STATUS_FILTER_ALL);
  const [clientTypeFilter, setClientTypeFilter] =
    useState<ClientTypeFilter>(CLIENT_TYPE_FILTER_ALL);
  const [sortField, setSortField] = useState<ClientSortField>("fullName");
  const [sortOrder, setSortOrder] = useState<ClientSortOrder>("asc");
  const [originBranchFilter, setOriginBranchFilter] = useState(
    ORIGIN_BRANCH_FILTER_ALL,
  );
  const [assignModalClient, setAssignModalClient] = useState<Client | null>(
    null,
  );

  const { data: branches = [] } = useQuery({
    queryKey: ["branches", "catalog", "clients-list-filter"],
    queryFn: () => getBranchesCatalog(),
    staleTime: 5 * 60 * 1000,
  });

  const listExtraParams = useMemo(() => {
    const params: {
      status?: ClientStatus;
      client_type?: ClientType;
      sortField: ClientSortField;
      sortOrder: ClientSortOrder;
      origin_branch_id?: number;
    } = {
      sortField,
      sortOrder,
    };
    if (statusFilter !== STATUS_FILTER_ALL) {
      params.status = statusFilter;
    }
    if (clientTypeFilter !== CLIENT_TYPE_FILTER_ALL) {
      params.client_type = clientTypeFilter;
    }
    if (originBranchFilter !== ORIGIN_BRANCH_FILTER_ALL) {
      params.origin_branch_id = Number(originBranchFilter);
    }
    return params;
  }, [statusFilter, clientTypeFilter, sortField, sortOrder, originBranchFilter]);

  const {
    data: clients,
    total: totalRows,
    page,
    rowsPerPage,
    search: searchValue,
    setPage,
    setRowsPerPage,
    setSearch,
    isLoading: loading,
  } = usePaginatedList<Client>({
    queryKey: ["clients"],
    queryFn: getClients,
    initialPage: 0,
    initialRowsPerPage: 10,
    initialSearch: "",
    extraParams: listExtraParams,
  });

  useEffect(() => {
    setPage(0);
  }, [
    statusFilter,
    clientTypeFilter,
    sortField,
    sortOrder,
    originBranchFilter,
    setPage,
  ]);

  const [searchInput, setSearchInput, debouncedSearch] = useDebouncedInput(
    searchValue,
    SEARCH_DEBOUNCE_MS,
  );

  useEffect(() => {
    setSearch(debouncedSearch);
  }, [debouncedSearch, setSearch]);

  const handleSortChange = useCallback(
    (field: string, order: ClientSortOrder) => {
      setSortField(field as ClientSortField);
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
        emptyValue: STATUS_FILTER_ALL,
        options: STATUS_FILTER_OPTIONS,
      },
      {
        type: "select",
        id: "clientType",
        label: "Tipo",
        value: clientTypeFilter,
        emptyValue: CLIENT_TYPE_FILTER_ALL,
        options: CLIENT_TYPE_FILTER_OPTIONS,
      },
      {
        type: "select",
        id: "originBranch",
        label: "Sucursal de origen",
        value: originBranchFilter,
        emptyValue: ORIGIN_BRANCH_FILTER_ALL,
        options: branchFilterOptions,
      },
    ],
    [statusFilter, clientTypeFilter, originBranchFilter, branchFilterOptions],
  );

  const handleListFiltersApply = useCallback((values: ListFilterValues) => {
    const status =
      typeof values.status === "string" ? values.status : STATUS_FILTER_ALL;
    const clientType =
      typeof values.clientType === "string"
        ? values.clientType
        : CLIENT_TYPE_FILTER_ALL;
    const origin =
      typeof values.originBranch === "string"
        ? values.originBranch
        : ORIGIN_BRANCH_FILTER_ALL;

    setStatusFilter(status as StatusFilter);
    setClientTypeFilter(clientType as ClientTypeFilter);
    setOriginBranchFilter(origin);
  }, []);

  const rowActions: RowAction<Client>[] = [
    {
      id: "view",
      label: "Ver detalles",
      icon: <ViewIcon />,
      onClick: (row) => router.push(`/clientes/${row.id}`),
      permission: CUSTOMERS_READ,
    },
    {
      id: "assign-origin-branch",
      label: "Asignar sucursal",
      icon: <StoreIcon />,
      onClick: (row) => setAssignModalClient(row),
      permission: CUSTOMERS_UPDATE,
    },
  ];

  return (
    <Stack direction="column" spacing={3}>
      <Title title="Clientes" />
      <TabFilters
        tabs={[]}
        activeTab=""
        onTabChange={() => undefined}
        showSearch
        searchValue={searchInput}
        onSearchChange={setSearchInput}
        searchPlaceholder="Buscar por nombre, teléfono o correo..."
        filterLayout="modal"
        listFilterFields={listFilterFields}
        onListFiltersApply={handleListFiltersApply}
      />
      <TableCrud
        columns={columns}
        rows={clients}
        actions={rowActions}
        loading={loading}
        rowKey="id"
        page={page}
        rowsPerPage={rowsPerPage}
        totalRows={totalRows}
        onPageChange={setPage}
        onRowsPerPageChange={setRowsPerPage}
        onRowClick={(row) => router.push(`/clientes/${row.id}`)}
        sortField={sortField}
        sortOrder={sortOrder}
        onSortChange={handleSortChange}
        emptyMessage="No hay clientes registrados"
      />
      {assignModalClient ? (
        <AssignClientOriginBranchModal
          open
          clientId={assignModalClient.id}
          currentBranchId={assignModalClient.originBranch?.id ?? null}
          onClose={() => setAssignModalClient(null)}
        />
      ) : null}
    </Stack>
  );
}
