/** Vigencia comercial de cotizaciones (borradores) en días desde created_at. */
export const QUOTATION_VALIDITY_DAYS = 7;

export type QuotationFollowUpStatus =
  | "empty"
  | "vigente"
  | "por_vencer"
  | "vencida";

const POR_VENCER_DAYS = 2;

export function resolveQuotationFollowUpStatus(params: {
  itemCount: number;
  daysUntilExpiry: number | null | undefined;
}): QuotationFollowUpStatus {
  if (params.itemCount <= 0) {
    return "empty";
  }
  const days = params.daysUntilExpiry;
  if (days == null) {
    return "vigente";
  }
  if (days < 0) {
    return "vencida";
  }
  if (days <= POR_VENCER_DAYS) {
    return "por_vencer";
  }
  return "vigente";
}
