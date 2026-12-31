import axios from "axios";
import {
  api,
  get,
  post,
  put,
  patch,
  del,
  getApiErrorMessage,
  unwrapOrThrow,
} from "@/lib/axios";
import type {
  ApiResult,
  AxiosConfigWithSkipToast,
  PaginatedRowsResponse,
} from "@/lib/axios";
import { throwIfEconomicRevisionRequired } from "@/utils/economicRevision";
import { throwIfSaleStockChanged } from "@/utils/saleStockChanged";
import type { EconomicRevisionPreview } from "@/utils/economicRevision";
import type {
  PickupReceiver,
  PickupReceiverPayload,
} from "@/types/saleHandover.types";
import { buildListUrl } from "@/lib/apiHelpers";
import { dataUrlToFile } from "@/utils/creditApplicationIntake";
import { downloadBlob, printPdfBlob } from "@/lib/printing";
import type {
  CartItemLowRotation,
  CartItemPromotion,
  SaleListItem,
  GetSalesParams,
  CashierSalesTabCounts,
  ProductSearchResult,
  ProductDetail,
  SaleDetail,
  LayawayOfferView,
  DeliveryAvailabilityItem,
  SetDeliveryDatePayload,
  DiscountRequestReason,
  RedDeliveryListItem,
  GetRedDeliveriesParams,
  CancelRedDeliveryPayload,
  LayawayBalance,
} from "@/types/ventas.types";

export type { SaleListItem, GetSalesParams };

const BASE = "/pos";

async function postPosSaleAction<T>(
  url: string,
  payload: unknown,
): Promise<ApiResult<T>> {
  try {
    const config: AxiosConfigWithSkipToast = { skipGlobalErrorToast: true };
    const { data } = await api.post<T>(url, payload, config);
    return { data, error: null };
  } catch (err) {
    if (axios.isAxiosError(err)) {
      throwIfEconomicRevisionRequired(err.response?.data);
      throwIfSaleStockChanged(err.response?.data);
    }
    return {
      data: null,
      error: { message: getApiErrorMessage(err) },
    };
  }
}

export type GetSalesResponse = PaginatedRowsResponse<SaleListItem> & {
  cashierTabCounts?: CashierSalesTabCounts;
};

export async function getSales(
  params: GetSalesParams,
): Promise<ApiResult<GetSalesResponse>> {
  return get<GetSalesResponse>(buildListUrl(`${BASE}/sales`, params));
}

export interface SearchProductsParams {
  search?: string;
  page?: number;
  limit?: number;
  branch_id?: number;
}

export interface PosProductByCode {
  id: number;
  code: string;
  name: string;
}

export type SearchProductsResponse = PaginatedRowsResponse<ProductSearchResult>;

export async function searchProducts(
  params: SearchProductsParams,
): Promise<ApiResult<SearchProductsResponse>> {
  return get<SearchProductsResponse>(
    buildListUrl(`${BASE}/products/search`, params),
  );
}

export async function lookupPosProductByCode(
  code: string,
  branchId: number,
): Promise<ApiResult<PosProductByCode>> {
  return get<PosProductByCode>(
    buildListUrl(`${BASE}/products/by-code`, { code, branch_id: branchId }),
  );
}

export async function getProductDetail(
  productId: number,
  currentBranchId?: number,
  includeOthers?: boolean,
  purchaseTypeId?: number,
): Promise<ApiResult<ProductDetail>> {
  const params = new URLSearchParams();
  if (currentBranchId !== undefined) {
    params.set("currentBranchId", String(currentBranchId));
  }
  if (includeOthers) {
    params.set("includeOthers", "true");
  }
  if (purchaseTypeId != null) {
    params.set("purchaseTypeId", String(purchaseTypeId));
  }
  const query = params.toString();
  return get<ProductDetail>(
    `${BASE}/products/${productId}/detail${query ? `?${query}` : ""}`,
  );
}

export interface PurchaseType {
  id: number;
  code: string;
  name: string;
}

