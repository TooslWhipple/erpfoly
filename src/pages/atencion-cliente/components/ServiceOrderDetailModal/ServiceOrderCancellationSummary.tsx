import {
  Alert,
  Checkbox,
  FormControlLabel,
  Skeleton,
  Typography,
} from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import numeral from "numeral";
import { SummaryCard, SummaryRow } from "@/components/SaleCancellationModal/styles";
import { getApiErrorMessage, unwrapOrThrow } from "@/lib/axios";
import { getServiceOrderCancellationPreview } from "@/services/service-orders.service";

function formatCurrency(value: number): string {
  return numeral(value).format("$0,0.00");
}

function formatPercent(value: number): string {
  return `${numeral(value).format("0.[##]")}%`;
}

export interface ServiceOrderCancellationSummaryProps {
  serviceOrderId: string;
  waivePenalty: boolean;
  /** The request was already authorized: the decision is read-only. */
  locked: boolean;
  disabled?: boolean;
  onWaivePenaltyChange: (waived: boolean) => void;
}

export function ServiceOrderCancellationSummary({
  serviceOrderId,
  waivePenalty,
  locked,
  disabled = false,
  onWaivePenaltyChange,
}: ServiceOrderCancellationSummaryProps) {
  const previewQuery = useQuery({
    queryKey: ["service-order-cancellation-preview", serviceOrderId],
    queryFn: async () =>
      unwrapOrThrow(await getServiceOrderCancellationPreview(serviceOrderId)),
    retry: false,
  });

  if (previewQuery.isPending) {
    return <Skeleton variant="rounded" height={160} />;
  }
  if (previewQuery.isError) {
    return (
      <Alert severity="error">{getApiErrorMessage(previewQuery.error)}</Alert>
    );
  }

  const preview = previewQuery.data;
  const penalty = preview.penalty;
  const penaltyWaived = penalty !== null && waivePenalty;
  const netCredited = penaltyWaived
    ? preview.grossCreditedAmount
    : preview.creditedAmount;

  return (
    <>
      <SummaryCard>
        <Typography variant="subtitle2">Resumen</Typography>
        <SummaryRow>
          <Typography variant="body1" fontWeight={600}>
            Total a cancelar
          </Typography>
          <Typography variant="body1" fontWeight={600}>
            {formatCurrency(preview.totalAmount)}
          </Typography>
        </SummaryRow>
        {penalty ? (
          <>
            <SummaryRow>
              <Typography variant="body2" color="text.secondary">
                Abonado a devolver
              </Typography>
              <Typography variant="body2">
                {formatCurrency(preview.grossCreditedAmount)}
              </Typography>
            </SummaryRow>
            <SummaryRow>
              <Typography variant="body2" color="error.main">
                Cargo por cancelación ({formatPercent(penalty.ratePercent)})
                {penaltyWaived ? " · condonado" : ""}
              </Typography>
              <Typography
                variant="body2"
                color="error.main"
                sx={
                  penaltyWaived ? { textDecoration: "line-through" } : undefined
                }
              >
                {penaltyWaived ? "" : "-"}
                {formatCurrency(penalty.amount)}
              </Typography>
            </SummaryRow>
          </>
        ) : null}
        <SummaryRow emphasis>
          <Typography variant="body2" color="success.main">
            Saldo a favor del cliente
          </Typography>
          <Typography variant="body2" color="success.main" fontWeight={600}>
            {formatCurrency(netCredited)}
          </Typography>
        </SummaryRow>
        <Typography variant="caption" color="text.secondary">
          Estimado: el saldo se calcula de nuevo cuando almacén recibe el
          artículo.
        </Typography>
      </SummaryCard>
      {penalty?.waivable ? (
        <FormControlLabel
          control={
            <Checkbox
              size="small"
              checked={penaltyWaived}
              disabled={disabled || locked}
              onChange={(event) => onWaivePenaltyChange(event.target.checked)}
            />
          }
          label={`Condonar cargo del ${formatPercent(penalty.ratePercent)} (Excepción gerencial)`}
        />
      ) : null}
      {!preview.hasClient && preview.grossCreditedAmount > 0 ? (
        <Alert severity="error">
          La venta no tiene cliente: asigna uno para abonar lo pagado como saldo
          a favor.
        </Alert>
      ) : null}
    </>
  );
}

const ServiceOrderCancellationSummaryPage = () => null;

export default ServiceOrderCancellationSummaryPage;
