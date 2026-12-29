import { styled } from "@mui/material/styles";

/**
 * Phones: credit bar first, then one line per balance. From tablet up a single
 * row with the balances before the bar, so the bar always closes the row
 * whether or not there is "Saldo a favor".
 */
export const FinancialSummaryRoot = styled("div")(({ theme }) => ({
  display: "flex",
  flexDirection: "column-reverse",
  gap: theme.spacing(1.5),
  [theme.breakpoints.up("sm")]: {
    flexDirection: "row",
    gap: theme.spacing(4),
  },
}));

export const CreditLimitSlot = styled("div")(({ theme }) => ({
  [theme.breakpoints.up("sm")]: {
    flex: "1 1 auto",
  },
}));

export const BalanceList = styled("dl")(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(0.5),
  margin: 0,
  [theme.breakpoints.up("sm")]: {
    flexDirection: "row",
    gap: theme.spacing(4),
  },
}));

/** From tablet up the figure goes above its label, as in `CreditLimitBar`. */
export const BalanceItem = styled("div")(({ theme }) => ({
  ...theme.typography.body2,
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.spacing(2),
  whiteSpace: "nowrap",
  [theme.breakpoints.up("sm")]: {
    flexDirection: "column-reverse",
    alignItems: "flex-start",
    justifyContent: "flex-end",
    gap: 0,
  },
}));

export const BalanceLabel = styled("dt")(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(0.5),
  color: theme.palette.text.secondary,
  "& svg": {
    color: theme.palette.primary.main,
  },
}));

export const BalanceValue = styled("dd")({
  margin: 0,
  fontWeight: 600,
});
