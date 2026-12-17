"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck } from "lucide-react";
import { ConfirmModal } from "@/components";
import { setClientPayroll } from "@/services/clients.service";
import { getApiErrorMessage, unwrapOrThrow } from "@/lib/axios";
import { useSnackbarStore } from "@/store/useSnackbarStore";
import { formatMxn } from "@/utils/number";

export interface PayrollFlagConfirmModalProps {
  open: boolean;
  clientId: number;
  /** Current state; confirming switches it. */
  isPayroll: boolean;
  onClose: () => void;
}

export function PayrollFlagConfirmModal({
  open,
  clientId,
  isPayroll,
  onClose,
}: PayrollFlagConfirmModalProps) {
  const queryClient = useQueryClient();
  const showSuccess = useSnackbarStore((s) => s.showSuccess);
  const showError = useSnackbarStore((s) => s.showError);

  const mutation = useMutation({
    mutationFn: async () =>
      unwrapOrThrow(await setClientPayroll(clientId, !isPayroll)),
    onSuccess: async (data) => {
      showSuccess(
        data.carriedOverLateFee > 0
          ? `${data.message} Se conservó la mora acumulada: ${formatMxn(data.carriedOverLateFee)}.`
          : data.message,
      );
      await queryClient.invalidateQueries({ queryKey: ["clients"] });
      onClose();
    },
    onError: (error) => showError(getApiErrorMessage(error)),
  });

  return (
    <ConfirmModal
      open={open}
      onClose={onClose}
      onConfirm={() => mutation.mutate()}
      loading={mutation.isPending}
      icon={<BadgeCheck size={22} />}
      title={
        isPayroll ? "Quitar crédito de nómina" : "Marcar como crédito de nómina"
      }
      description={
        isPayroll
          ? "El cliente vuelve al cálculo normal: la mora automática y el reporte automático a Buró aplican a partir de hoy, sin cobrar los días que tuvo el distintivo."
          : "El cliente deja de generar mora automática y queda fuera del reporte automático a Buró. La mora que ya debe hoy se conserva. Desde su perfil, Crédito y Gerencia podrán aplicarle mora manual o reportarlo a Buró."
      }
      confirmLabel={isPayroll ? "Quitar distintivo" : "Marcar como nómina"}
    />
  );
}

const PayrollFlagConfirmModalPage = () => null;

export default PayrollFlagConfirmModalPage;