export async function getPurchaseTypes(): Promise<ApiResult<PurchaseType[]>> {
  return get<PurchaseType[]>(`${BASE}/purchase-types`);
}

export interface LayawayTerm {
  id: number;
  code: string;
  name: string;
  days: number;
}

export async function getLayawayTerms(): Promise<ApiResult<LayawayTerm[]>> {
  return get<LayawayTerm[]>(`${BASE}/layaway-terms`);
}

export interface CheckoutTenderPayload {
  payment_method: "CASH" | "CARD" | "TRANSFER";
  amount: number;
  received_amount?: number;
  payment_terminal_id?: number;
  reference?: string;
}

export interface CreateLayawayPayload {
  layaway_term_id: number;
  deposit_amount: number;
  payment_method: "CASH" | "CARD";
  payment_terminal_id?: number;
  tenders?: CheckoutTenderPayload[];
  economic_revision?: number;
  accept_revision?: boolean;
}

export async function createLayaway(
  saleId: number,
  payload: CreateLayawayPayload,
): Promise<ApiResult<{ id: number; sale_id: number }>> {
  return postPosSaleAction<{ id: number; sale_id: number }>(
    `${BASE}/sales/${saleId}/layaways`,
    payload,
  );
}

export interface RegisterLayawayPaymentPayload {
  payment_method: "CASH" | "CARD" | "TRANSFER";
  amount: number;
  notes?: string;
  payment_terminal_id?: number;
}

export interface RegisterLayawayPaymentResult {
  id: number;
  amount: number;
  layaway_status: "ACTIVE" | "EXPIRED" | "COMPLETED";
  branch_id: number;
}

export async function registerLayawayPayment(
  layawayId: number,
  payload: RegisterLayawayPaymentPayload,
): Promise<ApiResult<RegisterLayawayPaymentResult>> {
  return post<RegisterLayawayPaymentResult>(
    `${BASE}/layaways/${layawayId}/payments`,
    payload,
  );
}

/** Apartado ACTIVE/EXPIRED de un cliente en la sucursal activa de la caja (C2). */
export interface OpenClientLayaway {
  layawayId: number;
  saleId: number;
  folio: string;
  productName: string | null;
  productSku: string | null;
  purchaseDate: string;
  status: "ACTIVE" | "EXPIRED";
  totalAmount: number;
  principalPaid: number;
  principalOutstanding: number;
  lateFeeOutstanding: number;
  totalDue: number;
  expiresAt: string;
  paidPercent: number;
}

export async function getOpenClientLayaways(
  clientId: number,
): Promise<ApiResult<{ rows: OpenClientLayaway[] }>> {
  return get<{ rows: OpenClientLayaway[] }>(
    `${BASE}/clients/${clientId}/layaways/open`,
  );
}

export async function getLayawayBalance(
  layawayId: number,
): Promise<ApiResult<LayawayBalance>> {
  return get<LayawayBalance>(`${BASE}/layaways/${layawayId}/balance`);
}

export interface CreateSaleDraftPayload {
  branch_id: number;
  purchase_type_id: number;
  client_id?: number;
  origin: "STORE" | "ONLINE" | "PHONE";
  notes?: string;
}

export async function createSaleDraft(
  payload: CreateSaleDraftPayload,
): Promise<ApiResult<{ id: number; folio: string }>> {
  return post<{ id: number; folio: string }>(`${BASE}/sales`, payload);
}

export async function updateSaleClient(
  saleId: number,
  clientId: number,
): Promise<ApiResult<unknown>> {
  return patch<unknown>(`${BASE}/sales/${saleId}/client`, {
    client_id: clientId,
  });
}

export type UpdateSalePurchaseTypeCheckout =
  | { type: "CASH"; amountDue: number }
  | {
      type: "CREDIT";
      minimumDownPayment: number;
      financedAmount: number;
      creditAvailable: number;
      identityRequired: boolean;
      identityVerified: boolean;
      allowedTermMonths: number[];
    }
  | {
      type: "LAYAWAY";
      minimumDeposit: number;
      maximumDeposit: number;
      downPaymentRate: number;
      promotionName: string | null;
      terms: LayawayOfferView["terms"];
      selectedTermId: number | null;
    };

