import { useEffect, useMemo, useState } from "react";
import {
  Button,
  CircularProgress,
  FormControl,
  FormControlLabel,
  FormHelperText,
  FormLabel,
  MenuItem,
  Radio,
  RadioGroup,
  Stack,
  TextField,
} from "@mui/material";
import { SideModal } from "@/components/SideModal";
import type { BranchInventory } from "@/types/inventario.types";
import {
  createManualInventoryAdjustment,
  type InventoryAdjustmentReason,
  type ManualInventoryAdjustmentPayload,
} from "@/services/inventory.service";

export type AdjustmentMode = "increment" | "decrement" | "set_final";

const REASON_OPTIONS: Array<{
  value: InventoryAdjustmentReason;
  label: string;
}> = [
  { value: "LABELING_ERROR", label: "Error de etiquetado" },
  { value: "WRONG_FULFILLMENT", label: "Surtido incorrecto" },
  { value: "SURPLUS_MERCHANDISE", label: "Mercancía sobrante" },
  { value: "DISASSEMBLY", label: "Despiece" },
  { value: "OTHER", label: "Otro" },
];

export interface ManualInventoryAdjustmentModalProps {
  open: boolean;
  onClose: () => void;
  productId: number;
  branches: BranchInventory[];
  initialBranchId?: string | null;
  onSuccess: () => void | Promise<void>;
  showError: (message: string) => void;
  showSuccess: (message: string) => void;
}

function computeDelta(
  mode: AdjustmentMode,
  quantity: number,
  currentAvailable: number,
): number | null {
  if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isInteger(quantity)) {
    return null;
  }
  if (mode === "increment") return quantity;
  if (mode === "decrement") return -quantity;
  return quantity - currentAvailable;
}

export function ManualInventoryAdjustmentModal({
  open,
  onClose,
  productId,
  branches,
  initialBranchId,
  onSuccess,
  showError,
  showSuccess,
}: ManualInventoryAdjustmentModalProps) {
  const [branchId, setBranchId] = useState("");
  const [mode, setMode] = useState<AdjustmentMode>("decrement");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState<InventoryAdjustmentReason | "">(
    "LABELING_ERROR",
  );
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (!open) return;
    setBranchId(initialBranchId ?? branches[0]?.id ?? "");
    setMode("decrement");
    setQuantity("");
    setReason("LABELING_ERROR");
    setNotes("");
    setTouched(false);
    setLoading(false);
  }, [open, initialBranchId, branches]);

  const selectedBranch = useMemo(
    () => branches.find((b) => b.id === branchId) ?? null,
    [branches, branchId],
  );

  const qtyNumber = Number(quantity);
  const delta = selectedBranch
    ? computeDelta(mode, qtyNumber, selectedBranch.available)
    : null;

  const negativeError =
    delta != null &&
    selectedBranch != null &&
    selectedBranch.available + delta < 0;

  const notesOk = notes.trim().length > 0;
  const reasonOk = reason !== "";
  const quantityOk =
    Number.isInteger(qtyNumber) && qtyNumber > 0 && delta != null && delta !== 0;
  const canSubmit =
    Boolean(branchId) &&
    reasonOk &&
    notesOk &&
    quantityOk &&
    !negativeError &&
    !loading;

  const handleConfirm = async () => {
    setTouched(true);
    if (!canSubmit || !selectedBranch || delta == null || !reason) return;

    const payload: ManualInventoryAdjustmentPayload = {
      productId,
      branchId: Number(selectedBranch.id),
      field: "existence",
      delta,
      reason,
      notes: notes.trim(),
    };

    setLoading(true);
    const result = await createManualInventoryAdjustment(payload);
    setLoading(false);

    if (result.error || result.data === null) {
      showError(
        result.error?.message ?? "No se pudo aplicar el ajuste de inventario",
      );
      return;
    }

    const accounting =
      result.data.accountingStatus === "pending"
        ? " La póliza contable se procesará en segundo plano."
        : "";
    showSuccess(`Ajuste aplicado correctamente.${accounting}`);
    await onSuccess();
    onClose();
  };

  return (
    <SideModal
      open={open}
      onClose={onClose}
      title="Ajuste manual de inventario"
      description="Corrige Disponible en la sucursal seleccionada. Quedará registrado en Actividad del artículo."
      maxWidth="md"
      disableClose={loading}
    >
      <Stack spacing={2} sx={{ pt: 1 }}>
        <TextField
          select
          label="Sucursal"
          value={branchId}
          onChange={(e) => setBranchId(e.target.value)}
          required
          fullWidth
          size="small"
          disabled={loading}
        >
          {branches.map((b) => (
            <MenuItem key={b.id} value={b.id}>
              {b.branchName} (Disponible: {b.available})
            </MenuItem>
          ))}
        </TextField>

        <FormControl disabled={loading}>
          <FormLabel>Tipo de ajuste</FormLabel>
          <RadioGroup
            value={mode}
            onChange={(e) => setMode(e.target.value as AdjustmentMode)}
          >
            <FormControlLabel
              value="increment"
              control={<Radio size="small" />}
              label="Incremento"
            />
            <FormControlLabel
              value="decrement"
              control={<Radio size="small" />}
              label="Decremento"
            />
            <FormControlLabel
              value="set_final"
              control={<Radio size="small" />}
              label="Cantidad final en Disponible"
            />
          </RadioGroup>
        </FormControl>

        <TextField
          label={
            mode === "set_final"
              ? "Cantidad final (Disponible)"
              : "Cantidad"
          }
          type="number"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          required
          fullWidth
          size="small"
          disabled={loading}
          inputProps={{ min: 1, step: 1 }}
          error={touched && (!quantityOk || negativeError)}
          helperText={
            negativeError
              ? "El ajuste dejaría Disponible en negativo"
              : delta != null && delta !== 0
                ? `Se aplicará un delta de ${delta > 0 ? "+" : ""}${delta} (actual: ${selectedBranch?.available ?? 0})`
                : mode === "set_final" && delta === 0
                  ? "La cantidad final es igual a la actual"
                  : undefined
          }
        />

        <TextField
          select
          label="Motivo del ajuste"
          value={reason}
          onChange={(e) =>
            setReason(e.target.value as InventoryAdjustmentReason)
          }
          required
          fullWidth
          size="small"
          disabled={loading}
        >
          {REASON_OPTIONS.map((opt) => (
            <MenuItem key={opt.value} value={opt.value}>
              {opt.label}
            </MenuItem>
          ))}
        </TextField>

        <TextField
          label="Observaciones / Justificación"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          required
          fullWidth
          multiline
          minRows={3}
          size="small"
          disabled={loading}
          inputProps={{ maxLength: 440 }}
          error={touched && !notesOk}
          helperText={
            touched && !notesOk
              ? "La justificación es obligatoria"
              : `${notes.trim().length}/440`
          }
        />

        {!canSubmit && touched && (
          <FormHelperText error>
            Completa todos los campos obligatorios antes de confirmar.
          </FormHelperText>
        )}

        <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ pt: 1 }}>
          <Button variant="outlined" onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          <Button
            variant="contained"
            onClick={() => void handleConfirm()}
            disabled={!canSubmit}
            startIcon={
              loading ? <CircularProgress size={16} color="inherit" /> : undefined
            }
          >
            {loading ? "Aplicando…" : "Confirmar ajuste"}
          </Button>
        </Stack>
      </Stack>
    </SideModal>
  );
}
