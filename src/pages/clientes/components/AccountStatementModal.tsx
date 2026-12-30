import { useState } from "react";
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  Stack,
} from "@mui/material";
import {
  Download,
  MessageCircle,
  Printer,
  FileText,
  X as CloseIcon,
} from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  DialogContent,
  ModalHeader,
  ModalTitle,
  ModalDescription,
  CloseButton,
} from "@/components/ModalForm/styles";
import {
  getClientAccountStatementPdf,
  sendClientAccountStatementWhatsapp,
} from "@/services/clients.service";
import { getApiErrorMessage, unwrapOrThrow, type ApiError } from "@/lib/axios";
import { downloadBlob, printPdfBlob } from "@/lib/printing/print-pdf";
import { useSnackbarStore } from "@/store/useSnackbarStore";

export interface AccountStatementModalProps {
  open: boolean;
  clientId: number;
  onClose: () => void;
}

type PdfAction = "print" | "download" | null;

function buildFilename(clientId: number): string {
  const stamp = new Date().toISOString().slice(0, 10);
  return `estado-de-cuenta-${clientId}-${stamp}.pdf`;
}

export function AccountStatementModal({
  open,
  clientId,
  onClose,
}: AccountStatementModalProps) {
  const showSuccess = useSnackbarStore((state) => state.showSuccess);
  const showError = useSnackbarStore((state) => state.showError);
  const queryClient = useQueryClient();
  const [pdfAction, setPdfAction] = useState<PdfAction>(null);
  // FOLY-301: el mensaje le llega al cliente, así que se confirma antes.
  const [confirmingWhatsapp, setConfirmingWhatsapp] = useState(false);
  const [whatsappWarning, setWhatsappWarning] = useState<string | null>(null);

  const resetAndClose = () => {
    setConfirmingWhatsapp(false);
    setWhatsappWarning(null);
    onClose();
  };

  const whatsappMutation = useMutation({
    mutationFn: async () => {
      const result = await sendClientAccountStatementWhatsapp(clientId);
      return unwrapOrThrow(result);
    },
    onSuccess: (data) => {
      showSuccess(`Estado de cuenta enviado a ${data.sentTo}`);
      resetAndClose();
    },
    onError: (error) => {
      setConfirmingWhatsapp(false);
      const code = (error as { apiError?: ApiError }).apiError?.errorCode;
      if (code === "INVALID_CLIENT_PHONE") {
        setWhatsappWarning(getApiErrorMessage(error));
        return;
      }
      showError(
        getApiErrorMessage(error) ||
        "No se pudo enviar por WhatsApp. Usa la impresión o descarga manual.",
      );
    },
    // El intento queda en Actividad, haya salido bien o no.
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: ["clients", "collection-activities", clientId],
      }),
  });

  const busy = pdfAction != null || whatsappMutation.isPending;

  const handlePdfAction = async (action: Exclude<PdfAction, null>) => {
    if (busy) return;
    setPdfAction(action);
    try {
      const blob = await getClientAccountStatementPdf(clientId);
      if (action === "print") {
        await printPdfBlob(blob, { jobName: buildFilename(clientId) });
      } else {
        downloadBlob(blob, buildFilename(clientId));
        showSuccess("Estado de cuenta descargado.");
      }
      resetAndClose();
    } catch (error) {
      showError(
        getApiErrorMessage(error) ||
        "No se pudo generar el estado de cuenta. Intenta de nuevo.",
      );
    } finally {
      setPdfAction(null);
    }
  };

  const handleClose = () => {
    if (busy) return;
    resetAndClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="xs" fullWidth>
      <DialogContent>
        <ModalHeader>
          <Stack direction="row" spacing={1} alignItems="flex-start" flex={1}>
            <Stack
              alignItems="center"
              justifyContent="center"
              sx={{
                width: 40,
                height: 40,
                borderRadius: 2,
                bgcolor: "grey.100",
                flexShrink: 0,
              }}>
              <FileText size={20} />
            </Stack>
            <Stack flex={1}>
              <ModalTitle>Estado de cuenta</ModalTitle>
              <ModalDescription>
                {confirmingWhatsapp
                  ? "Se enviará el PDF actualizado al WhatsApp registrado del cliente. ¿Deseas continuar?"
                  : "¿Qué deseas hacer con el estado de cuenta?"}
              </ModalDescription>
            </Stack>
          </Stack>
          <CloseButton
            onClick={handleClose}
            disabled={busy}>
            <CloseIcon size={18} />
          </CloseButton>
        </ModalHeader>

        {confirmingWhatsapp ? (
          <Stack direction="row" spacing={1.5} justifyContent="flex-end" sx={{ mt: 2 }}>
            <Button
              variant="outlined"
              disabled={busy}
              onClick={() => setConfirmingWhatsapp(false)}>
              Regresar
            </Button>
            <Button
              variant="contained"
              startIcon={
                whatsappMutation.isPending ? <CircularProgress size={16} color="inherit" /> : <MessageCircle size={18} />
              }
              disabled={busy}
              onClick={() => whatsappMutation.mutate()}>
              Confirmar envío
            </Button>
          </Stack>
        ) : (
          <Stack spacing={2} sx={{ mt: 2 }}>
            {whatsappWarning ? (
              <Alert severity="warning">{whatsappWarning}</Alert>
            ) : null}
            <Button
              variant="option"
              color="inherit"
              startIcon={
                (pdfAction === "print") ? <CircularProgress size={16} color="inherit" /> : <Printer size={18} />
              }
              disabled={busy}
              onClick={() => {
                void handlePdfAction("print");
              }}>
              Imprimir
            </Button>
            <Button
              variant="option"
              color="inherit"
              startIcon={
                (pdfAction === "download") ? <CircularProgress size={16} color="inherit" /> : <Download size={18} />
              }
              disabled={busy}
              onClick={() => {
                void handlePdfAction("download");
              }}>
              Descargar PDF
            </Button>
            <Button
              variant="contained"
              color="primary"
              startIcon={<MessageCircle size={18} />}
              disabled={busy}
              onClick={() => {
                setWhatsappWarning(null);
                setConfirmingWhatsapp(true);
              }}>
              Enviar por WhatsApp
            </Button>
          </Stack>
        )}
      </DialogContent>
    </Dialog>
  );
}

const AccountStatementModalPage = () => null;

export default AccountStatementModalPage;
