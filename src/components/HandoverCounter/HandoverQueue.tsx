import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Stack,
  Typography,
} from "@mui/material";
import { QrCode } from "lucide-react";
import { CardListPagination } from "@/components/CardListPagination";
import type { ListFilterField, ListFilterValues } from "@/components/ListFilters";
import {
  HOLD_STATUS_LABELS,
  HOLD_STATUS_VARIANTS,
  formatHoldDate,
  formatUnits,
} from "@/components/DeliveryHolds/holds";
import { ProductCodeScannerDialog } from "@/components/ProductCodeScannerDialog";
import { StatusChip } from "@/components/StatusChip/StatusChip";
import { TabFilters } from "@/components/TabFilters/TabFilters";
import { useDebouncedInput } from "@/hooks/useDebouncedValue";
import { usePaginatedList } from "@/hooks/usePaginatedList";
import { getHandoverQueue } from "@/services/sale-handover.service";
import type {
  HandoverBranch,
  QueueReadiness,
  QueueRow,
  QueueSort,
} from "@/types/saleHandover.types";
import dayjs from "@/lib/dayjs";
import {
  HANDOVER_STATUS_LABELS,
  HANDOVER_STATUS_VARIANTS,
} from "@/utils/saleStatus";
import { usePermissions } from "@/hooks/usePermissions";
import { DELIVERY_HANDOVER_UPDATE } from "@/lib/permissions";
import { HandoverNotice } from "./HandoverNotice";
import { canProcess, parseSaleQr } from "./handover";

const SEARCH_DEBOUNCE_MS = 300;
const QUEUE_PAGE_SIZE = 10;

/** FOLY-277: filtros rápidos de la cola. */
type QueueTab = "TODAY" | "READY" | "WAITING";

const QUEUE_TABS: Array<{ value: QueueTab; label: string }> = [
  { value: "TODAY", label: "Hoy" },
  { value: "READY", label: "Listas para entregar" },
  { value: "WAITING", label: "Con piezas pendientes / En traspaso" },
];

const TAB_READINESS: Record<QueueTab, QueueReadiness> = {
  TODAY: "ANY",
  READY: "READY",
  WAITING: "WAITING",
};

const SORT_OPTIONS: Array<{ value: QueueSort; label: string }> = [
  { value: "NEWEST", label: "Más recientes primero" },
  { value: "OLDEST", label: "Más antiguas primero" },
  { value: "EXPIRING", label: "Próximas a vencer" },
];

const isQueueSort = (value: unknown): value is QueueSort =>
  SORT_OPTIONS.some((option) => option.value === value);

const isQueueTab = (value: unknown): value is QueueTab =>
  QUEUE_TABS.some((option) => option.value === value);

const ALL_BRANCHES = "all";

export interface HandoverQueueProps {
  branches: HandoverBranch[];
  /** `null` = todas las sucursales del alcance de lectura. */
  branchId: number | null;
  onBranchIdChange: (branchId: number | null) => void;
  onOpenSale: (saleId: number, deliveryBranchId?: number) => void;
}

