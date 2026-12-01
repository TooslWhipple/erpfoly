import { Alert, Button, Grid, Stack } from "@mui/material";
import { RefreshCw } from "lucide-react";
import { Title } from "@/components";
import {
  BranchKpiRankingTable,
  ExecutiveDashboardKpiStrip,
  ProjectedCashFlowChart,
  PurchaseVsSalesWidget,
  SlowMoversWidget,
  TopProductsWidget,
} from "@/components/ExecutiveDashboard";
import { useExecutiveDashboard } from "@/hooks/useExecutiveDashboard";

export default function DashboardEjecutivoPage() {
  const { data, isPending, isError, refetch } = useExecutiveDashboard();

  return (
    <Stack spacing={3}>
      <Title
        title="Dashboard Ejecutivo"
        description="Resumen operativo y financiero en tiempo real de todas las sucursales."
      />

      {
        isError ? (
          <Alert
            severity="error"
            action={
              <Button
                color="inherit"
                size="small"
                startIcon={<RefreshCw size={14} />}
                onClick={() => void refetch()}>
                Reintentar
              </Button>
            }>
            No se pudo cargar la información del Dashboard Ejecutivo.
          </Alert>
        ) : (
          <>
            <ExecutiveDashboardKpiStrip
              kpis={data?.kpis ?? []}
              loading={isPending}
            />

            <Grid container spacing={2.5}>
              <Grid size={{ xs: 12, lg: 8 }}>
                <ProjectedCashFlowChart
                  data={data?.projectedCashFlow ?? []}
                  loading={isPending}
                />
              </Grid>
              <Grid size={{ xs: 12, lg: 4 }}>
                <PurchaseVsSalesWidget
                  data={data?.purchaseVsSales}
                  loading={isPending}
                />
              </Grid>
            </Grid>

            <Grid container spacing={2.5}>
              <Grid size={{ xs: 12, lg: 8 }}>
                <BranchKpiRankingTable
                  rows={data?.branchRankings ?? []}
                  loading={isPending}
                />
              </Grid>
              <Grid size={{ xs: 12, lg: 4 }}>
                <Stack spacing={2.5} height="100%">
                  <TopProductsWidget
                    items={data?.topProducts ?? []}
                    loading={isPending}
                  />
                  <SlowMoversWidget
                    items={data?.slowMovers ?? []}
                    loading={isPending}
                  />
                </Stack>
              </Grid>
            </Grid>
          </>
        )}
    </Stack>
  );
}
