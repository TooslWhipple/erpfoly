import { styled } from "@mui/material/styles";
import { Typography } from "@mui/material";

export type AvatarTone = "info" | "nuevo" | "pending" | "default";

export const DashboardCard = styled("section")(({ theme }) => ({
  height: "100%",
  minWidth: 0,
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(2),
  padding: theme.spacing(2.5),
  backgroundColor: theme.palette.background.paper,
  border: `1px solid ${theme.palette.app.borderLight}`,
  borderRadius: 12,
}));

export const CardHeader = styled("header")(({ theme }) => ({
  display: "flex",
  alignItems: "flex-start",
  justifyContent: "space-between",
  gap: theme.spacing(1.5),
  minWidth: 0,
}));

export const KpiLabel = styled(Typography)(({ theme }) => ({
  fontSize: 12,
  fontWeight: 600,
  letterSpacing: "0.04em",
  textTransform: "uppercase",
  color: theme.palette.text.secondary,
}));

export const KpiValue = styled(Typography)(({ theme }) => ({
  fontSize: 28,
  fontWeight: 700,
  lineHeight: 1.2,
  color: theme.palette.text.primary,
  overflowWrap: "anywhere",
  [theme.breakpoints.down("sm")]: {
    fontSize: 24,
  },
}));

export const BarTrack = styled("div")(({ theme }) => ({
  height: 8,
  borderRadius: 999,
  backgroundColor: theme.palette.app.background.lowerBlue,
  overflow: "hidden",
}));

export const BarFill = styled("div")(({ theme }) => ({
  height: "100%",
  borderRadius: 999,
  backgroundColor: theme.palette.primary.main,
  transition: "width 0.3s ease",
}));

export const LegendDot = styled("span")(({ theme }) => ({
  width: 8,
  height: 8,
  borderRadius: "50%",
  backgroundColor: theme.palette.primary.main,
  flexShrink: 0,
}));

export const SellerAvatar = styled("span", {
  shouldForwardProp: (prop) => prop !== "$tone",
})<{ $tone: AvatarTone }>(({ theme, $tone }) => {
  const colors = theme.palette.app.chip.variants[$tone];
  return {
    width: 32,
    height: 32,
    borderRadius: "50%",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    fontSize: 12,
    fontWeight: 700,
    backgroundColor: colors.background,
    color: colors.color,
  };
});

export const ProductThumb = styled("img")(({ theme }) => ({
  width: 40,
  height: 40,
  borderRadius: 8,
  objectFit: "cover",
  flexShrink: 0,
  backgroundColor: theme.palette.app.background.readOnlyControl,
}));

export const ProductThumbPlaceholder = styled("div")(({ theme }) => ({
  width: 40,
  height: 40,
  borderRadius: 8,
  flexShrink: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  color: theme.palette.text.secondary,
  backgroundColor: theme.palette.app.background.readOnlyControl,
}));

export const SlowProductRow = styled("div")(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.spacing(1.5),
  padding: theme.spacing(1.25, 1.5),
  borderRadius: 8,
  border: `1px solid ${theme.palette.app.borderLight}`,
  backgroundColor: theme.palette.background.content,
}));

export const EmptyText = styled(Typography)(({ theme }) => ({
  fontSize: 14,
  color: theme.palette.text.secondary,
  padding: theme.spacing(2, 0),
  textAlign: "center",
}));