export interface UpdateSalePurchaseTypeResult {
  saleId: number;
  status: string;
  purchaseType: { id: number; code: string; name: string };
  economicRevision: number;
  discountInvalidated: boolean;
  items: Array<{
    id: number;
    productId: number;
    listPrice: number;
    discountAmount: number;
    totalAmount: number;
    promotionId: number | null;
    promotionCode: string | null;
  }>;
  totals: {
    subtotal: number;
    discountAmount: number;
    shippingAmount: number;
    loyaltyPointsValue: number;
    totalAmount: number;
  };
  checkout: UpdateSalePurchaseTypeCheckout;
}

export async function updateSalePurchaseType(
  saleId: number,
  payload: { purchase_type_id: number; economic_revision: number },
): Promise<ApiResult<UpdateSalePurchaseTypeResult>> {
  return patch<UpdateSalePurchaseTypeResult>(
    `${BASE}/sales/${saleId}/purchase-type`,
    payload,
  );
}

export async function updateSaleLayawayTerm(
  saleId: number,
  layawayTermId: number,
  economicRevision?: number,
): Promise<ApiResult<UpdateSalePurchaseTypeResult>> {
  return patch<UpdateSalePurchaseTypeResult>(
    `${BASE}/sales/${saleId}/layaway-term`,
    {
      layaway_term_id: layawayTermId,
      ...(economicRevision != null
        ? { economic_revision: economicRevision }
        : {}),
    },
  );
}

export async function updateSaleCreditDownPayment(
  saleId: number,
  amount: number | null,
): Promise<ApiResult<unknown>> {
  return patch<unknown>(`${BASE}/sales/${saleId}/credit-down-payment`, {
    credit_down_payment_amount: amount,
  });
}

export async function updateSaleLayawayDownPayment(
  saleId: number,
  amount: number | null,
): Promise<ApiResult<unknown>> {
  return patch<unknown>(`${BASE}/sales/${saleId}/layaway-down-payment`, {
    layaway_down_payment_amount: amount,
  });
}

export interface AddSaleItemPayload {
  product_id: number;
  quantity: number;
  inventory_sources?: Array<{ branch_id: number; quantity: number }>;
  /** Promoción elegida; sin valor, la de mayor descuento. */
  promotion_id?: number | null;
}

export async function addSaleItem(
  saleId: number,
  payload: AddSaleItemPayload,
): Promise<ApiResult<{ id: number }>> {
  return post<{ id: number }>(`${BASE}/sales/${saleId}/items`, payload);
}

export interface UpdateSaleItemPayload {
  quantity?: number;
  inventory_sources?: Array<{ branch_id: number; quantity: number }>;
  /** Re-resuelve la cobertura viva y deja el faltante como por surtir. */
  accept_shortfall?: boolean;
  /** null vuelve a la de mayor descuento; omitida, no cambia. */
  promotion_id?: number | null;
}

export async function updateSaleItem(
  saleId: number,
  itemId: number,
  payload: UpdateSaleItemPayload,
): Promise<ApiResult<unknown>> {
  return patch<unknown>(`${BASE}/sales/${saleId}/items/${itemId}`, payload);
}

export async function removeSaleItem(
  saleId: number,
  itemId: number,
): Promise<ApiResult<unknown>> {
  return del<unknown>(`${BASE}/sales/${saleId}/items/${itemId}`);
}

export interface RequestSaleDiscountPayload {
  items: Array<{
    saleItemId: number;
    pieces: Array<{
      reason: DiscountRequestReason;
      notes?: string;
    }>;
  }>;
}

