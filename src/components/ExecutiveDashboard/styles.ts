import { styled } from "@mui/material/styles";
import { LinearProgress } from "@mui/material";

export const DashboardCard = styled("div")(({ theme }) => ({
  height: "100%",
  display: "flex",
  flexDirection: "column",
  padding: theme.spacing(2.5),
  backgroundColor: theme.palette.background.paper,
  borderRadius: 16,
  border: `1px solid ${theme.palette.app.border}`,
}));

export const KpiCardContainer = styled("div", {
  shouldForwardProp: (prop) => prop !== "$warning",
})<{ $warning?: boolean }>(({ theme, $warning }) => ({
  height: "100%",
  display: "flex",
  flexDirection: "column",
  justifyContent: "space-between",
  gap: theme.spacing(1.25),
  padding: theme.spacing(2.25),
  backgroundColor: theme.palette.background.paper,
  borderRadius: 16,
  border: `1px solid ${$warning ? theme.palette.error.main : theme.palette.app.border}`,
  borderLeftWidth: $warning ? 3 : 1,
}));

export const KpiIconBadge = styled("div", {
  shouldForwardProp: (prop) => prop !== "$tone",
})<{ $tone: "primary" | "success" | "warning" | "error" | "info" }>(
  ({ theme, $tone }) => {
    const paletteMap = {
      primary: {
        bg: theme.palette.app.background.lowerBlue,
        color: theme.palette.primary.main,
      },
      success: {
        bg: "#ECFDF5",
        color: theme.palette.success.main,
      },
      warning: {
        bg: "#FFF7ED",
        color: theme.palette.warning.main,
      },
      error: {
        bg: "#FEF2F2",
        color: theme.palette.error.main,
      },
      info: {
        bg: "#EEF2FF",
        color: theme.palette.primary.main,
      },
    };
    const colors = paletteMap[$tone];
    return {
      width: 32,
      height: 32,
      borderRadius: "50%",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.bg,
      color: colors.color,
      flexShrink: 0,
    };
  },
);

export const EfficiencyProgressTrack = styled(LinearProgress)(({ theme }) => ({
  height: 8,
  borderRadius: 999,
  backgroundColor: theme.palette.grey[200],
  "& .MuiLinearProgress-bar": {
    borderRadius: 999,
    backgroundColor: theme.palette.primary.main,
  },
}));

export const MetricSubCard = styled("div")(({ theme }) => ({
  flex: 1,
  padding: theme.spacing(1.75),
  borderRadius: 12,
  backgroundColor: theme.palette.grey[50],
  border: `1px solid ${theme.palette.app.border}`,
}));

export const RankBadge = styled("div", {
  shouldForwardProp: (prop) => prop !== "$top",
})<{ $top?: boolean }>(({ theme, $top }) => ({
  width: 26,
  height: 26,
  borderRadius: "50%",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: 12,
  fontWeight: 700,
  backgroundColor: $top ? "#FEF3C7" : theme.palette.grey[100],
  color: $top ? "#B45309" : theme.palette.text.secondary,
}));

export const SlowMoverRowCard = styled("div")(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.spacing(1.5),
  padding: theme.spacing(1.5),
  borderRadius: 12,
  border: `1px solid ${theme.palette.app.border}`,
  backgroundColor: theme.palette.background.paper,
}));