export function HandoverQueue({
  branches,
  branchId,
  onBranchIdChange,
  onOpenSale,
}: HandoverQueueProps) {
  const [tab, setTab] = useState<QueueTab>("TODAY");
  const [sort, setSort] = useState<QueueSort>("NEWEST");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const today = dayjs().format("YYYY-MM-DD");
  const readiness = TAB_READINESS[tab];
  // "Hoy" fija el rango al día actual; las demás pestañas usan el rango elegido.
  const from = tab === "TODAY" ? today : dateFrom;
  const to = tab === "TODAY" ? today : dateTo;

  const [searchInput, setSearchInput, debouncedSearch] = useDebouncedInput(
    "",
    SEARCH_DEBOUNCE_MS,
  );
  const [scannerOpen, setScannerOpen] = useState(false);

  const {
    data: rows,
    total,
    page,
    rowsPerPage,
    setPage,
    setSearch,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = usePaginatedList<QueueRow>({
    queryKey: ["sale-handover", "queue"],
    queryFn: (params) =>
      getHandoverQueue({
        ...(branchId !== null ? { branchId } : {}),
        readiness,
        sort,
        ...(from ? { dateFrom: from } : {}),
        ...(to ? { dateTo: to } : {}),
        search: params.search,
        page: params.page,
        limit: params.limit,
      }),
    initialRowsPerPage: QUEUE_PAGE_SIZE,
    extraParams: { branchId: branchId ?? "all", readiness, sort, from, to },
  });

  useEffect(() => {
    setSearch(debouncedSearch);
  }, [debouncedSearch, setSearch]);

  const listFilterFields: ListFilterField[] = useMemo(
    () => [
      {
        type: "select",
        id: "queueView",
        label: "Vista de cola",
        value: tab,
        emptyValue: "TODAY",
        options: QUEUE_TABS,
      },
      {
        type: "select",
        id: "sort",
        label: "Ordenar",
        value: sort,
        emptyValue: "NEWEST",
        options: SORT_OPTIONS,
      },
      {
        type: "select",
        id: "branch",
        label: "Sucursal de entrega",
        value: branchId === null ? ALL_BRANCHES : String(branchId),
        emptyValue: ALL_BRANCHES,
        options: [
          { label: "Todas las sucursales", value: ALL_BRANCHES },
          ...branches.map((branch) => ({
            label: branch.name,
            value: String(branch.id),
          })),
        ],
      },
      {
        type: "dateRange",
        id: "date",
        label: "Fecha de venta",
        dateFrom: tab === "TODAY" ? "" : dateFrom,
        dateTo: tab === "TODAY" ? "" : dateTo,
      },
    ],
    [tab, sort, branchId, branches, dateFrom, dateTo],
  );

  const handleListFiltersApply = useCallback(
    (values: ListFilterValues) => {
      const date =
        values.date &&
        typeof values.date === "object" &&
        !Array.isArray(values.date)
          ? values.date
          : { dateFrom: "", dateTo: "" };
      const hasDateRange = Boolean(date.dateFrom || date.dateTo);
      let nextTab: QueueTab = isQueueTab(values.queueView)
        ? values.queueView
        : "TODAY";
      // Un rango propio sustituye a "Hoy" (que fija el día actual).
      if (nextTab === "TODAY" && hasDateRange) nextTab = "READY";

      setTab(nextTab);
      setSort(isQueueSort(values.sort) ? values.sort : "NEWEST");
      setDateFrom(nextTab === "TODAY" ? "" : date.dateFrom);
      setDateTo(nextTab === "TODAY" ? "" : date.dateTo);
      onBranchIdChange(
        typeof values.branch === "string" && values.branch !== ALL_BRANCHES
          ? Number(values.branch)
          : null,
      );
      setPage(0);
    },
    [onBranchIdChange, setPage],
  );

  const handleCodeScanned = (code: string) => {
    const saleId = parseSaleQr(code);
    if (saleId !== null) {
      onOpenSale(saleId);
      return;
    }
    setSearchInput(code);
  };

  const isSearching = debouncedSearch.trim().length > 0;

  return (
    <Stack spacing={2}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <TabFilters
            tabs={[]}
            activeTab=""
            onTabChange={() => undefined}
            filterLayout="modal"
            listFilterFields={listFilterFields}
            onListFiltersApply={handleListFiltersApply}
            showSearch
            searchValue={searchInput}
            onSearchChange={setSearchInput}
            searchPlaceholder="Buscar por folio o nombre del cliente"
          />
        </Box>
        <Button
          variant="outlined"
          startIcon={<QrCode size={18} aria-hidden />}
          onClick={() => setScannerOpen(true)}
          sx={{ flexShrink: 0 }}
        >
          Escanear QR
        </Button>
      </Stack>

      {isError ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void refetch()}>
              Reintentar
            </Button>
          }
        >
          {error?.message ?? "No se pudo cargar la cola de entregas."}
        </Alert>
      ) : null}

      {isLoading ? (
        <Stack alignItems="center" py={6} spacing={1.5}>
          <CircularProgress size={28} />
          <Typography variant="body2" color="text.secondary">
            Cargando entregas...
          </Typography>
        </Stack>
      ) : null}

      {!isLoading && !isError && rows.length === 0 ? (
        <Stack alignItems="center" py={6} spacing={0.5}>
          <Typography variant="subtitle1" fontWeight={600}>
            {isSearching
              ? "No hay ventas que coincidan con la búsqueda"
              : "No hay entregas pendientes"}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {isSearching
              ? "Revisa el folio o el nombre, o escanea el QR del ticket."
              : "Las ventas con artículos listos para entregar aparecerán aquí."}
          </Typography>
        </Stack>
      ) : null}

      {rows.length > 0 ? (
        <Stack spacing={1.5} sx={{ opacity: isFetching ? 0.6 : 1 }}>
          {rows.map((row) => (
            <HandoverQueueCard
              key={`${row.saleId}-${row.deliveryBranch?.id ?? 0}`}
              row={row}
              onOpen={() => onOpenSale(row.saleId, row.deliveryBranch?.id)}
            />
          ))}
        </Stack>
      ) : null}

      <CardListPagination
        page={page}
        total={total}
        rowsPerPage={rowsPerPage}
        onPageChange={setPage}
        variant="compact"
        disabled={isFetching}
      />

      <ProductCodeScannerDialog
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onCodeScanned={handleCodeScanned}
      />
    </Stack>
  );
}

