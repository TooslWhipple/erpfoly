import type { ReactNode } from "react";
import { Typography } from "@mui/material";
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
}

export function BranchKpiCard({
  label,
  value,
  icon,
  tone,
  footnote,
  footnoteTone = "secondary",
}: BranchKpiCardProps) {
  const theme = useTheme();
  const footnoteColor =
    footnoteTone === "secondary"
      ? theme.palette.text.secondary
      : theme.palette[footnoteTone].main;

  return (
    <DashboardCard sx={{ gap: 1 }}>
      <CardHeader>
        <KpiLabel>{label}</KpiLabel>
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
