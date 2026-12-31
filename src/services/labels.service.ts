import axios from "axios";
import { api, get } from "@/lib/axios";
import type { AxiosConfigWithSkipToast } from "@/lib/axios";
import type { LabelPrintMode } from "@/lib/printing";

export interface LabelTypeInfo {
  type: string;
  version: string;
  dimensions: {
    widthMm: number;
    heightMm: number;
    orientation: string;
    dpi: number;
  };
}

export async function getLabelTypes(): Promise<LabelTypeInfo[]> {
  const result = await get<LabelTypeInfo[]>("/labels/types");
  if (result.error) {
    throw new Error(result.error.message);
  }
  return result.data ?? [];
}

async function blobFromPdfResponse(data: unknown, fallbackMessage: string): Promise<Blob> {
  if (data instanceof Blob) {
    const looksJson =
      data.type.includes("application/json") || data.type.includes("text/plain");
    if (looksJson) {
      const text = await data.text();
      try {
        const json = JSON.parse(text) as {
          error?: { message?: string };
          message?: string;
        };
        throw new Error(json.error?.message ?? json.message ?? fallbackMessage);
      } catch (error) {
        if (error instanceof SyntaxError) {
          throw new Error(fallbackMessage);
        }
        throw error;
      }
    }
    return data.type.includes("pdf")
      ? data
      : new Blob([data], { type: "application/pdf" });
  }

  return new Blob([data as BlobPart], { type: "application/pdf" });
}

export async function fetchLabelPdf(
  labelType: string,
  payload: Record<string, unknown>,
): Promise<Blob> {
  try {
    const response = await api.post(`/labels/${labelType}/pdf`, payload, {
      params: { disposition: "inline" },
      responseType: "blob",
      skipGlobalErrorToast: true,
    } as AxiosConfigWithSkipToast);
    return blobFromPdfResponse(response.data, "Error al generar la etiqueta");
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.data instanceof Blob) {
      return blobFromPdfResponse(error.response.data, "Error al generar la etiqueta");
    }
    throw error instanceof Error
      ? error
      : new Error("Error al generar la etiqueta");
  }
}

/** Active, in-date promotion that applies to a product label. */
export interface EtiquetaVentaPromotionOption {
  promotionId: number;
  code: string;
  name: string;
  /** Percent points, 0–100. */
  discountRate: number;
  /** Enganche percent points, 0–100. */
  advanceRate: number;
  /** Credit terms ordered by months ascending. The label prints the longest. */
  creditTermMonths: number[];
  /** Longest configured credit term, or null when the promotion has none. */
  printedCreditMonths: number | null;
  /** Down payment percent the label uses for this credit promotion. */
  minDownPaymentPercent: number;
  purchaseTypeCodes: string[];
  startDate: string;
  endDate: string | null;
}

export interface EtiquetaVentaPromotionsResponse {
  /**
   * Price the label prints as "Precio de lista": stored last_price when
   * present, otherwise cost + department margin + IVA. Same value as the PDF.
   */
  shelfListPrice: number;
  promotions: EtiquetaVentaPromotionOption[];
}

export async function getEtiquetaVentaPromotions(
  productId: number,
  branchId?: number | null,
): Promise<EtiquetaVentaPromotionsResponse> {
  const result = await get<EtiquetaVentaPromotionsResponse>(
    `/labels/etiqueta-venta/products/${productId}/promotions`,
    branchId != null ? { params: { branchId } } : undefined,
  );
  if (result.error) {
    throw new Error(result.error.message);
  }
  return result.data ?? { shelfListPrice: 0, promotions: [] };
}

export interface FetchEtiquetaVentaPdfPayload {
  productId: number;
  quantity: number;
  promotionId?: number | null;
  cashPromotionId?: number | null;
  creditPromotionId?: number | null;
  branchId?: number | null;
}

/** Product-driven sale labels (`etiqueta-venta`). */
export async function fetchEtiquetaVentaPdf(
  payload: FetchEtiquetaVentaPdfPayload,
): Promise<Blob> {
  return fetchLabelPdf("etiqueta-venta", {
    productId: payload.productId,
    quantity: payload.quantity,
    cashPromotionId: payload.cashPromotionId ?? null,
    creditPromotionId: payload.creditPromotionId ?? null,
    promotionId: payload.promotionId ?? null,
    branchId: payload.branchId ?? null,
  });
}

export async function fetchReceptionLabelsPdf(
  receptionId: number,
  options: {
    mode?: LabelPrintMode;
    skip?: number;
    username?: string;
    password?: string;
  } = {},
): Promise<Blob> {
  try {
    const body =
      options.username != null && options.password != null
        ? { username: options.username, password: options.password }
        : undefined;
    const response = await api.post(
      `/merchandise-receptions/${receptionId}/labels/pdf`,
      body,
      {
        params: {
          mode: options.mode ?? "all",
          ...(options.skip != null ? { skip: options.skip } : {}),
        },
        responseType: "blob",
        skipGlobalErrorToast: true,
      } as AxiosConfigWithSkipToast,
    );
    return blobFromPdfResponse(
      response.data,
      "Error al generar las etiquetas de la recepción",
    );
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.data instanceof Blob) {
      return blobFromPdfResponse(
        error.response.data,
        "Error al generar las etiquetas de la recepción",
      );
    }
    if (axios.isAxiosError(error)) {
      throw new Error(
        "No se pudieron generar las etiquetas. Intenta de nuevo.",
      );
    }
    throw error instanceof Error
      ? error
      : new Error("Error al generar las etiquetas de la recepción");
  }
}
