"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Autocomplete,
  Button,
  CircularProgress,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { SideModal } from "@/components/SideModal";
import {
  getBranchesCatalog,
  type BranchCatalogItem,
} from "@/services/branches.service";

export interface CreditApplicationOriginBranchModalProps {
  open: boolean;
  onClose: () => void;
  /** Prefill when the user already has a principal branch. */
  initialBranchId?: number | null;
  onConfirm: (branch: BranchCatalogItem) => void;
}

export function CreditApplicationOriginBranchModal({
  open,
  onClose,
  initialBranchId,
  onConfirm,
}: CreditApplicationOriginBranchModalProps) {
  const [selected, setSelected] = useState<BranchCatalogItem | null>(null);

  const branchesQuery = useQuery({
    queryKey: ["branches", "catalog", "credit-application-origin"],
    queryFn: () => getBranchesCatalog(),
    enabled: open,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
  });

  const branches = useMemo(
    () => branchesQuery.data ?? [],
    [branchesQuery.data],
  );

  useEffect(() => {
    if (!open) {
      setSelected(null);
      return;
    }
    if (initialBranchId == null || branches.length === 0) return;
    const match = branches.find((b) => b.id === initialBranchId) ?? null;
    setSelected(match);
  }, [open, initialBranchId, branches]);

  const handleConfirm = () => {
    if (!selected) return;
    onConfirm(selected);
  };

  return (
    <SideModal
      open={open}
      onClose={onClose}
      title="Sucursal de origen"
      maxWidth="xs"
    >
      <Stack spacing={2}>
        <Typography variant="body2" color="text.secondary">
          Selecciona la sucursal donde nace esta solicitud de crédito. El dato
          es solo administrativo y no restringe operaciones en otras sucursales.
        </Typography>
        {branchesQuery.isLoading ? (
          <Stack alignItems="center" py={2}>
            <CircularProgress size={28} />
          </Stack>
        ) : (
          <Autocomplete
            options={branches}
            value={selected}
            onChange={(_event, value) => setSelected(value)}
            getOptionLabel={(option) => option.name}
            isOptionEqualToValue={(option, value) => option.id === value.id}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Sucursal de origen"
                placeholder="Selecciona"
                required
              />
            )}
          />
        )}
        <Stack direction="row" spacing={1} justifyContent="flex-end">
          <Button variant="outlined" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="contained"
            onClick={handleConfirm}
            disabled={!selected}
          >
            Continuar
          </Button>
        </Stack>
      </Stack>
    </SideModal>
  );
}
