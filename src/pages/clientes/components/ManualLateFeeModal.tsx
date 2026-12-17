"use client";

import { useMemo, useState } from "react";
import {
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  CircularProgress,
  InputAdornment,
  Stack,
  Typography,
} from "@mui/material";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { Checkbox, FormTextField } from "@/components";
import { SideModal } from "@/components/SideModal";
import {
  applyManualLateFee,
  getManualLateFeePreview,
} from "@/services/clients.service";
import { getApiErrorMessage, unwrapOrThrow } from "@/lib/axios";
import { useSnackbarStore } from "@/store/useSnackbarStore";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { formatDate } from "@/utils/date";
import { formatMxn, formatPercent } from "@/utils/number";
import {
  groupManualLateFeeByCredit,
  pluralize,
  shouldExpandManualLateFeeGroups,
} from "@/utils/manualLateFee";
import {
  LateFeeCreditGroup,
  LateFeeFooter,
  LateFeeInstallmentRow,
  LateFeeScrollArea,
  LateFeeSpinnerSlot,
  LateFeeTotalValue,
} from "@/styles/clientes/manualLateFee.styles";

/** Same limit as the API (`MAX_MANUAL_LATE_FEE_DAYS`). */
const MAX_DAYS = 365;
const PREVIEW_DEBOUNCE_MS = 300;

export interface ManualLateFeeModalProps {
  open: boolean;
  clientId: number;
  onClose: () => void;
}

function parseDays(value: string): number | null {
  if (!/^\d+$/.test(value.trim())) return null;
  const days = Number(value);
  return days >= 1 && days <= MAX_DAYS ? days : null;
}

