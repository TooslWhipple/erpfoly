import { useState } from "react";
import { IconButton, ListItemText, Menu, MenuItem, Stack, Typography } from "@mui/material";
import { Check, ChevronDown } from "lucide-react";
import { useBranchesSelect } from "@/hooks/branches/useBranchesSelect";

export interface BranchTitleSwitcherProps {
  branchId: number;
  name: string;
  onSelect: (branchId: number) => void;
}

/** Page title with a menu to jump to another branch (FOLY-250). */
export function BranchTitleSwitcher({ branchId, name, onSelect }: BranchTitleSwitcherProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const { selectOptions } = useBranchesSelect({ enabled: Boolean(anchor) });

  const handleSelect = (value: string) => {
    setAnchor(null);
    const next = Number(value);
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
        {selectOptions.length === 0 && (
          <MenuItem disabled>Cargando sucursales…</MenuItem>
        )}
        {selectOptions.map((option) => {
          const selected = Number(option.value) === branchId;
          return (
            <MenuItem
              key={option.value}
              selected={selected}
              onClick={() => handleSelect(String(option.value))}
            >
              <ListItemText primary={option.label} />
              {selected && <Check size={16} />}
            </MenuItem>
          );
        })}
      </Menu>
    </Stack>
  );
}
