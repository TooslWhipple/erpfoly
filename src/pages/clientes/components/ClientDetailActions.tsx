import { useState } from "react";
import { IconButton, Menu, MenuItem } from "@mui/material";
import { MoreVertical } from "lucide-react";

/** Crédito de nómina actions; only passed for Crédito and Gerencia. */
export interface ClientPayrollActions {
  isPayroll: boolean;
  onTogglePayroll: () => void;
  onApplyLateFee: () => void;
  onRequestBuroReport: () => void;
}

export interface ClientDetailActionsProps {
  showDeactivateAction: boolean;
  deactivateDisabled: boolean;
  onDeactivateClick: () => void;
  onGenerateStatement?: () => void;
  payrollActions?: ClientPayrollActions;
}

export function ClientDetailActions({
  showDeactivateAction,
  deactivateDisabled,
  onDeactivateClick,
  onGenerateStatement,
  payrollActions,
}: ClientDetailActionsProps) {
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);

  const hasAnyAction =
    showDeactivateAction ||
    Boolean(onGenerateStatement) ||
    Boolean(payrollActions);
  if (!hasAnyAction) {
    return null;
  }

  const handleOpenMenu = (event: React.MouseEvent<HTMLElement>) => {
    setMenuAnchor(event.currentTarget);
  };

  const handleCloseMenu = () => {
    setMenuAnchor(null);
  };

  const handleDeactivateClick = () => {
    handleCloseMenu();
    onDeactivateClick();
  };

  const handleGenerateStatement = () => {
    handleCloseMenu();
    onGenerateStatement?.();
  };

  const runAndClose = (action: () => void) => () => {
    handleCloseMenu();
    action();
  };

  return (
    <>
      <IconButton
        aria-label="Opciones del cliente"
        onClick={handleOpenMenu}
        size="small"
      >
        <MoreVertical size={18} />
      </IconButton>
      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={handleCloseMenu}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
      >
        {onGenerateStatement ? (
          <MenuItem onClick={handleGenerateStatement}>
            Generar Estado de Cuenta
          </MenuItem>
        ) : null}
        {payrollActions ? (
          <MenuItem onClick={runAndClose(payrollActions.onTogglePayroll)}>
            {payrollActions.isPayroll
              ? "Quitar crédito de nómina"
              : "Marcar como crédito de nómina"}
          </MenuItem>
        ) : null}
        {payrollActions?.isPayroll ? (
          <MenuItem onClick={runAndClose(payrollActions.onApplyLateFee)}>
            Aplicar mora manual
          </MenuItem>
        ) : null}
        {payrollActions?.isPayroll ? (
          <MenuItem onClick={runAndClose(payrollActions.onRequestBuroReport)}>
            Reportar estatus a Buró
          </MenuItem>
        ) : null}
        {showDeactivateAction ? (
          <MenuItem
            disabled={deactivateDisabled}
            onClick={handleDeactivateClick}
            sx={{ color: deactivateDisabled ? undefined : "error.main" }}
          >
            Dar de baja
          </MenuItem>
        ) : null}
      </Menu>
    </>
  );
}

const ClientDetailActionsPage = () => null;

export default ClientDetailActionsPage;
