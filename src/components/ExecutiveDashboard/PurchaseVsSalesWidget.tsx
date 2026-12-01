import { Skeleton, Stack, Typography } from "@mui/material";
import { Info } from "lucide-react";
import numeral from "numeral";
import { AlertBox } from "@/styles/atencion-cliente.styles";
import type { PurchaseVsSalesData } from "@/types/executive-dashboard.types";
import {
  DashboardCard,
  EfficiencyProgressTrack,
  MetricSubCard,
} from "./styles";

interface PurchaseVsSalesWidgetProps {
  data?: PurchaseVsSalesData;
  loading?: boolean;
}

function formatCompactCurrency(value: number): string {
  if (Math.abs(value) >= 1_000_000) {
    return `$${(value / 1_000_000).toFixed(1)}M`;
  }
  return numeral(value).format("$0,0");
}

export function PurchaseVsSalesWidget({
  data,
  loading = false,
}: PurchaseVsSalesWidgetProps) {
  return (
    <DashboardCard>
      <Stack spacing={0.25} mb={2.5}>
        <Typography variant="h6" fontWeight={600}>
          Compras vs Ventas
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Balance de cadena de suministro
        </Typography>
      </Stack>

      {loading || !data ? (
        <Stack spacing={2}>
          <Skeleton variant="rounded" height={28} />
          <Skeleton variant="rounded" height={72} />
          <Skeleton variant="rounded" height={84} />
        </Stack>
      ) : (
        <Stack spacing={2.5} flex={1} justifyContent="space-between">
          <Stack spacing={1}>
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
            >
              <Typography variant="caption" fontWeight={600} color="text.secondary">
                EFICIENCIA DE COMPRA
              </Typography>
              <Typography variant="body2" fontWeight={700} color="primary.main">
                {data.efficiencyPercent}%
              </Typography>
            </Stack>
            <EfficiencyProgressTrack
              variant="determinate"
              value={Math.min(100, Math.max(0, data.efficiencyPercent))}
            />
          </Stack>

          <Stack direction="row" spacing={1.5}>
            <MetricSubCard>
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                TOTAL COMPRAS
              </Typography>
              <Typography variant="h6" fontWeight={700} mt={0.5}>
                {formatCompactCurrency(data.totalPurchases)}
              </Typography>
            </MetricSubCard>
            <MetricSubCard>
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                VENTAS REALES
              </Typography>
              <Typography variant="h6" fontWeight={700} mt={0.5}>
                {formatCompactCurrency(data.realSales)}
              </Typography>
            </MetricSubCard>
          </Stack>

          <AlertBox tone="info">
            <Info size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <Typography variant="body2">{data.insight}</Typography>
          </AlertBox>
        </Stack>
      )}
    </DashboardCard>
  );
}