export async function requestSaleDiscount(
  saleId: number,
  payload: RequestSaleDiscountPayload,
): Promise<ApiResult<unknown>> {
  return post<unknown>(`${BASE}/sales/${saleId}/discounts`, payload);
}

export async function invalidateSaleDiscount(
  discountRequestId: number,
): Promise<ApiResult<unknown>> {
  return post<unknown>(`${BASE}/discount-requests/${discountRequestId}/invalidate`, {});
}

export interface RegisterPaymentPayload {
  payment_method: "CASH" | "CARD" | "TRANSFER";
  amount: number;
  received_amount?: number;
  change_amount?: number;
  payment_terminal_id?: number;
}

export async function registerSalePayment(
  saleId: number,
  payload: RegisterPaymentPayload,
): Promise<ApiResult<unknown>> {
  return post<unknown>(`${BASE}/sales/${saleId}/payments`, payload);
}

export interface SaleInvoiceBillingPayload {
  rfc?: string;
  business_name?: string;
  tax_regime_id?: string;
  cfdi_use_id?: string;
  neighborhood_code?: string;
  street?: string;
  external_number?: string;
  postal_code?: string;
  email?: string;
}

export async function confirmSalePayment(
  saleId: number,
  payload?: SaleInvoiceBillingPayload,
): Promise<ApiResult<{ id: number; folio: string; status: string }>> {
  return post<{ id: number; folio: string; status: string }>(
    `${BASE}/sales/${saleId}/confirm`,
    payload,
  );
}

export async function checkoutSale(
  saleId: number,
  payload: SaleInvoiceBillingPayload & {
    tenders: CheckoutTenderPayload[];
    idempotency_key?: string;
    economic_revision: number;
    accept_revision?: boolean;
  },
): Promise<ApiResult<{ id: number; folio: string; status: string }>> {
  return postPosSaleAction<{ id: number; folio: string; status: string }>(
    `${BASE}/sales/${saleId}/checkout`,
    payload,
  );
}

export interface ConfirmCreditSalePayload extends SaleInvoiceBillingPayload {
  term_months: number;
  down_payment: number;
  payment_method: "CASH" | "CARD";
  payment_terminal_id?: number;
  tenders?: CheckoutTenderPayload[];
  economic_revision: number;
  loyalty_points?: number;
  accept_revision?: boolean;
}

export async function confirmCreditSale(
  saleId: number,
  payload: ConfirmCreditSalePayload,
): Promise<ApiResult<{ id: number; folio: string; status: string }>> {
  return postPosSaleAction<{ id: number; folio: string; status: string }>(
    `${BASE}/sales/${saleId}/confirm-credit`,
    payload,
  );
}

export interface VerifySaleIdentityResult {
  id: number;
  identity_verification_selfie_url: string | null;
  identity_verification_execution_id: string | null;
  identity_verified_at: string | null;
}

