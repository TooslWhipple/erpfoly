import type { ReactNode } from "react";
import { Stack, Tooltip, Typography } from "@mui/material";
import { Info } from "lucide-react";
import { useTheme } from "@mui/material/styles";
import { CardHeader, DashboardCard, KpiLabel, KpiValue } from "./styles";

export type KpiTone = "primary" | "success" | "warning" | "error";

export interface BranchKpiCardProps {
  label: string;
  value: string;
  icon: ReactNode;
  tone: KpiTone;
  /** Line under the value; color it with `footnoteTone`. */
  footnote?: ReactNode;
  footnoteTone?: "success" | "error" | "secondary";
  /** Extra detail shown on an info icon next to the label. */
  hint?: string;
}

export function BranchKpiCard({
  label,
  value,
  icon,
  tone,
  footnote,
  footnoteTone = "secondary",
  hint,
}: BranchKpiCardProps) {
  const theme = useTheme();
  const footnoteColor =
    footnoteTone === "secondary"
      ? theme.palette.text.secondary
      : theme.palette[footnoteTone].main;

  return (
    <DashboardCard sx={{ gap: 1 }}>
      <CardHeader>
        <Stack direction="row" alignItems="center" gap={0.5} minWidth={0}>
          <KpiLabel>{label}</KpiLabel>
          {hint && (
            <Tooltip title={hint} placement="top">
              <Info
                size={13}
                color={theme.palette.text.secondary}
                aria-label={hint}
                tabIndex={0}
              />
            </Tooltip>
          )}
        </Stack>
        <span style={{ color: theme.palette[tone].main, display: "flex" }}>
          {icon}
        </span>
      </CardHeader>
      <KpiValue>{value}</KpiValue>
      {footnote != null && (
        <Typography variant="caption" sx={{ color: footnoteColor }}>
          {footnote}
        </Typography>
      )}
    </DashboardCard>
  );
}
