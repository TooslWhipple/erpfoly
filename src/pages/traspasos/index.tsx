import { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/router";
import { Edit as EditIcon, Visibility as VisibilityIcon } from "@mui/icons-material";
import { useTheme } from "@mui/material/styles";
import { Title, TabFilters, TableCrud, StatusChip, BranchSelectionModal } from "@/components";
import type { ListFilterField, ListFilterValues } from "@/components/ListFilters";
import type { Column, RowAction } from "@/components/TableCrud";
import type { BranchOrderStatus } from "@/types/solicitudes.types";
import type {
  TransferListItem,
  TransferListSortField,
  TransferListSortOrder,
  TransferStats,
} from "@/types/transfers.types";
import { getTransfers, getTransferStats } from "@/services/transfers.service";
import {
  getBranchesCatalog,
  type BranchCatalogItem,
} from "@/services/branches.service";
import {
  mapBranchOrderStatus,
  getBranchOrderStatusLabel,
  getBranchOrderStatusVariant,
  getTransferListFilters,
  isBranchOrderEditable,
  isTransferDeliveryIncomplete,
  toTransferListSortField,
  TRANSFER_FILTER_DRAFT,
  TRANSFER_FILTER_PENDING,
  TRANSFER_TAB_ALL,
  TRANSFER_TAB_CANCELLED,
  TRANSFER_TAB_DELIVERED,
  TRANSFER_TAB_INCIDENT,
  TRANSFER_TAB_IN_COURSE,
  TRANSFER_TAB_TO_RECEIVE,
  TRANSFER_TAB_TO_SHIP,
} from "@/utils/branchRequest";
import { Stack, Typography } from "@mui/material";
import { TRASPASOS_CREATE, TRASPASOS_EDIT, TRASPASOS_READ } from "@/lib/permissions";
import dayjs from "@/lib/dayjs";
import { formatDateOnly } from "@/utils/date";
import { usePaginatedList } from "@/hooks/usePaginatedList";
import { useDebouncedInput } from "@/hooks/useDebouncedValue";

const SEARCH_DEBOUNCE_MS = 300;
const TRANSFER_TYPE_ALL = "all";
const TRANSFER_TYPE_REGULAR = "regular";
const TRANSFER_TYPE_SALE = "sale";

interface BranchOrder {
  id: number;
  folio: string;
  date: string | Date;
  originBranch: string;
  branch: string;
  requestedBy: string;
  requestedItems: number;
  deliveredItems: number | null;
  saleFolio: string | null;
  status: BranchOrderStatus;
  openIncidents: number;
}

function mapBackendOrderToBranchOrder(order: TransferListItem): BranchOrder {
  const totalRequested = order.order_items.reduce(
    (sum, item) => sum + item.requested_quantity,
    0,
  );
  const totalDelivered = order.order_items.reduce(
    (sum, item) => sum + item.delivered_quantity,
    0,
  );

  return {
    id: order.id,
    folio: order.folio,
    date: dayjs.utc(order.order_date).toDate(),
    originBranch: order.origin_branch?.name ?? "—",
    branch: order.branch?.name ?? "Sin sucursal",
    requestedBy: order.created_by_user
      ? `${order.created_by_user.first_name} ${order.created_by_user.last_name}`
      : "—",
    requestedItems: totalRequested,
    deliveredItems: totalDelivered > 0 ? totalDelivered : null,
    saleFolio: order.sale_folio,
    status: mapBranchOrderStatus(order.status),
    openIncidents: order.open_incidents,
  };
}

export default function TraspasosPage() {
  const router = useRouter();
  const theme = useTheme();

  const [activeTab, setActiveTab] = useState(TRANSFER_TAB_ALL);
  const [originBranchId, setOriginBranchId] = useState("");
  const [destinationBranchId, setDestinationBranchId] = useState("");
  const [transferType, setTransferType] = useState(TRANSFER_TYPE_ALL);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortField, setSortField] = useState<TransferListSortField>("date");
  const [sortOrder, setSortOrder] = useState<TransferListSortOrder>("desc");
  const [stats, setStats] = useState<TransferStats | null>(null);
  const [branches, setBranches] = useState<BranchCatalogItem[]>([]);
  const [branchModalOpen, setBranchModalOpen] = useState(false);

  const listExtraParams = useMemo(() => {
    const params: Record<string, unknown> = {
      ...getTransferListFilters(activeTab),
      sortField,
      sortOrder,
    };
    if (originBranchId) {
      params.origin_branch_id = Number(originBranchId);
    }
    if (destinationBranchId) {
      params.destination_branch_id = Number(destinationBranchId);
    }
    if (transferType === TRANSFER_TYPE_REGULAR) {
      params.linked = false;
    } else if (transferType === TRANSFER_TYPE_SALE) {
      params.linked = true;
    }
    if (dateFrom) {
      params.date_from = dateFrom;
    }
    if (dateTo) {
      params.date_to = dateTo;
    }
    return params;
  }, [
    activeTab,
    originBranchId,
    destinationBranchId,
    transferType,
    dateFrom,
    dateTo,
    sortField,
    sortOrder,
  ]);

  const {
    data: transferRows,
    total: totalRows,
    page,
    rowsPerPage,
    search: searchValue,
    setPage,
    setRowsPerPage,
    setSearch,
    isLoading: loading,
  } = usePaginatedList<TransferListItem>({
    queryKey: ["transfers"],
    queryFn: getTransfers,
    initialPage: 0,
    initialRowsPerPage: 25,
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
    activeTab,
    originBranchId,
    destinationBranchId,
    transferType,
    dateFrom,
    dateTo,
    sortField,
    sortOrder,
    setPage,
  ]);

  useEffect(() => {
    getTransferStats().then((result) => setStats(result.data));
  }, []);

  useEffect(() => {
    getBranchesCatalog()
      .then(setBranches)
      .catch((err) => {
        console.error("[Traspasos] Error loading branches:", err);
      });
  }, []);

  const orders = useMemo(
    () => transferRows.map(mapBackendOrderToBranchOrder),
    [transferRows],
  );

  const statusOptions = useMemo(() => {
    const withCount = (label: string, count: number | undefined) =>
      count === undefined ? label : `${label} (${count})`;
    return [
      { label: withCount("Todos", stats?.total), value: TRANSFER_TAB_ALL },
      {
        label: withCount("Propuestas semanales", stats?.draft),
        value: TRANSFER_FILTER_DRAFT,
      },
      {
        label: withCount("Solicitado", stats?.pending),
        value: TRANSFER_FILTER_PENDING,
      },
      {
        label: withCount("Por enviar", stats?.toShip),
        value: TRANSFER_TAB_TO_SHIP,
      },
      {
        label: withCount("Por recibir", stats?.toReceive),
        value: TRANSFER_TAB_TO_RECEIVE,
      },
      {
        label: withCount("En curso", stats?.shipped),
        value: TRANSFER_TAB_IN_COURSE,
      },
      {
        label: withCount("Entregados", stats?.delivered),
        value: TRANSFER_TAB_DELIVERED,
      },
      {
        label: withCount("Con incidencia", stats?.openIncidents),
        value: TRANSFER_TAB_INCIDENT,
      },
      {
        label: withCount("Canceladas", stats?.cancelled),
        value: TRANSFER_TAB_CANCELLED,
      },
    ];
  }, [stats]);

  const branchOptions = useMemo(
    () => [
      { label: "Todas", value: "" },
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
        value: activeTab,
        emptyValue: TRANSFER_TAB_ALL,
        options: statusOptions,
      },
      {
        type: "select",
        id: "origin",
        label: "Origen",
        value: originBranchId,
        emptyValue: "",
        options: branchOptions,
      },
      {
        type: "select",
        id: "destination",
        label: "Destino",
        value: destinationBranchId,
        emptyValue: "",
        options: branchOptions,
      },
      {
        type: "select",
        id: "type",
        label: "Tipo",
        value: transferType,
        emptyValue: TRANSFER_TYPE_ALL,
        options: [
          { label: "Todos", value: TRANSFER_TYPE_ALL },
          { label: "Regular (TRA)", value: TRANSFER_TYPE_REGULAR },
          { label: "Venta (TV)", value: TRANSFER_TYPE_SALE },
        ],
      },
      {
        type: "dateRange",
        id: "date",
        label: "Fecha",
        dateFrom,
        dateTo,
      },
    ],
    [
      activeTab,
      originBranchId,
      destinationBranchId,
      transferType,
      dateFrom,
      dateTo,
      statusOptions,
      branchOptions,
    ],
  );

  const handleListFiltersApply = useCallback((values: ListFilterValues) => {
    const status =
      typeof values.status === "string" ? values.status : TRANSFER_TAB_ALL;
    const origin = typeof values.origin === "string" ? values.origin : "";
    const destination =
      typeof values.destination === "string" ? values.destination : "";
    const type =
      typeof values.type === "string" ? values.type : TRANSFER_TYPE_ALL;
    const date =
      values.date &&
      typeof values.date === "object" &&
      !Array.isArray(values.date)
        ? values.date
        : { dateFrom: "", dateTo: "" };

    setActiveTab(status);
    setOriginBranchId(origin);
    setDestinationBranchId(destination);
    setTransferType(type);
    setDateFrom(date.dateFrom);
    setDateTo(date.dateTo);
  }, []);

  const handleSortChange = useCallback((field: string, order: "asc" | "desc") => {
    const apiField = toTransferListSortField(field);
    if (!apiField) return;
    setSortField(apiField);
    setSortOrder(order);
  }, []);

  const handleCreate = () => {
    setBranchModalOpen(true);
  };

  const handleBranchSelect = (selection: {
    origin: { id: number; name: string };
    destination: { id: number; name: string };
  }) => {
    router.push({
      pathname: "/traspasos/nuevo",
      query: {
        orderType: "internal",
        originBranchId: String(selection.origin.id),
        originBranchName: selection.origin.name,
        branchId: String(selection.destination.id),
        branchName: selection.destination.name,
      },
    });
  };

  const handleCloseBranchModal = () => {
    setBranchModalOpen(false);
  };

  const handleViewOrder = (order: BranchOrder) => {
    router.push(`/traspasos/${order.id}`);
  };

  const handleEditOrder = (order: BranchOrder) => {
    router.push(`/traspasos/${order.id}/editar`);
  };

  const warningColor = theme.palette.warning.main;

  const columns: Column<BranchOrder>[] = [
    {
      id: "date",
      label: "Fecha",
      size: "md",
      sortable: true,
      format: (value) => formatDateOnly(value, "dateLong"),
    },
    {
      id: "folio",
      label: "Pedido",
      size: "lg",
      minWidth: 200,
      sortable: true,
      format: (value) => (
        <Typography
          component="span"
          variant="body2"
          sx={{ whiteSpace: "nowrap", fontFamily: "inherit" }}
        >
          {String(value)}
        </Typography>
      ),
    },
    {
      id: "originBranch",
      label: "Origen",
      size: "md",
      truncate: true,
      sortable: true,
    },
    {
      id: "branch",
      label: "Destino",
      size: "md",
      truncate: true,
      sortable: true,
    },
    {
      id: "requestedBy",
      label: "Solicitado",
      size: "sm",
      truncate: true,
      sortable: true,
    },
    {
      id: "requestedItems",
      label: "Artículos solicitados",
      type: "number",
      size: "sm",
      align: "right",
      headerWrap: true,
      sortable: true,
    },
    {
      id: "deliveredItems",
      label: "Artículos entregados",
      type: "number",
      size: "sm",
      align: "right",
      headerWrap: true,
      sortable: true,
      format: (value, row) => {
        const incomplete = isTransferDeliveryIncomplete(
          row.requestedItems,
          row.deliveredItems,
          row.status,
        );
        const label = value === null ? "-" : String(value);
        return (
          <Typography
            component="span"
            variant="body2"
            sx={{
              color: incomplete ? warningColor : "inherit",
              fontWeight: incomplete ? 600 : 400,
            }}
          >
            {label}
          </Typography>
        );
      },
    },
    {
      id: "saleFolio",
      label: "Venta",
      size: "sm",
      truncate: true,
      format: (value) => (value ? String(value) : "—"),
    },
    {
      id: "status",
      label: "Estatus",
      size: "md",
      format: (_value, row) => {
        const status = row.status;
        return (
          <StatusChip
            size="small"
            label={getBranchOrderStatusLabel(status)}
            variant={getBranchOrderStatusVariant(status)}
          />
        );
      },
    },
  ];

  const actions: RowAction<BranchOrder>[] = [
    {
      id: "view",
      label: "Ver detalle",
      icon: <VisibilityIcon fontSize="small" />,
      onClick: handleViewOrder,
      permission: TRASPASOS_READ,
    },
    {
      id: "edit",
      label: "Editar",
      icon: <EditIcon fontSize="small" />,
      onClick: handleEditOrder,
      permission: TRASPASOS_EDIT,
      hidden: (row) =>
        !isBranchOrderEditable(row.status, row.saleFolio !== null),
    },
  ];

  /** TableCrud sortField uses column ids; map API field back for header state. */
  const tableSortField =
    sortField === "origin"
      ? "originBranch"
      : sortField === "destination"
        ? "branch"
        : sortField;

  return (
    <>
      <Stack direction="column" spacing={3}>
        <Title title="Traspasos" />

        <TabFilters
          tabs={[]}
          activeTab=""
          onTabChange={() => {}}
          showSearch
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder="Buscar por folio, sucursal o solicitante..."
          filterLayout="modal"
          listFilterFields={listFilterFields}
          onListFiltersApply={handleListFiltersApply}
          actions={[
            {
              label: "Nuevo",
              onClick: handleCreate,
              variant: "contained",
              color: "primary",
              showIcon: true,
              permission: TRASPASOS_CREATE,
            },
          ]}
        />

        <TableCrud
          columns={columns}
          rows={orders}
          actions={actions}
          loading={loading}
          rowKey="id"
          page={page}
          rowsPerPage={rowsPerPage}
          totalRows={totalRows}
          onPageChange={setPage}
          onRowsPerPageChange={setRowsPerPage}
          rowsPerPageOptions={[10, 25, 50]}
          onRowClick={handleViewOrder}
          sortField={tableSortField}
          sortOrder={sortOrder}
          onSortChange={handleSortChange}
          emptyMessage="No hay traspasos"
        />
      </Stack>

      <BranchSelectionModal
        open={branchModalOpen}
        onClose={handleCloseBranchModal}
        onSelect={handleBranchSelect}
      />
    </>
  );
}