export async function verifySaleIdentity(
  saleId: number,
  faceDataUrl: string,
  executionId?: string,
): Promise<ApiResult<VerifySaleIdentityResult>> {
  const formData = new FormData();
  formData.append("faceCapture", dataUrlToFile(faceDataUrl, "face-capture"));
  if (executionId) {
    formData.append("executionId", executionId);
  }

  return post<VerifySaleIdentityResult>(
    `${BASE}/sales/${saleId}/identity-verification`,
    formData,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
}

export interface ValidateSupervisorResult {
  userId: number;
  firstName: string;
  lastName: string;
}

export async function validateSupervisor(
  username: string,
  password: string,
): Promise<ApiResult<ValidateSupervisorResult>> {
  return post<ValidateSupervisorResult>(
    "/auth/validate-supervisor",
    { username, password },
    { skipGlobalErrorToast: true },
  );
}

export async function authorizeMissingBiometrics(
  saleId: number,
  credentials: { username: string; password: string },
): Promise<ApiResult<VerifySaleIdentityResult>> {
  return post<VerifySaleIdentityResult>(
    `${BASE}/sales/${saleId}/identity-verification/authorize-missing-biometrics`,
    credentials,
    { skipGlobalErrorToast: true },
  );
}

export async function skipSaleIdentityVerification(
  saleId: number,
  reason: string,
  credentials: { username: string; password: string },
): Promise<ApiResult<VerifySaleIdentityResult>> {
  return post<VerifySaleIdentityResult>(
    `${BASE}/sales/${saleId}/identity-verification/skip`,
    { reason, ...credentials },
    { skipGlobalErrorToast: true },
  );
}

export async function registerSale(
  saleId: number,
  payload?: {
    economic_revision?: number;
    accept_revision?: boolean;
    credit_down_payment_amount?: number;
    layaway_down_payment_amount?: number;
  },
): Promise<ApiResult<{ id: number; folio: string; status: string }>> {
  return postPosSaleAction<{ id: number; folio: string; status: string }>(
    `${BASE}/sales/${saleId}/register`,
    payload ?? {},
  );
}

export async function cancelSale(saleId: number): Promise<ApiResult<unknown>> {
  return del<unknown>(`${BASE}/sales/${saleId}`);
}

export async function getSaleDetail(
  saleId: number,
  options?: { skipGlobalErrorToast?: boolean },
): Promise<ApiResult<SaleDetail>> {
  return get<SaleDetail>(`${BASE}/sales/${saleId}`, {
    skipGlobalErrorToast: options?.skipGlobalErrorToast,
  });
}

/** Guarda quién recoge la venta (titular o tercero). No cambia economic_revision. */
export async function updatePickupReceiver(
  saleId: number,
  payload: PickupReceiverPayload,
): Promise<PickupReceiver> {
  return unwrapOrThrow(
    await put<PickupReceiver>(`${BASE}/sales/${saleId}/pickup-receiver`, payload),
  );
}

/** Persist catalog/promo prices onto the ticket without charging. */
export async function acceptSaleEconomicRevision(
  saleId: number,
  expectedRevision: number,
): Promise<ApiResult<EconomicRevisionPreview>> {
  return post<EconomicRevisionPreview>(
    `${BASE}/sales/${saleId}/checkout-preview`,
    { expected_revision: expectedRevision, accept: true },
    { skipGlobalErrorToast: true },
  );
}

export type ClientLoyaltySummary = {
  available: number;
  used: number;
  valueMxn: number;
  nextExpiry: string | null;
};

export async function getClientLoyalty(
  clientId: number,
): Promise<ClientLoyaltySummary> {
  return unwrapOrThrow(
    await get<ClientLoyaltySummary>(`${BASE}/clients/${clientId}/loyalty`),
  );
}

export async function getDeliveryAvailability(
  month: number,
  year: number,
  branchId?: number,
  shippingZoneId?: number | null,
): Promise<DeliveryAvailabilityItem[]> {
  const params = new URLSearchParams({
    month: String(month),
    year: String(year),
  });
  if (branchId) params.append("branch_id", String(branchId));
  if (shippingZoneId) params.append("shipping_zone_id", String(shippingZoneId));
  return unwrapOrThrow(
    await get<DeliveryAvailabilityItem[]>(
      `${BASE}/delivery-availability?${params.toString()}`,
    ),
  );
}

export type ClientDeliveryAddress = {
  addressId: number;
  formatted: string;
  latitude: number;
  longitude: number;
  street: string;
  externalNumber: string;
  internalNumber: string | null;
  postalCode: string;
  neighborhoodFullCode: string;
  neighborhoodName: string;
};

export async function updateClientPrimaryAddress(
  clientId: number,
  payload: {
    neighborhoodFullCode: string;
    street: string;
    externalNumber: string;
    internalNumber?: string;
    postalCode: string;
  },
): Promise<ClientDeliveryAddress> {
  return unwrapOrThrow(
    await patch<ClientDeliveryAddress>(
      `${BASE}/clients/${clientId}/delivery-address`,
      payload,
    ),
  );
}

export async function saveOrderDeliveryAddress(
  payload: {
    neighborhoodFullCode: string;
    street: string;
    externalNumber: string;
    internalNumber?: string;
    postalCode: string;
    addressId?: number;
  },
  saleId?: number,
): Promise<ClientDeliveryAddress & { deliveryDate: string | null }> {
  const path =
    saleId == null
      ? `${BASE}/delivery-addresses`
      : `${BASE}/sales/${saleId}/delivery-address`;
  return unwrapOrThrow(
    await post<ClientDeliveryAddress & { deliveryDate: string | null }>(
      path,
      payload,
    ),
  );
}

export async function setDeliveryDate(
  saleId: number,
  payload: SetDeliveryDatePayload,
): Promise<{ id: number; delivery_date: string }> {
  return unwrapOrThrow(
    await post<{ id: number; delivery_date: string }>(
      `${BASE}/sales/${saleId}/delivery-date`,
      payload,
    ),
  );
}

export type ShippingQuote = {
  amount: number | null;
  zoneId: number | null;
  zoneName: string | null;
  inZone: boolean;
  coverage: "IN_ZONE" | "OUT_OF_COVERAGE" | "UNCONFIGURED";
  economicRevision?: number;
};

export async function quoteShipping(
  saleId: number,
  payload: { address_id: number; dispatch_branch_id?: number },
): Promise<ShippingQuote> {
  return unwrapOrThrow(
    await post<ShippingQuote>(`${BASE}/sales/${saleId}/shipping-quote`, payload),
  );
}

export type PricePreviewLine = {
  productId: number;
  originalPrice: number;
  discountAmount: number;
  totalAmount: number;
  promotionId?: number | null;
  promotions?: CartItemPromotion[];
  lowRotation?: CartItemLowRotation | null;
};

export type PricePreview = {
  lines: PricePreviewLine[];
  termMonths: number[];
  minimumDownPaymentRate: number;
  layawayOffer: LayawayOfferView;
};

export async function previewCartPrices(payload: {
  branch_id: number;
  purchase_type_id: number;
  client_id?: number;
  layaway_term_id?: number;
  items: Array<{
    product_id: number;
    quantity: number;
    promotion_id?: number;
  }>;
}): Promise<PricePreview> {
  return unwrapOrThrow(
    await post<PricePreview>(`${BASE}/price-preview`, payload),
  );
}

export async function previewShippingQuote(payload: {
  address_id: number;
  dispatch_branch_id?: number;
}): Promise<ShippingQuote> {
  return unwrapOrThrow(
    await post<ShippingQuote>(`${BASE}/shipping-quote`, payload),
  );
}

export async function removeDeliveryDate(saleId: number): Promise<void> {
  return unwrapOrThrow(
    await del<void>(`${BASE}/sales/${saleId}/delivery-date`),
  );
}

export interface SaleInvoiceStatusInfo {
  hasInvoice: boolean;
  uuid: string | null;
  hasXml: boolean;
  hasPdf: boolean;
  status: string;
}

export async function getSaleInvoiceStatus(
  saleId: number,
): Promise<SaleInvoiceStatusInfo> {
  const res = await get<SaleInvoiceStatusInfo>(`${BASE}/sales/${saleId}/invoice/status`);
  if (res.error || !res.data) {
    return { hasInvoice: false, uuid: null, hasXml: false, hasPdf: false, status: "NOT_FOUND" };
  }
  return res.data;
}

export async function downloadSaleInvoiceFile(
  saleId: number,
  type: "xml" | "pdf" | "zip",
): Promise<void> {
  const statusInfo = await getSaleInvoiceStatus(saleId);
  const defaultUuid = statusInfo?.uuid || String(saleId);

  const response = await api.get(`${BASE}/sales/${saleId}/invoice/${type}`, {
    responseType: "blob",
  });

  const contentType = (response.headers["content-type"] as string | undefined) ?? undefined;
  const contentDisposition = (response.headers["content-disposition"] as string | undefined) ?? undefined;
  let filename = `${defaultUuid}.${type}`;

  if (contentDisposition && typeof contentDisposition === "string") {
    const match = contentDisposition.match(/filename="?([^";]+)"?/);
    if (match && match[1]) {
      filename = match[1];
    }
  }

  const blob = new Blob([response.data], { type: contentType });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export async function downloadSpecificInvoiceFile(
  invoiceId: number,
  type: "xml" | "pdf" | "zip",
  filenameFallback?: string,
): Promise<void> {
  const defaultName = filenameFallback || `factura-${invoiceId}`;
  const response = await api.get(`${BASE}/invoices/${invoiceId}/${type}`, {
    responseType: "blob",
  });

  const contentType = (response.headers["content-type"] as string | undefined) ?? undefined;
  const contentDisposition = (response.headers["content-disposition"] as string | undefined) ?? undefined;
  let filename = `${defaultName}.${type}`;

  if (contentDisposition && typeof contentDisposition === "string") {
    const match = contentDisposition.match(/filename="?([^";]+)"?/);
    if (match && match[1]) {
      filename = match[1];
    }
  }

  const blob = new Blob([response.data], { type: contentType });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export async function retryInvoiceBilling(
  invoiceId: number,
): Promise<ApiResult<unknown>> {
  return post<unknown>(`${BASE}/invoices/${invoiceId}/retry`, {});
}

export async function printAndDownloadSaleInvoicePdf(
  saleId: number,
): Promise<void> {
  const statusInfo = await getSaleInvoiceStatus(saleId);
  const defaultUuid = statusInfo?.uuid || String(saleId);

  const response = await api.get(`${BASE}/sales/${saleId}/invoice/pdf`, {
    responseType: "blob",
  });

  const contentType =
    (response.headers["content-type"] as string | undefined) ?? "application/pdf";
  const contentDisposition =
    (response.headers["content-disposition"] as string | undefined) ?? undefined;
  let filename = `${defaultUuid}.pdf`;

  if (contentDisposition && typeof contentDisposition === "string") {
    const match = contentDisposition.match(/filename="?([^";]+)"?/);
    if (match && match[1]) {
      filename = match[1];
    }
  }

  const blob = new Blob([response.data], { type: contentType });

  downloadBlob(blob, filename);
  await printPdfBlob(blob);
}

