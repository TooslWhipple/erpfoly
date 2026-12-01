import { Skeleton, Stack, Typography } from "@mui/material";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import numeral from "numeral";
import { theme } from "@/styles/theme";
import type { ProjectedCashFlowPoint } from "@/types/executive-dashboard.types";
import { DashboardCard } from "./styles";

interface ProjectedCashFlowChartProps {
  data: ProjectedCashFlowPoint[];
  loading?: boolean;
}

const INFLOWS_COLOR = "#2563EB";
const OUTFLOWS_COLOR = "#DC2626";

function CashFlowTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name: string; value: number; color: string }>;
  label?: string;
}) {
  if (!active || !payload?.length || !label) return null;
  return (
    <div
      style={{
        backgroundColor: theme.palette.background.paper,
        border: `1px solid ${theme.palette.app.border}`,
        borderRadius: 8,
        padding: theme.spacing(1.5),
        boxShadow: "0 2px 8px rgba(0,0,0,0.08)",
        minWidth: 160,
      }}
    >
      <Typography variant="caption" fontWeight={600} display="block" gutterBottom>
        {label}
      </Typography>
      {payload.map((entry) => (
        <Stack
          key={entry.name}
          direction="row"
          justifyContent="space-between"
          spacing={2}
        >
          <Typography variant="caption" sx={{ color: entry.color }}>
            {entry.name}
          </Typography>
          <Typography variant="caption" fontWeight={600}>
            {numeral(entry.value).format("$0,0")}
          </Typography>
        </Stack>
      ))}
    </div>
  );
}

export function ProjectedCashFlowChart({
  data,
  loading = false,
}: ProjectedCashFlowChartProps) {
  return (
    <DashboardCard>
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="flex-start"
        spacing={2}
        mb={2}
      >
        <Stack spacing={0.25}>
          <Typography variant="h6" fontWeight={600}>
            Flujo Proyectado (30-90 días)
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Estimación de entradas y salidas financieras
          </Typography>
        </Stack>

        <Stack direction="row" spacing={2} alignItems="center">
          <Stack direction="row" spacing={0.75} alignItems="center">
            <div
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                backgroundColor: INFLOWS_COLOR,
              }}
            />
            <Typography variant="caption" color="text.secondary">
              Entradas
            </Typography>
          </Stack>
          <Stack direction="row" spacing={0.75} alignItems="center">
            <div
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                backgroundColor: OUTFLOWS_COLOR,
              }}
            />
            <Typography variant="caption" color="text.secondary">
              Salidas
            </Typography>
          </Stack>
        </Stack>
      </Stack>

      {loading ? (
        <Skeleton variant="rounded" height={260} sx={{ borderRadius: 2 }} />
      ) : (
        <div style={{ width: "100%", height: 260 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={data}
              margin={{ top: 12, right: 16, left: 0, bottom: 4 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke={theme.palette.grey[200]}
              />
              <XAxis
                dataKey="week"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 12, fill: theme.palette.text.secondary }}
              />
              <YAxis
                hide
                domain={["auto", "auto"]}
              />
              <Tooltip content={<CashFlowTooltip />} />
              <Line
                type="linear"
                dataKey="inflows"
                name="Entradas"
                stroke={INFLOWS_COLOR}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
              <Line
                type="linear"
                dataKey="outflows"
                name="Salidas"
                stroke={OUTFLOWS_COLOR}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </DashboardCard>
  );
}
