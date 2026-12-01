import { Grid, Skeleton, Stack, Typography } from "@mui/material";
import {
  AlertTriangle,
  CircleDollarSign,
  Package,
  RefreshCw,
  TrendingUp,
} from "lucide-react";
import numeral from "numeral";
import type { ExecutiveKpiCardData } from "@/types/executive-dashboard.types";
import { KpiCardContainer, KpiIconBadge } from "./styles";

interface ExecutiveDashboardKpiStripProps {
  kpis: ExecutiveKpiCardData[];
  loading?: boolean;
}

function formatKpiValue(kpi: ExecutiveKpiCardData): string {
  if (kpi.format === "percent") {
    return `${kpi.value.toFixed(1)}%`;
  }
  if (kpi.format === "multiplier") {
    return `${kpi.value.toFixed(1)}x`;
  }
  if (Math.abs(kpi.value) >= 1_000_000) {
    return `$${(kpi.value / 1_000_000).toFixed(1)}M`;
  }
  return numeral(kpi.value).format("$0,0");
}

function getKpiIcon(id: string): {
  icon: React.ReactNode;
  tone: "primary" | "success" | "warning" | "error" | "info";
} {
  switch (id) {
    case "total_sales":
      return { icon: <TrendingUp size={16} />, tone: "primary" };
    case "gross_margin":
      return { icon: <CircleDollarSign size={16} />, tone: "success" };
    case "inventory":
      return { icon: <Package size={16} />, tone: "warning" };
    case "overdue_portfolio":
      return { icon: <AlertTriangle size={16} />, tone: "error" };
    default:
      return { icon: <RefreshCw size={16} />, tone: "info" };
  }
}

export function ExecutiveDashboardKpiStrip({
  kpis,
  loading = false,
}: ExecutiveDashboardKpiStripProps) {
  if (loading) {
    return (
      <Grid container spacing={2} columns={{ xs: 12, sm: 12, lg: 10 }}>
        {
          Array.from({ length: 4 }).map((_, idx) => (
            <Grid key={idx} size={{ xs: 12, sm: 6, lg: 2 }}>
              <Skeleton variant="rounded" height={132} sx={{ borderRadius: 4 }} />
            </Grid>
          ))
        }
      </Grid>
    );
  }

  return (
    <Grid container spacing={2} columns={{ xs: 12, sm: 12, lg: 10 }}>
      {
        kpis.map((kpi) => {
          const { icon, tone } = getKpiIcon(kpi.id);
          const isWarning = Boolean(kpi.isWarning);
          const hasPositiveChange =
            typeof kpi.changePercent === "number" && kpi.changePercent >= 0;

          return (
            <Grid key={kpi.id} size={{ xs: 6, lg: 2 }}>
              <KpiCardContainer $warning={isWarning}>
                <Stack
                  direction="row"
                  alignItems="flex-start"
                  justifyContent="space-between"
                  spacing={1}>
                  <Typography
                    variant="caption"
                    color={isWarning ? "error.main" : "text.secondary"}
                    fontWeight={600}>
                    {kpi.label}
                  </Typography>
                  <KpiIconBadge $tone={isWarning ? "error" : tone}>
                    {icon}
                  </KpiIconBadge>
                </Stack>

                <Typography
                  variant="h4"
                  fontWeight={700}
                  color={isWarning ? "error.main" : "text.primary"}
                >
                  {formatKpiValue(kpi)}
                </Typography>

              <Stack spacing={0.25}>
                {typeof kpi.changePercent === "number" && (
                  <Stack direction="row" spacing={0.5} alignItems="center">
                    <Typography
                      variant="caption"
                      fontWeight={600}
                      color={
                        kpi.id === "overdue_portfolio"
                          ? hasPositiveChange
                            ? "error.main"
                            : "success.main"
                          : hasPositiveChange
                            ? "success.main"
                            : "error.main"
                      }
                    >
                      {hasPositiveChange ? "+" : ""}
                      {kpi.changePercent}%
                    </Typography>
                    {kpi.changeLabel && (
                      <Typography variant="caption" color="text.secondary">
                        {kpi.changeLabel}
                      </Typography>
                    )}
                  </Stack>
                )}
                {kpi.subtitle && (
                  <Typography
                    variant="caption"
                    color={isWarning ? "error.main" : "text.secondary"}
                  >
                    {kpi.subtitle}
                  </Typography>
                )}
              </Stack>
              </KpiCardContainer>
            </Grid>
          );
        })}
    </Grid>
  );
}