export function ManualLateFeeModal({
  open,
  clientId,
  onClose,
}: ManualLateFeeModalProps) {
  const queryClient = useQueryClient();
  const showSuccess = useSnackbarStore((s) => s.showSuccess);
  const showError = useSnackbarStore((s) => s.showError);
  const [daysInput, setDaysInput] = useState("");
  const [reportToBuro, setReportToBuro] = useState(false);
  /** `null` until the user opens or closes a credit: then the default applies. */
  const [expandedCreditIds, setExpandedCreditIds] =
    useState<Set<number> | null>(null);
  const days = parseDays(daysInput);
  const previewDays = useDebouncedValue(days, PREVIEW_DEBOUNCE_MS);
  const daysError =
    daysInput.trim() !== "" && days == null
      ? `Captura un número entero de días entre 1 y ${MAX_DAYS}.`
      : undefined;

  const previewQuery = useQuery({
    queryKey: ["clients", clientId, "payroll", "late-fee-preview", previewDays],
    queryFn: async () =>
      unwrapOrThrow(await getManualLateFeePreview(clientId, previewDays!)),
    enabled: open && previewDays != null,
    placeholderData: keepPreviousData,
  });
  const preview = days != null ? previewQuery.data : undefined;
  const isPreviewCurrent = preview != null && preview.days === days;
  // Also true while the debounce waits, so the feedback starts on the keystroke.
  const isRefreshing =
    days != null &&
    !previewQuery.isError &&
    (previewQuery.isFetching || !isPreviewCurrent);

  const groups = useMemo(
    () => groupManualLateFeeByCredit(preview?.installments ?? []),
    [preview],
  );
  const expandedByDefault = shouldExpandManualLateFeeGroups(groups);
  const isExpanded = (creditId: number) =>
    expandedCreditIds ? expandedCreditIds.has(creditId) : expandedByDefault;
  const toggleCredit = (creditId: number) => {
    setExpandedCreditIds((previous) => {
      const next = new Set(
        previous ??
          (expandedByDefault ? groups.map((group) => group.creditId) : []),
      );
      if (next.has(creditId)) {
        next.delete(creditId);
      } else {
        next.add(creditId);
      }
      return next;
    });
  };

  const handleClose = () => {
    setDaysInput("");
    setReportToBuro(false);
    setExpandedCreditIds(null);
    onClose();
  };

  const mutation = useMutation({
    mutationFn: async () =>
      unwrapOrThrow(
        await applyManualLateFee(clientId, { days: days!, reportToBuro }),
      ),
    onSuccess: async (data) => {
      showSuccess(`${data.message} Total: ${formatMxn(data.total)}.`);
      await queryClient.invalidateQueries({ queryKey: ["clients"] });
      handleClose();
    },
    onError: (error) => showError(getApiErrorMessage(error)),
  });

  const installmentCount = preview?.installments.length ?? 0;
  const canApply =
    isPreviewCurrent &&
    installmentCount > 0 &&
    !previewQuery.isFetching &&
    !mutation.isPending;

  const renderList = () => {
    if (days == null) {
      return (
        <Typography variant="body2" color="text.secondary" py={2}>
          Captura los días para ver la mora de cada parcialidad vencida.
        </Typography>
      );
    }
    if (previewQuery.isError) {
      return (
        <Typography variant="body2" color="error" py={2}>
          {getApiErrorMessage(previewQuery.error)}
        </Typography>
      );
    }
    if (!preview) {
      return (
        <Stack alignItems="center" py={3}>
          <CircularProgress size={28} />
        </Stack>
      );
    }
    if (installmentCount === 0) {
      return (
        <Typography variant="body2" py={2}>
          El cliente no tiene parcialidades vencidas a las que aplicar mora.
        </Typography>
      );
    }
    return groups.map((group) => (
      <LateFeeCreditGroup
        key={group.creditId}
        disableGutters
        expanded={isExpanded(group.creditId)}
        onChange={() => toggleCredit(group.creditId)}
        slotProps={{ transition: { unmountOnExit: true } }}
      >
        <AccordionSummary expandIcon={<ChevronDown size={18} />}>
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            spacing={2}
            width="100%"
            minWidth={0}
          >
            <Box minWidth={0}>
              <Typography variant="body2" fontWeight={600} noWrap>
                {group.saleFolio}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {pluralize(
                  group.lines.length,
                  "parcialidad vencida",
                  "parcialidades vencidas",
                )}
              </Typography>
            </Box>
            <Typography variant="body2" fontWeight={600} whiteSpace="nowrap">
              {formatMxn(group.subtotal)}
            </Typography>
          </Stack>
        </AccordionSummary>
        <AccordionDetails sx={{ p: 0 }}>
          {group.lines.map((line) => (
            <LateFeeInstallmentRow key={line.installmentId}>
              <Box minWidth={0}>
                <Typography variant="body2">
                  Parcialidad {line.installmentNumber}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Venció {formatDate(line.dueDate, "dateNumeric")} · Capital{" "}
                  {formatMxn(line.outstandingPrincipal)}
                </Typography>
              </Box>
              <Typography variant="body2" whiteSpace="nowrap">
                {formatMxn(line.amount)}
              </Typography>
            </LateFeeInstallmentRow>
          ))}
        </AccordionDetails>
      </LateFeeCreditGroup>
    ));
  };

  return (
    <SideModal
      open={open}
      onClose={handleClose}
      disableClose={mutation.isPending}
      title="Aplicar mora manual"
      description="Se calcula igual que la mora automática: capital vencido × tasa moratoria anual ÷ 365 × días."
      maxWidth="sm"
      lockContentScroll
      contentSx={{ flex: 1, minHeight: 0 }}
    >
      <Stack spacing={1} flexShrink={0}>
        <FormTextField
          label="Días de mora"
          placeholder="Ej. 5"
          value={daysInput}
          onChange={(event) => setDaysInput(event.target.value)}
          error={Boolean(daysError)}
          helperText={daysError}
          disabled={mutation.isPending}
          inputProps={{ inputMode: "numeric" }}
          InputProps={{
            endAdornment: (
              <InputAdornment position="end">
                <LateFeeSpinnerSlot
                  role="status"
                  aria-label={isRefreshing ? "Calculando mora" : undefined}
                >
                  {isRefreshing ? <CircularProgress size={16} /> : null}
                </LateFeeSpinnerSlot>
              </InputAdornment>
            ),
          }}
          fullWidth
          required
        />
        {preview && installmentCount > 0 ? (
          <Typography variant="body2" color="text.secondary">
            Tasa moratoria anual vigente: {formatPercent(preview.annualRate)} ·{" "}
            {pluralize(installmentCount, "parcialidad vencida", "parcialidades vencidas")}{" "}
            en {pluralize(groups.length, "crédito", "créditos")}
          </Typography>
        ) : null}
      </Stack>

      <LateFeeScrollArea
        aria-busy={isRefreshing}
        refreshing={isRefreshing && preview != null}
      >
        {renderList()}
      </LateFeeScrollArea>

      <LateFeeFooter>
        <Stack direction="row" justifyContent="space-between" alignItems="baseline">
          <Typography variant="subtitle2">Total de mora</Typography>
          <Typography variant="h6" fontWeight={700}>
            <LateFeeTotalValue refreshing={isRefreshing}>
              {preview ? formatMxn(preview.total) : "—"}
            </LateFeeTotalValue>
          </Typography>
        </Stack>
        <Stack spacing={0.5}>
          <Checkbox
            value="report-to-buro"
            label="Enviar a Buró de Crédito la mora generada"
            checked={reportToBuro}
            onChange={(event) => setReportToBuro(event.target.checked)}
            disabled={mutation.isPending}
          />
          <Typography variant="caption" color="text.secondary">
            El reporte queda pendiente de envío hasta que la integración con
            Buró esté activa.
          </Typography>
        </Stack>
        <Stack direction="row" spacing={1} justifyContent="flex-end">
          <Button
            variant="outlined"
            onClick={handleClose}
            disabled={mutation.isPending}
          >
            Cancelar
          </Button>
          <Button
            variant="contained"
            onClick={() => mutation.mutate()}
            disabled={!canApply}
          >
            {mutation.isPending ? "Aplicando…" : "Aplicar mora"}
          </Button>
        </Stack>
      </LateFeeFooter>
    </SideModal>
  );
}

const ManualLateFeeModalPage = () => null;

export default ManualLateFeeModalPage;
