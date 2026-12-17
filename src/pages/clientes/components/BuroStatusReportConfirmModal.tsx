"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FileUp } from "lucide-react";
import { ConfirmModal } from "@/components";
import { requestClientBuroStatusReport } from "@/services/clients.service";
import { getApiErrorMessage, unwrapOrThrow } from "@/lib/axios";
import { useSnackbarStore } from "@/store/useSnackbarStore";

export interface BuroStatusReportConfirmModalProps {
  open: boolean;
  clientId: number;
  onClose: () => void;
}

export function BuroStatusReportConfirmModal({
  open,
  clientId,
  onClose,
}: BuroStatusReportConfirmModalProps) {
  const queryClient = useQueryClient();
  const showSuccess = useSnackbarStore((s) => s.showSuccess);
  const showInfo = useSnackbarStore((s) => s.showInfo);
  const showError = useSnackbarStore((s) => s.showError);

  const mutation = useMutation({
    mutationFn: async () =>
      unwrapOrThrow(await requestClientBuroStatusReport(clientId)),
    onSuccess: async (data) => {
      if (data.alreadyPending) {
        showInfo(data.message);
      } else {
        showSuccess(data.message);
      }
      await queryClient.invalidateQueries({
        queryKey: ["clients", "collection-activities", clientId],
      });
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
      icon={<FileUp size={22} />}
      title="Reportar estatus a Buró"
      description="Se registrará una solicitud para reportar el estatus actual del cliente a Buró de Crédito. El envío se hará en cuanto la integración con Buró esté activa."
      confirmLabel="Registrar reporte"
    />
  );
}

const BuroStatusReportConfirmModalPage = () => null;

export default BuroStatusReportConfirmModalPage;
