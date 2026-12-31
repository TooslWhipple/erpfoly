import type {
  HandoverProgress,
  PickupReceiver,
} from "@/types/saleHandover.types";

export type SaleStatus =
  | "DRAFT"
  | "PENDING_DISCOUNT"
  | "PENDING_CASHIER"
  | "PENDING_PAYMENT"
  | "PAID"
  | "CANCELLED";

export type SalePaymentType = "CREDIT" | "CASH" | "LAYAWAY" | "MSI";

export type SaleStatusTab =
  | "all"
  | "pendingCollection"
  | "pendingPayment"
  | "paid"
  | "cancelled"
  | "pendingCashier"
  | "processedCashier"
  | "cashierAll";

export type CashierSalesTab = "all" | "pending" | "processed";
export type CashierSalesTabCounts = Record<CashierSalesTab, number>;

export type SaleListSortField =
  | "id"
  | "createdAt"
  | "clientName"
  | "sellerName"
  | "itemCount"
  | "totalAmount";

export type SaleListSortOrder = "asc" | "desc";

export type SaleFollowUpStatusFilter =
  | "all"
  | "empty"
  | "expiring"
  | "expired";

export interface SaleListItem {
  id: number;
  folio: string;
  status: SaleStatus;
  /** Progreso de entrega en sucursal; solo es significativo en ventas de recolección. */
  handoverStatus?: HandoverProgress;
  /** Tipo de entrega de la venta; null si no tiene. El chip de entrega solo aplica a BRANCH. */
  deliveryType?: "ADDRESS" | "BRANCH" | null;
  paymentType: SalePaymentType;
  clientName: string | null;
  sellerName?: string | null;
  productName: string | null;
  productImageUrl: string | null;
  itemCount: number;
  totalAmount: number;
  createdAt: string;
  /** Fecha límite comercial de la cotización (created_at + vigencia). */
  validUntil?: string;
  /** Días restantes hasta validUntil; negativo si ya venció. */
  daysUntilExpiry?: number;
}

export interface GetSalesParams {
  page: number;
  limit: number;
  search?: string;
  statusTab?: SaleStatusTab;
  dateFrom?: string;
  dateTo?: string;
  status?: SaleStatus;
  client_id?: number;
  created_by?: number;
  branch_id?: number;
  amount?: number;
  customerSupport?: boolean;
  sortField?: SaleListSortField;
  sortOrder?: SaleListSortOrder;
  paymentType?: SalePaymentType;
  followUpStatus?: SaleFollowUpStatusFilter;
}

export interface ProductSearchResult {
  id: number;
  code: string;
  name: string;
  imageUrl: string | null;
  finalPrice: number;
  isDiscontinued?: boolean;
}

export interface InventorySource {
  sourceKey: string;
  sourceType: "branch" | "warehouse";
  branchId?: number;
  label: string;
  available: number;
  pendingOrdered?: number;
  inTransit?: number;
  estimatedArrival?: string | null;
  quantity: number;
}

export interface ProductDetail {
  id: number;
  sku: string;
  name: string;
  brandName: string | null;
  imageUrl: string | null;
  images?: { imageUrl: string }[];
  originalPrice: number;
  discountAmount: number;
  finalPrice: number;
  inventorySources: InventorySource[];
  hasOtherBranches?: boolean;
  isDiscontinued?: boolean;
}

/** Promoción que el renglón puede usar con el tipo de venta actual. */
export interface CartItemPromotion {
  id: number;
  name: string;
  /** Porcentaje, 0–100. */
  discountRate: number;
  /** Descuento de todo el renglón, no por pieza. */
  discountAmount: number;
}

/** Descuento por baja rotación: se aplica siempre, antes de la promoción. */
export type CartItemLowRotation = Pick<
  CartItemPromotion,
  "discountRate" | "discountAmount"
>;

export interface CartItem {
  productId: number;
  sku: string;
  productName: string;
  brandName: string | null;
  imageUrl: string | null;
  originalPrice: number;
  discountAmount: number;
  unitPrice: number;
  quantity: number;
  sources: InventorySource[];
  /** Set when this line was hydrated from an existing DRAFT sale being resumed. */
  saleItemId?: number;
  /**
   * Pieces covered by warehouse `ordered` (supplier PO), plus any leftover
   * the backend still tracks as uncovered. Shown as the backorder chip.
   */
  backorderedQuantity: number;
  isDiscontinued?: boolean;
  /** Elegida por el vendedor; null o vacía = la de mayor descuento. */
  selectedPromotionId?: number | null;
  /** La que se está aplicando al precio. */
  promotionId?: number | null;
  /** Disponibles, de mayor a menor descuento. Vacío hasta cotizar. */
  promotions?: CartItemPromotion[];
  lowRotation?: CartItemLowRotation | null;
}