function HandoverQueueCard({
  row,
  onOpen,
}: {
  row: QueueRow;
  onOpen: () => void;
}) {
  const { hasPermission } = usePermissions();
  const processable = canProcess(row, hasPermission(DELIVERY_HANDOVER_UPDATE));
  return (
    <Box
      component="button"
      type="button"
      onClick={onOpen}
      sx={{
        all: "unset",
        boxSizing: "border-box",
        display: "block",
        width: "100%",
        cursor: "pointer",
        p: 2,
        borderRadius: 2,
        border: 1,
        borderColor: "divider",
        bgcolor: "background.paper",
        "&:hover, &:focus-visible": { borderColor: "primary.main" },
      }}
    >
      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "flex-start", sm: "center" }}
        spacing={1}
      >
        <Stack spacing={0.25} minWidth={0}>
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography variant="subtitle1" fontWeight={700}>
              {row.folio}
            </Typography>
            {dayjs(row.createdAt).isSame(dayjs(), "day") ? (
              <Chip size="small" color="success" label="Hoy" />
            ) : null}
          </Stack>
          <Typography variant="body2" noWrap>
            {row.clientName} · {dayjs(row.createdAt).format("DD MMM YYYY, HH:mm")}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Entrega en {row.deliveryBranch.name} · Responsable: {row.deliveryBranch.name}
          </Typography>
        </Stack>
        <Stack
          direction="row"
          spacing={1}
          flexWrap="wrap"
          useFlexGap
          alignItems="center"
        >
          <StatusChip
            size="small"
            label={HANDOVER_STATUS_LABELS[row.handoverStatus]}
            variant={HANDOVER_STATUS_VARIANTS[row.handoverStatus]}
          />
          <Chip
            size="small"
            color="primary"
            variant="outlined"
            label={`Listas: ${formatUnits(row.readyUnits)}`}
          />
          {row.pendingUnits > row.readyUnits ? (
            <Chip
              size="small"
              variant="outlined"
              label={`Pendientes: ${formatUnits(row.pendingUnits)}`}
            />
          ) : null}
          {!processable ? (
            <Chip size="small" variant="outlined" label="Solo lectura" />
          ) : null}
          {row.hold ? (
            <StatusChip
              size="small"
              variant={HOLD_STATUS_VARIANTS[row.hold.status]}
              label={`${HOLD_STATUS_LABELS[row.hold.status]} · ${formatHoldDate(row.hold.expiresAt)}`}
            />
          ) : null}
        </Stack>
      </Stack>
      <HandoverNotice
        blockReason={row.blockReason}
        incomingTransfers={row.incomingTransfers}
        sx={{ mt: 1.5 }}
      />
    </Box>
  );
}
