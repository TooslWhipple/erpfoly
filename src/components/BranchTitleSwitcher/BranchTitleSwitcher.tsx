import { useState } from "react";
import { IconButton, ListItemText, Menu, MenuItem, Stack, Typography } from "@mui/material";
import { Check, ChevronDown } from "lucide-react";
import { useDashboardBranches } from "@/hooks/useBranchDashboard";

export interface BranchTitleSwitcherProps {
  branchId: number;
  name: string;
  onSelect: (branchId: number) => void;
}

/** Page title with a menu to jump to another branch (FOLY-250). */
export function BranchTitleSwitcher({ branchId, name, onSelect }: BranchTitleSwitcherProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  // Only the branches the user may analyze (administrators: all of them).
  const { data: branches = [], isLoading } = useDashboardBranches(Boolean(anchor));

  const handleSelect = (next: number) => {
    setAnchor(null);
    if (next !== branchId) {
      onSelect(next);
    }
  };

  return (
    <Stack direction="row" alignItems="center" gap={0.5} minWidth={0}>
      <Typography variant="h2" component="h1" sx={{ overflowWrap: "anywhere" }}>
        {name}
      </Typography>
      <IconButton
        aria-label="Cambiar de sucursal"
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor)}
        onClick={(event) => setAnchor(event.currentTarget)}
        size="small"
      >
        <ChevronDown size={20} />
      </IconButton>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        slotProps={{ paper: { sx: { maxHeight: 360, minWidth: 240 } } }}
      >
        {isLoading && <MenuItem disabled>Cargando sucursales…</MenuItem>}
        {!isLoading && branches.length === 0 && (
          <MenuItem disabled>No tienes otras sucursales asignadas</MenuItem>
        )}
        {branches.map((option) => {
          const selected = option.id === branchId;
          return (
            <MenuItem
              key={option.id}
              selected={selected}
              onClick={() => handleSelect(option.id)}
            >
              <ListItemText primary={option.name} />
              {selected && <Check size={16} />}
            </MenuItem>
          );
        })}
      </Menu>
    </Stack>
  );
}
