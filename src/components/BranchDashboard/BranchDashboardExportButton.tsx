import { useState } from "react";
import {
  Button,
  CircularProgress,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
} from "@mui/material";
import { ChevronDown, Download, FileSpreadsheet, FileText } from "lucide-react";
import { downloadBranchDashboard } from "@/services/branchDashboard.service";
import { useSnackbarStore } from "@/store/useSnackbarStore";
import type {
  BranchDashboardExportFormat,
  BranchDashboardPeriod,
} from "@/types/branchDashboard.types";

export interface BranchDashboardExportButtonProps {
  branchId: number;
  period: BranchDashboardPeriod;
  disabled?: boolean;
}

const OPTIONS: Array<{
  format: BranchDashboardExportFormat;
  label: string;
  hint: string;
  icon: typeof FileText;
}> = [
  { format: "xlsx", label: "Excel", hint: "Una hoja por sección", icon: FileSpreadsheet },
  { format: "pdf", label: "PDF", hint: "Resumen para imprimir", icon: FileText },
];

/** Downloads the dashboard of the selected period as Excel or PDF. */
export function BranchDashboardExportButton({
  branchId,
  period,
  disabled = false,
}: BranchDashboardExportButtonProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [downloading, setDownloading] = useState<BranchDashboardExportFormat | null>(null);
  const showError = useSnackbarStore((s) => s.showError);

  const handleExport = async (format: BranchDashboardExportFormat) => {
    setAnchor(null);
    setDownloading(format);
    try {
      await downloadBranchDashboard(branchId, period, format);
    } catch (error) {
      showError(error instanceof Error ? error.message : "No se pudo descargar el análisis.");
    } finally {
      setDownloading(null);
    }
  };

  return (
    <>
      <Button
        variant="contained"
        startIcon={
          downloading ? <CircularProgress size={14} color="inherit" /> : <Download size={16} />
        }
        endIcon={<ChevronDown size={16} />}
        disabled={disabled || downloading != null}
        onClick={(event) => setAnchor(event.currentTarget)}
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor)}
        sx={{ flexShrink: 0, whiteSpace: "nowrap" }}
      >
        {downloading ? "Exportando…" : "Exportar"}
      </Button>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
      >
        {OPTIONS.map(({ format, label, hint, icon: Icon }) => (
          <MenuItem key={format} onClick={() => void handleExport(format)}>
            <ListItemIcon>
              <Icon size={18} />
            </ListItemIcon>
            <ListItemText primary={label} secondary={hint} />
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
