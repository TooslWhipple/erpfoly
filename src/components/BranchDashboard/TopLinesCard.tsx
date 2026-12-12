import { Stack, Typography } from "@mui/material";
import type { BranchDashboardResponse } from "@/types/branchDashboard.types";
import { formatMoney, formatMoneyCompact } from "@/utils/branchDashboard";
import { BarFill, BarTrack, CardHeader, DashboardCard, EmptyText } from "./styles";

export interface TopLinesCardProps {
  lines: BranchDashboardResponse["topLines"];
}

export function TopLinesCard({ lines }: TopLinesCardProps) {
  const max = Math.max(...lines.map((line) => line.amount), 0);

  return (
    <DashboardCard>
      <CardHeader>
        <Stack spacing={0.25}>
          <Typography variant="h6">Top Categorías</Typography>
          <Typography variant="caption">Distribución de ventas por línea</Typography>
        </Stack>
      </CardHeader>

      {lines.length === 0 ? (
        <EmptyText>Sin ventas en el periodo.</EmptyText>
      ) : (
        <Stack spacing={2} component="ol" sx={{ m: 0, p: 0, listStyle: "none" }}>
          {lines.map((line) => (
            <Stack key={line.lineId} spacing={0.75} component="li">
              <Stack direction="row" justifyContent="space-between" gap={1.5}>
                <Typography variant="body2" noWrap title={line.name}>
                  {line.name}
                </Typography>
                <Typography
                  variant="body2"
                  fontWeight={600}
                  title={formatMoney(line.amount)}
                  sx={{ flexShrink: 0 }}
                >
                  {formatMoneyCompact(line.amount)}
                </Typography>
              </Stack>
              <BarTrack
                role="meter"
                aria-label={line.name}
                aria-valuemin={0}
                aria-valuemax={max}
                aria-valuenow={line.amount}
              >
                <BarFill style={{ width: `${max > 0 ? (line.amount / max) * 100 : 0}%` }} />
              </BarTrack>
            </Stack>
          ))}
        </Stack>
      )}
    </DashboardCard>
  );
}
