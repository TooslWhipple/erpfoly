import { styled, alpha } from "@mui/material/styles";
import {
  Typography,
  IconButton,
  DialogContent as MuiDialogContent,
  Box,
  Chip,
} from "@mui/material";

export const DialogContent = styled(MuiDialogContent)(({ theme }) => ({
  padding: theme.spacing(3),
  display: "flex",
  flexDirection: "column",
  gap: 0,
  "&:first-of-type": {
    paddingTop: theme.spacing(3),
  },
}));

export const ModalHeader = styled("div")(({ theme }) => ({
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: theme.spacing(2),
  marginBottom: theme.spacing(3),
}));

export const ModalHeaderContent = styled("div")(({ theme }) => ({
  display: "flex",
  alignItems: "flex-start",
  gap: theme.spacing(2),
  flex: 1,
  minWidth: 0,
}));

export const ModalTextBlock = styled("div")({
  display: "flex",
  flexDirection: "column",
  flex: 1,
  minWidth: 0,
});

export const IconBadge = styled(Box)(({ theme }) => ({
  width: 44,
  height: 44,
  borderRadius: "50%",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
  backgroundColor: alpha(theme.palette.primary.main, 0.12),
  color: theme.palette.primary.main,
}));

export const ModalTitle = styled(Typography)(({ theme }) => ({
  fontSize: "1.25rem",
  fontWeight: 600,
  color: theme.palette.text.primary,
  lineHeight: 1.3,
}));

export const ModalDescription = styled(Typography)(({ theme }) => ({
  fontSize: "0.875rem",
  color: theme.palette.text.secondary,
  marginTop: theme.spacing(0.75),
  lineHeight: 1.5,
}));

export const CloseButton = styled(IconButton)(({ theme }) => ({
  color: theme.palette.text.secondary,
  marginTop: theme.spacing(-0.5),
  marginRight: theme.spacing(-0.5),
  "&:hover": {
    backgroundColor: theme.palette.action.hover,
  },
}));

export const FieldsBody = styled(Box)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(2),
  maxHeight: "min(52vh, 420px)",
  overflowY: "auto",
  paddingRight: theme.spacing(0.5),
}));

export const FieldRow = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(2),
  width: "100%",
  minWidth: 0,
  [theme.breakpoints.down("sm")]: {
    flexDirection: "column",
    alignItems: "stretch",
    gap: theme.spacing(0.75),
  },
}));

export const FieldLabel = styled(Typography)(({ theme }) => ({
  flexShrink: 0,
  width: 140,
  fontSize: "0.875rem",
  fontWeight: 500,
  color: theme.palette.text.primary,
  [theme.breakpoints.down("sm")]: {
    width: "auto",
  },
}));

export const FieldControl = styled(Box)({
  flex: 1,
  minWidth: 0,
  width: "100%",
});

export const ModalActions = styled(Box)(({ theme }) => ({
  display: "flex",
  justifyContent: "flex-end",
  gap: theme.spacing(1.5),
  marginTop: theme.spacing(3),
}));

export const ChipsRow = styled(Box)(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(1),
  width: "100%",
  minWidth: 0,
}));

export const FilterChip = styled(Chip)(({ theme }) => ({
  height: 32,
  borderRadius: theme.shape.borderRadius,
  border: `1px solid ${alpha(theme.palette.primary.main, 0.35)}`,
  backgroundColor: alpha(theme.palette.primary.main, 0.04),
  color: theme.palette.text.primary,
  fontWeight: 500,
  fontSize: "0.8125rem",
  "& .MuiChip-label": {
    paddingLeft: theme.spacing(1),
    paddingRight: theme.spacing(1),
  },
  "& .MuiChip-deleteIcon": {
    color: theme.palette.primary.main,
    fontSize: 16,
    marginRight: theme.spacing(1),
    "&:hover": {
      color: theme.palette.primary.dark,
    },
  },
}));

export const FilterCountBadge = styled("span")(({ theme }) => ({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  minWidth: 20,
  height: 20,
  padding: "0 6px",
  marginLeft: theme.spacing(0.75),
  borderRadius: 999,
  backgroundColor: theme.palette.primary.main,
  color: theme.palette.primary.contrastText,
  fontSize: "0.75rem",
  fontWeight: 700,
  lineHeight: 1,
}));
