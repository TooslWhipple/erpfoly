import { styled } from "@mui/material/styles";
import { Accordion, Box, Stack } from "@mui/material";

/**
 * Only the installment list scrolls; days, totals and actions stay in view.
 * While a new preview loads the previous one stays in place, dimmed, so the
 * layout never jumps.
 */
export const LateFeeScrollArea = styled(Box, {
  shouldForwardProp: (prop) => prop !== "refreshing",
})<{ refreshing?: boolean }>(({ theme, refreshing }) => ({
  flex: 1,
  minHeight: 0,
  overflowY: "auto",
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(1),
  opacity: refreshing ? 0.55 : 1,
  pointerEvents: refreshing ? "none" : "auto",
  transition: theme.transitions.create("opacity", {
    duration: theme.transitions.duration.shorter,
  }),
}));

/** Same dimming for the total while it is being recalculated. */
export const LateFeeTotalValue = styled("span", {
  shouldForwardProp: (prop) => prop !== "refreshing",
})<{ refreshing?: boolean }>(({ theme, refreshing }) => ({
  opacity: refreshing ? 0.55 : 1,
  transition: theme.transitions.create("opacity", {
    duration: theme.transitions.duration.shorter,
  }),
}));

/** Fixed slot for the spinner inside the days field, so the input never resizes. */
export const LateFeeSpinnerSlot = styled("span")({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: 20,
  height: 20,
});

export const LateFeeCreditGroup = styled(Accordion)(({ theme }) => ({
  flexShrink: 0,
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: 12,
  boxShadow: "none",
  backgroundColor: theme.palette.background.paper,
  overflow: "hidden",
  "&::before": { display: "none" },
  "&.Mui-expanded": { margin: 0 },
  "&:first-of-type, &:last-of-type": { borderRadius: 12 },
}));

export const LateFeeInstallmentRow = styled(Stack)(({ theme }) => ({
  flexDirection: "row",
  alignItems: "flex-start",
  justifyContent: "space-between",
  gap: theme.spacing(2),
  padding: theme.spacing(1.25, 2),
  borderTop: `1px solid ${theme.palette.divider}`,
}));

export const LateFeeFooter = styled(Stack)(({ theme }) => ({
  flexShrink: 0,
  gap: theme.spacing(1.5),
  paddingTop: theme.spacing(2),
  borderTop: `1px solid ${theme.palette.divider}`,
}));
