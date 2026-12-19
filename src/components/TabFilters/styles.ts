import { styled } from "@mui/material/styles";
import { Box, Tab, Tabs } from "@mui/material";
import { FormTextField } from "../Form";

/** Buscador de la barra de filtros: placeholder más compacto junto al ícono. */
export const FilterSearchField = styled(FormTextField)(({ theme }) => ({
  "&& .MuiOutlinedInput-root.MuiInputBase-adornedStart": {
    paddingLeft: theme.spacing(1),
  },
  "&& .MuiInputAdornment-positionStart": {
    marginRight: theme.spacing(0),
  },
  "&& .MuiOutlinedInput-input": {
    fontSize: 14,
    "&::placeholder": {
      fontSize: 14,
    },
  },
}));

export const TabsWrapper = styled("div", {
  shouldForwardProp: (prop) => prop !== "contained" && prop !== "fullWidth",
})<{ contained?: boolean; fullWidth?: boolean }>(
  ({ theme, contained, fullWidth }) => ({
    position: "relative",
    display: "inline-flex",
    justifyContent: "flex-start",
    alignItems: "center",
    height: 36,
    width: fullWidth ? "100%" : contained ? "100%" : "max-content",
    maxWidth: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    ...(contained &&
      !fullWidth && {
        [theme.breakpoints.up("sm")]: {
          width: "max-content",
        },
      }),
    backgroundColor: theme.palette.app.segmentControl.background,
    borderRadius: 10,
    padding: "0 4px",
    // Single scroll owner lives on MUI Tabs scroller; wrapper only clips.
    overflow: "hidden",
    verticalAlign: "middle",
  }),
);

export const TabsFadeEdge = styled(Box, {
  shouldForwardProp: (prop) => prop !== "side",
})<{ side: "left" | "right" }>(({ theme, side }) => {
  const bg = theme.palette.app.segmentControl.background;
  return {
    position: "absolute",
    top: 0,
    bottom: 0,
    [side]: 0,
    width: 36,
    zIndex: 2,
    pointerEvents: "none",
    display: "flex",
    alignItems: "center",
    justifyContent: side === "left" ? "flex-start" : "flex-end",
    paddingInline: 2,
    borderRadius: side === "left" ? "10px 0 0 10px" : "0 10px 10px 0",
    background:
      side === "left"
        ? `linear-gradient(to right, ${bg} 40%, transparent)`
        : `linear-gradient(to left, ${bg} 40%, transparent)`,
    color: theme.palette.text.disabled,
    opacity: 0.85,
  };
});

export const StyledTabs = styled(Tabs, {
  shouldForwardProp: (prop) => prop !== "fullWidth",
})<{ fullWidth?: boolean }>(({ fullWidth }) => ({
  minHeight: 28,
  height: 28,
  width: fullWidth ? "100%" : "max-content",
  maxWidth: "100%",
  minWidth: 0,
  overflow: "hidden",
  boxSizing: "border-box",
  "& .MuiTabs-indicator": {
    display: "none",
  },
  "& .MuiTabs-flexContainer": {
    gap: fullWidth ? 2 : 0,
    height: 28,
    alignItems: "center",
    width: fullWidth ? "100%" : "max-content",
    flexWrap: "nowrap",
  },
  "& .MuiTabs-scroller": {
    overflowX: fullWidth ? "hidden !important" : "auto !important",
    overflowY: "hidden",
    maxWidth: "100%",
    minWidth: 0,
    WebkitOverflowScrolling: "touch",
    "&::-webkit-scrollbar": {
      display: "none",
    },
    scrollbarWidth: "none",
  },
}));

/**
 * Tabs and toolbar share one row and wrap only when they do not fit. Both
 * are 36px tall and align to the bottom, so labeled selects line up too.
 */
export const FiltersRow = styled("div")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "flex-end",
  gap: theme.spacing(2),
  width: "100%",
  maxWidth: "100%",
  minWidth: 0,
  boxSizing: "border-box",
}));

export const TabsSlot = styled("div", {
  shouldForwardProp: (prop) => prop !== "fullRow" && prop !== "fullRowOnMobile",
})<{ fullRow?: boolean; fullRowOnMobile?: boolean }>(
  ({ theme, fullRow, fullRowOnMobile }) => ({
    flex: fullRow ? "1 1 100%" : "0 1 auto",
    minWidth: 0,
    maxWidth: "100%",
    ...(fullRowOnMobile && {
      [theme.breakpoints.down("sm")]: {
        flexBasis: "100%",
      },
    }),
  }),
);

export const ToolbarSlot = styled("div")(({ theme }) => ({
  flex: "1 1 auto",
  minWidth: 0,
  maxWidth: "100%",
  [theme.breakpoints.down("sm")]: {
    flexBasis: "100%",
  },
}));

export const StyledTab = styled(Tab, {
  shouldForwardProp: (prop) => prop !== "dense" && prop !== "equalWidth",
})<{ dense?: boolean; equalWidth?: boolean }>(({ theme, dense, equalWidth }) => ({
  minHeight: 28,
  height: 28,
  padding: dense || equalWidth ? "0 8px" : "0 16px",
  textTransform: "none",
  fontSize: dense || equalWidth ? 12 : 14,
  lineHeight: "20px",
  fontWeight: 400,
  color: theme.palette.app.segmentControl.textInactive,
  whiteSpace: "nowrap",
  minWidth: equalWidth ? 0 : "auto",
  flex: equalWidth ? "1 1 0" : "0 0 auto",
  flexShrink: 0,
  maxWidth: equalWidth ? "100%" : "none",
  overflow: equalWidth ? "hidden" : "visible",
  textOverflow: equalWidth ? "ellipsis" : "clip",
  borderRadius: 8,
  transition:
    "background-color 0.2s ease, color 0.2s ease, font-weight 0.2s ease, box-shadow 0.2s ease",
  "&.Mui-selected": {
    backgroundColor: theme.palette.background.paper,
    color: theme.palette.text.primary,
    fontWeight: 600,
    boxShadow: "0 1px 2px rgba(0, 0, 0, 0.05)",
  },
  [theme.breakpoints.down("sm")]: {
    padding: dense || equalWidth ? "0 6px" : "0 12px",
    fontSize: dense || equalWidth ? 11 : 13,
  },
  ...(!dense &&
    !equalWidth && {
      [theme.breakpoints.down("md")]: {
        flex: "0 0 auto",
        minWidth: "auto",
        maxWidth: "none",
      },
    }),
}));