export type NewSaleView = "form" | "search" | "product-detail" | "checkout";

export interface SaleDetailItem {
  id: number;
  quantity: number;
  backorderedQuantity: number;
  unitPrice: number;
  listPrice?: number;
  discountAmount: number;
  totalAmount: number;
  selectedPromotionId?: number | null;
  cancelledAt?: string | null;
  inventorySources: InventorySource[];
  product: {
    id: number;
    code: string;
    name: string;
    imageUrl: string | null;
    isDiscontinued?: boolean;
  };
}

export interface SaleDetailClient {
  id: number;
  fullName: string;
  phoneNumber: string | null;
  email: string | null;
  primaryAddress: {
    id: number;
    formatted: string;
    latitude: string | null;
    longitude: string | null;
    street: string;
    externalNumber: string | null;
    internalNumber: string | null;
    postalCode: string | null;
    neighborhoodFullCode: string;
  } | null;
}

export interface SaleDetailPayment {
  id: number;
  paymentMethod: string;
  amount: number;
  receivedAmount: number | null;
  changeAmount: number | null;
  createdAt?: string;
}

export interface SaleDetailCreditInstallment {
  installmentNumber: number;
  dueDate: string;
  amount: number;
}

export interface SaleDetailCredit {
  status?: string;
  downPayment: number;
  financedAmount: number;
  termMonths: number;
  installmentAmount: number;
  paymentFrequency: "MONTHLY";
  installments: SaleDetailCreditInstallment[];
}

export interface SaleDetailLayawayPayment {
  id: number;
  amount: number;
  paymentMethod: string;
  notes: string | null;
  createdAt: string;
}

export interface SaleDetailLayaway {
  id: number;
  status: "ACTIVE" | "COMPLETED" | "EXPIRED" | "CANCELLED";
  termName: string;
  termDays: number;
  totalAmount: number;
  depositAmount: number;
  paidAmount: number;
  expiresAt: string;
  completedAt: string | null;
  cancelledAt: string | null;
  payments: SaleDetailLayawayPayment[];
}

/** GET /pos/layaways/:id/balance — adeudo con mora (motor de Crédito). */
export interface LayawayBalance {
  layawayId: number;
  status: SaleDetailLayaway["status"];
  expiresAt: string;
  totalAmount: number;
  principalPaid: number;
  principalOutstanding: number;
  lateFee: {
    annualRatePercent: number;
    graceDays: number;
    daysAccrued: number;
    accrued: number;
    paid: number;
    outstanding: number;
  };
  totalDue: number;
  isSettled: boolean;
}

export type DiscountRequestReason =
  "LAST_UNIT" | "DAMAGED_ITEM" | "CLOSING_SALE" | "OTHER";

export type DiscountRequestStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "INVALIDATED";

export interface SaleDiscountRequestItem {
  saleItemId: number;
  quantity: number;
  allocatedAmount: number | null;
  reason?: DiscountRequestReason;
  notes?: string | null;
  approvedDiscountPct?: number | null;
  approvedDiscountAmount?: number | null;
}

export interface SaleDiscountRequest {
  id: number;
  status: DiscountRequestStatus;
  reason: DiscountRequestReason;
  discountPct: number | null;
  requestedDiscountAmount: number | null;
  approvedDiscountPct: number | null;
  approvedDiscountAmount: number | null;
  notes: string | null;
  rejectionReason: string | null;
  items?: SaleDiscountRequestItem[];
}

export interface SaleInvoiceItem {
  id: number;
  uuid: string | null;
  invoiceType: "VENTA" | "ABONO" | "DESCUENTO";
  status: "PENDING" | "GENERATED" | "CANCELLED" | "FAILED";
  documento: string | null;
  serie: string | null;
  folioVenta: string | null;
  amount: number | null;
  generatedAt: string | null;
  errorMessage?: string | null;
  retryTimes?: number;
}

export interface LayawayOfferView {
  downPaymentRate: number;
  minimumDeposit: number;
  promotionName: string | null;
  terms: {
    id: number;
    name: string;
    days: number;
    downPaymentRate: number;
    promotionName: string | null;
  }[];
  selectedTermId: number | null;
}

