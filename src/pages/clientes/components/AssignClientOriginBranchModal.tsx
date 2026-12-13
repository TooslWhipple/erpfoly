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
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SideModal } from "@/components/SideModal";
import {
  getBranchesCatalog,
  type BranchCatalogItem,
} from "@/services/branches.service";
import { updateClientOriginBranch } from "@/services/clients.service";
import { getApiErrorMessage, unwrapOrThrow } from "@/lib/axios";
import { useSnackbarStore } from "@/store/useSnackbarStore";

export interface AssignClientOriginBranchModalProps {
  open: boolean;
  clientId: number;
  currentBranchId?: number | null;
  onClose: () => void;
  onSuccess?: (branch: { id: number; name: string }) => void;
}

export function AssignClientOriginBranchModal({
  open,
  clientId,
  currentBranchId,
  onClose,
  onSuccess,
}: AssignClientOriginBranchModalProps) {
  const queryClient = useQueryClient();
  const showSuccess = useSnackbarStore((s) => s.showSuccess);
  const showError = useSnackbarStore((s) => s.showError);
  const [selected, setSelected] = useState<BranchCatalogItem | null>(null);

  const branchesQuery = useQuery({
    queryKey: ["branches", "catalog", "client-origin"],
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
    if (currentBranchId == null || branches.length === 0) return;
    setSelected(branches.find((b) => b.id === currentBranchId) ?? null);
  }, [open, currentBranchId, branches]);

  const mutation = useMutation({
    mutationFn: async (branchId: number) => {
      const result = await updateClientOriginBranch(clientId, branchId);
      return unwrapOrThrow(result);
    },
    onSuccess: async (data) => {
      showSuccess(data.message);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["clients"] }),
        queryClient.invalidateQueries({
          queryKey: ["clients", "detail", clientId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["clients", clientId, "information"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["clients", "collection-activities", clientId],
        }),
      ]);
      onSuccess?.(data.originBranch);
      onClose();
    },
    onError: (error) => {
      showError(getApiErrorMessage(error));
    },
  });

  const handleSave = () => {
    if (!selected) return;
    mutation.mutate(selected.id);
  };

  return (
    <SideModal
      open={open}
      onClose={onClose}
      title="Asignar sucursal de origen"
      maxWidth="sm"
    >
      <Stack spacing={2}>
        <Typography variant="body2" color="text.secondary">
          Este dato es administrativo y no restringe compras, abonos ni
          entregas en otras sucursales.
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
            disabled={mutation.isPending}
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
          <Button variant="outlined" onClick={onClose} disabled={mutation.isPending}>
            Cancelar
          </Button>
          <Button
            variant="contained"
            onClick={handleSave}
            disabled={!selected || mutation.isPending}
          >
            {mutation.isPending ? "Guardando…" : "Guardar"}
          </Button>
        </Stack>
      </Stack>
    </SideModal>
  );
}

const AssignClientOriginBranchModalPage = () => null;

export default AssignClientOriginBranchModalPage;
