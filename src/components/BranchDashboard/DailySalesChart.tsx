import { Stack, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { BranchDashboardResponse } from "@/types/branchDashboard.types";
import {
  formatMoney,
  formatMoneyCompact,
  formatShortDate,
} from "@/utils/branchDashboard";
import { CardHeader, DashboardCard, EmptyText, LegendDot } from "./styles";

export interface DailySalesChartProps {
  days: BranchDashboardResponse["dailySales"];
}

type BarShapeProps = {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
};

function DailyTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: { date: string; amount: number } }>;
}) {
  const theme = useTheme();
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <Stack
      sx={{
        backgroundColor: theme.palette.background.paper,
        border: `1px solid ${theme.palette.app.border}`,
        borderRadius: 1,
        px: 1.25,
        py: 0.75,
        boxShadow: 1,
      }}
    >
      <Typography variant="caption">{formatShortDate(point.date)}</Typography>
      <Typography variant="caption" fontWeight={600} color="text.primary">
        {formatMoney(point.amount)}
      </Typography>
    </Stack>
  );
}

/** Daily sales of the period: light bars with a solid top edge. */
export function DailySalesChart({ days }: DailySalesChartProps) {
  const theme = useTheme();

  const renderBar = ({ x = 0, y = 0, width = 0, height = 0 }: BarShapeProps) => (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        fill={theme.palette.app.background.lowerBlue}
      />
      {height > 0 && (
        <rect x={x} y={y} width={width} height={2} fill={theme.palette.primary.main} />
      )}
    </g>
  );

  return (
    <DashboardCard>
      <CardHeader>
        <Stack spacing={0.25} minWidth={0}>
          <Typography variant="h6">Ventas Diarias</Typography>
          <Typography variant="caption">Rendimiento en el periodo seleccionado</Typography>
        </Stack>
        <Stack direction="row" alignItems="center" gap={0.75} flexShrink={0}>
          <LegendDot />
          <Typography variant="caption">Ventas (MXN)</Typography>
        </Stack>
      </CardHeader>

      {days.every((day) => day.amount === 0) ? (
        <EmptyText>Sin ventas en el periodo.</EmptyText>
      ) : (
      <Stack flex={1} minHeight={220} minWidth={0}>
        <ResponsiveContainer width="100%" height="100%" minHeight={220}>
          <BarChart data={days} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barCategoryGap="12%">
            <XAxis
              dataKey="date"
              tickFormatter={formatShortDate}
              tickLine={false}
              axisLine={{ stroke: theme.palette.app.borderLight }}
              tick={{ fontSize: 11, fill: theme.palette.text.secondary }}
              interval="preserveStartEnd"
              minTickGap={24}
            />
            <YAxis
              width={44}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fill: theme.palette.text.secondary }}
              tickFormatter={(value: number) => formatMoneyCompact(value)}
              allowDecimals={false}
            />
            <Tooltip
              cursor={{ fill: theme.palette.app.background.readOnlyControl }}
              content={<DailyTooltip />}
            />
            <Bar dataKey="amount" shape={renderBar} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </Stack>
      )}
    </DashboardCard>
  );
}
