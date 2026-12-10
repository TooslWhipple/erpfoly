import { useState } from "react";
import { Box, Button, Grid, Skeleton, Stack, Typography } from "@mui/material";
import { Banknote, Percent, Store, UsersRound } from "lucide-react";
import {
  DateRangeFilter,
  PRESET_MES,
  PRESET_MES_ANTERIOR,
  PRESET_PERIODO,
  PRESET_SEMANA,
  computePresetRange,
  formatRangeForApi,
} from "@/components/DateRangePopover";
import type { DateRangeSelectOption } from "@/components/DateRangePopover";
import { useBranchDashboard } from "@/hooks/useBranchDashboard";
import type { BranchDashboardPeriod } from "@/types/branchDashboard.types";
import {
  comparisonLabel,
  formatChange,
  formatMoney,
  formatMoneyCompact,
  marginStatusTone,
} from "@/utils/branchDashboard";
import { BranchDashboardExportButton } from "./BranchDashboardExportButton";
import { BranchKpiCard } from "./BranchKpiCard";
import { DailySalesChart } from "./DailySalesChart";
import { SlowProductsCard } from "./SlowProductsCard";
import { TopLinesCard } from "./TopLinesCard";
import { TopProductsCard } from "./TopProductsCard";
import { TopSellersCard } from "./TopSellersCard";

export interface BranchDashboardProps {
  branchId: number;
}

const RANGE_OPTIONS: DateRangeSelectOption[] = [
  { value: PRESET_SEMANA, label: "Semana actual" },
  { value: PRESET_MES, label: "Mes actual" },
  { value: PRESET_MES_ANTERIOR, label: "Mes anterior" },
  { value: PRESET_PERIODO, label: "Seleccionar periodo" },
];

function currentMonth(): BranchDashboardPeriod {
  const { startDate, endDate } = computePresetRange(PRESET_MES);
  const range = formatRangeForApi(startDate, endDate);
  return { from: range.startDate, to: range.endDate };
}

function DashboardSkeleton() {
  return (
    <Grid container spacing={2}>
      {Array.from({ length: 4 }).map((_, index) => (
        <Grid key={index} size={{ xs: 12, sm: 6, lg: 3 }}>
          <Skeleton variant="rounded" height={124} sx={{ borderRadius: 3 }} />
        </Grid>
      ))}
      {Array.from({ length: 2 }).map((_, index) => (
        <Grid key={`chart-${index}`} size={{ xs: 12, md: 6 }}>
          <Skeleton variant="rounded" height={300} sx={{ borderRadius: 3 }} />
        </Grid>
      ))}
    </Grid>
  );
}

/**
 * Store level dashboard (FOLY-250): KPIs, sales by line and by day, sellers
 * and products of one branch for the chosen period.
 */
export function BranchDashboard({ branchId }: BranchDashboardProps) {
  const [period, setPeriod] = useState<BranchDashboardPeriod>(currentMonth);
  const { data, error, isLoading, isError, isFetching, refetch } = useBranchDashboard(
    branchId,
    period,
  );

  const handleRangeChange = ({ startDate, endDate }: { startDate: string; endDate: string }) => {
    setPeriod(startDate && endDate ? { from: startDate, to: endDate } : currentMonth());
  };

  const change = data?.sales.changePercent ?? null;

  return (
    <Stack spacing={2.5} sx={{ opacity: isFetching && !isLoading ? 0.6 : 1, transition: "opacity 0.2s" }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        alignItems={{ xs: "stretch", sm: "center" }}
        justifyContent="space-between"
        gap={1.5}
      >
        <Typography variant="body2" color="text.secondary">
          Análisis detallado de rendimiento operativo.
        </Typography>
        <Stack direction="row" gap={1.5} justifyContent={{ xs: "space-between", sm: "flex-end" }}>
          <DateRangeFilter
            dateFrom={period.from}
            dateTo={period.to}
            onChange={handleRangeChange}
            options={RANGE_OPTIONS}
            label="Periodo"
            compact
          />
          <BranchDashboardExportButton
            branchId={branchId}
            period={period}
            disabled={!data}
          />
        </Stack>
      </Stack>

      {isLoading && <DashboardSkeleton />}

      {isError && !data && (
        <Stack alignItems="center" spacing={1.5} sx={{ py: 6 }}>
          <Typography variant="body2" color="text.secondary" textAlign="center">
            {error instanceof Error && error.message
              ? error.message
              : "No se pudo cargar el análisis de la sucursal."}
          </Typography>
          <Button variant="option" onClick={() => refetch()}>
            Reintentar
          </Button>
        </Stack>
      )}

      {data && (
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
            <BranchKpiCard
              label="Ventas"
              value={formatMoney(data.sales.total)}
              icon={<Banknote size={18} />}
              tone="primary"
              footnote={
                change == null
                  ? "Sin ventas en el periodo anterior"
                  : `${formatChange(change)} ${comparisonLabel(data.comparison)}`
              }
              footnoteTone={change == null ? "secondary" : change >= 0 ? "success" : "error"}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
            <BranchKpiCard
              label="Margen bruto"
              value={`${data.grossMargin.percent.toLocaleString("es-MX", { maximumFractionDigits: 1 })} %`}
              icon={<Percent size={18} />}
              tone="success"
              footnote={
                data.sales.total > 0
                  ? `${data.grossMargin.status.label} (${data.grossMargin.benchmark.percent.toLocaleString("es-MX", { maximumFractionDigits: 1 })} %)`
                  : "Sin ventas en el periodo"
              }
              footnoteTone={
                data.sales.total > 0 ? marginStatusTone(data.grossMargin.status.level) : "secondary"
              }
              hint={`Estimado con el costo actual de cada artículo. ${formatMoneyCompact(data.grossMargin.profit)} de utilidad. Referencia: ${data.grossMargin.benchmark.name}.`}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
            <BranchKpiCard
              label="Inventario en tienda"
              value={formatMoneyCompact(data.inventory.value)}
              icon={<Store size={18} />}
              tone="warning"
              footnote={`${data.inventory.units.toLocaleString("es-MX")} unidades totales`}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
            <BranchKpiCard
              label="Cartera de clientes"
              value={formatMoney(data.portfolio.balance)}
              icon={<UsersRound size={18} />}
              tone="error"
              footnote={
                data.portfolio.overdue > 0
                  ? `${formatMoney(data.portfolio.overdue)} vencido`
                  : "Sin saldo vencido"
              }
              footnoteTone={data.portfolio.overdue > 0 ? "error" : "success"}
            />
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <TopLinesCard lines={data.topLines} />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <DailySalesChart days={data.dailySales} />
          </Grid>

          <Grid size={{ xs: 12, lg: 8 }}>
            <TopSellersCard sellers={data.topSellers} />
          </Grid>
          <Grid size={{ xs: 12, lg: 4 }}>
            {/* Side by side on tablets, stacked in the right column on wide desktop. */}
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: {
                  xs: "minmax(0, 1fr)",
                  sm: "repeat(2, minmax(0, 1fr))",
                  lg: "minmax(0, 1fr)",
                },
                gridTemplateRows: { lg: "auto 1fr" },
                gap: 2,
                height: "100%",
              }}
            >
              <TopProductsCard products={data.topProducts} />
              <SlowProductsCard products={data.slowProducts} />
            </Box>
          </Grid>
        </Grid>
      )}
    </Stack>
  );
}