export interface SaleDetail {
  id: number;
  folio: string;
  status: string;
  subtotal: number;
  discountAmount: number;
  shippingAmount?: number;
  shippingCoverage?: "IN_ZONE" | "OUT_OF_COVERAGE" | "UNCONFIGURED" | null;
  shippingZoneId?: number | null;
  totalAmount: number;
  economicRevision?: number;
  creditDownPaymentAmount?: number | null;
  layawayDownPaymentAmount?: number | null;
  /** Live credit terms for the saved lines. Null when the sale is not credit. */
  creditOffer?: {
    termMonths: number[];
    minimumDownPaymentRate: number;
  } | null;
  /** Live layaway rate, terms and minimum. Null when the sale is not layaway. */
  layawayOffer?: LayawayOfferView | null;
  dispatchBranchId?: number | null;
  loyaltyPointsValue: number;
  loyaltyPointsEarned?: number;
  loyaltyPointsToEarn?: number;
  loyaltyEarnAmountToSpend?: number | null;
  loyaltyEarnPointsAwarded?: number | null;
  purchaseType: string | null;
  identityVerifiedAt?: string | null;
  identityVerificationAuthorizedBy?: number | null;
  layawayTermId?: number | null;
  createdAt: string;
  branchId?: number | null;
  deliveryDate?: string | null;
  estimatedDeliveryDate?: string | null;
  deliveryStatus?: string | null;
  deliveryType?: string | null;
  handoverStatus?: HandoverProgress;
  /** null si la venta no es de recolección en sucursal. */
  pickupReceiver?: PickupReceiver | null;
  deliveryBranchId?: number | null;
  deliveryBranchName?: string | null;
  deliveryAddressId?: number | null;
  deliveryAddressFormatted?: string | null;
  deliveryAddressLatitude?: string | null;
  deliveryAddressLongitude?: string | null;
  client: SaleDetailClient | null;
  items: SaleDetailItem[];
  payments: SaleDetailPayment[];
  credit: SaleDetailCredit | null;
  layaway: SaleDetailLayaway | null;
  invoices?: SaleInvoiceItem[];
  discountRequest: SaleDiscountRequest | null;
  statusHistory?: Array<{
    id: number;
    previousStatus: string | null;
    newStatus: string;
    comments: string | null;
    createdAt: string;
  }>;
}

export type DeliveryAvailability = "available" | "low" | "none";

export interface DeliveryAvailabilityItem {
  date: string;
  count: number;
  availability: DeliveryAvailability;
  holiday?: boolean;
  holidayName?: string;
  unmappedZone?: boolean;
}

export interface SetDeliveryDatePayload {
  delivery_date?: string;
  delivery_type?: "ADDRESS" | "BRANCH";
  branch_id?: number;
  address_id?: number;
  estimated_delivery_date?: string;
}

export type RedDeliverySortField =
  | "flaggedAt"
  | "saleCreatedAt"
  | "folio"
  | "daysInReview"
  | "daysUndelivered"
  | "totalAmount";

export type RedDeliverySortOrder = "asc" | "desc";

export type RedDeliveryDateRangeField = "saleCreatedAt" | "flaggedAt";

export type RedDeliveryClientSegment =
  | "all"
  | "layaway"
  | "withClient"
  | "withoutClient";

export type RedDeliveryPaymentType = "CASH" | "CREDIT" | "LAYAWAY";

export interface RedDeliveryListItem {
  id: number;
  saleId: number;
  folio: string;
  saleStatus: SaleStatus;
  deliveryStatus: string;
  clientName: string | null;
  saleCreatedAt: string;
  flaggedAt: string;
  totalAmount: number;
  paymentType: RedDeliveryPaymentType;
  daysInReview: number;
  daysUndelivered: number;
}

export interface GetRedDeliveriesParams {
  page: number;
  limit: number;
  search?: string;
  sortField?: RedDeliverySortField;
  sortOrder?: RedDeliverySortOrder;
  saleStatus?: SaleStatus;
  excludeCancelled?: boolean;
  dateFrom?: string;
  dateTo?: string;
  dateRangeField?: RedDeliveryDateRangeField;
  clientSegment?: RedDeliveryClientSegment;
}

export interface CancelRedDeliveryPayload {
  reason?: string;
}