export async function printSaleInvoicePdfOnly(
  saleId: number,
): Promise<void> {
  // Sin factura (p. ej. apartado recién cobrado) no hay PDF que pedir: el
  // endpoint respondería 404 y el interceptor mostraría un toast de error.
  const statusInfo = await getSaleInvoiceStatus(saleId);
  if (!statusInfo.hasInvoice || !statusInfo.hasPdf) return;

  const response = await api.get(`${BASE}/sales/${saleId}/invoice/pdf`, {
    responseType: "blob",
  });

  const contentType =
    (response.headers["content-type"] as string | undefined) ?? "application/pdf";

  const blob = new Blob([response.data], { type: contentType });
  await printPdfBlob(blob);
}

export type GetRedDeliveriesResponse = PaginatedRowsResponse<RedDeliveryListItem>;

export async function getRedDeliveries(
  params: GetRedDeliveriesParams,
): Promise<ApiResult<GetRedDeliveriesResponse>> {
  return get<GetRedDeliveriesResponse>(
    buildListUrl(`${BASE}/sales/red-deliveries`, params),
  );
}

export async function cancelRedDelivery(
  saleId: number,
  payload: CancelRedDeliveryPayload,
): Promise<ApiResult<unknown>> {
  return post<unknown>(
    `${BASE}/sales/${saleId}/delivery-review/cancel`,
    payload,
  );
}

export async function getInvoicingConfig(): Promise<{ facturacionConfirmacionVentaEnabled: boolean }> {
  const res: ApiResult<{ facturacionConfirmacionVentaEnabled: boolean }> = await get(`${BASE}/invoicing-config`);
  return unwrapOrThrow(res);
}
