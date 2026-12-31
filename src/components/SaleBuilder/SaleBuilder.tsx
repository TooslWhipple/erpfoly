import { useState, useMemo, useRef, useCallback, useEffect } from "react";
import { useRouter } from "next/router";
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControlLabel,
  IconButton,
  InputAdornment,
  MenuItem,
  OutlinedInput,
  Select,
  Stack,
  Switch,
  Typography,
  Paper,
  Dialog,
  DialogContent,
  Alert,
  List,
  ListItemButton,
  ListItemText,
  Skeleton,
} from "@mui/material";
import {
  ScanLine,
  Pencil,
  X,
  Search,
  ArrowLeft,
  Plus,
  Sparkles,
  Store,
  Warehouse,
  Truck,
  Package,
  Calendar,
  CreditCard,
} from "lucide-react";
import NumberSpinner from "@/components/NumberSpinner";
import { useTheme } from "@mui/material/styles";
import { InlineMobileMenuButton } from "@/components/Layout";
import { SaleBuilderHeader } from "./SaleBuilderHeader";
import {
  HOLDER_RECEIVER_DRAFT,
  PickupReceiverFields,
  draftFromPickupReceiver,
  getPickupReceiverError,
  pickupReceiverKey,
  toPickupReceiverPayload,
} from "./PickupReceiverFields";
import type { PickupReceiverDraft } from "./PickupReceiverFields";
import { SaleCartItemRow, BackorderChip, PendingSupplyAlert } from "./SaleCartItem";
import {
  DISCONTINUED_SALE_WARNING,
  saleLifecycleChipLabel,
} from "@/lib/product-end-of-life";
import { SaleCheckoutPaymentPanel } from "./SaleCheckoutPaymentPanel";
import {
  Card,
  EmptyCartBox,
  MainGrid,
  PageContent,
  PageHeader,
  PageShell,
  PaymentTypeRow,
  PaymentTypeButton,
  ProductDetailLayout,
  ProductDetailPanel,
  ProductGallery,
  InventorySourceCard,
  InventorySourceRow,
  InventorySourceMeta,
  InventorySourceActions,
  SearchHeader,
  SearchInputWrap,
  SidebarCard,
  StickySidebar,
  TermPill,
  TermPillsRow,
  TotalBar,
  TouchButton,
  CheckoutGrid,
  saleFieldTriggerSx,
  saleInputSx,
} from "./styles";
import { DownPaymentField } from "./DownPaymentField";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getProductDetail,
  lookupPosProductByCode,
  searchProducts,
  getPurchaseTypes,
  getLayawayTerms,
  createSaleDraft,
  updateSaleClient,
  updateSalePurchaseType,
  updateSaleLayawayTerm,
  updateSaleCreditDownPayment,
  updateSaleLayawayDownPayment,
  addSaleItem,
  updateSaleItem,
  removeSaleItem,
  checkoutSale,
  confirmCreditSale,
  createLayaway,
  registerSale,
  acceptSaleEconomicRevision,
  setDeliveryDate,
  saveOrderDeliveryAddress,
  updateClientPrimaryAddress,
  quoteShipping,
  previewShippingQuote,
  previewCartPrices,
  getSaleDetail,
  updatePickupReceiver,
  invalidateSaleDiscount,
  getClientLoyalty,
} from "@/services/ventas.service";
import type { SaleInvoiceBillingPayload } from "@/services/ventas.service";
import type { ShippingQuote } from "@/services/ventas.service";
import type { ClientDeliveryAddress } from "@/services/ventas.service";
import type { UpdateSalePurchaseTypeResult } from "@/services/ventas.service";
import { IdentityVerificationDialog } from "./IdentityVerificationDialog";
import { BiometricCreditRequiredDialog } from "./BiometricCreditRequiredDialog";
import { MissingBiometricsAuthorizationDialog } from "./MissingBiometricsAuthorizationDialog";
import { getPaymentTerminalsCatalog } from "@/services/payment-terminals.service";
import { useAuthStore } from "@/store/useAuthStore";
import { getSessionSummary } from "@/services/cash-register.service";
import {
  CASH_REGISTER_SESSION_SUMMARY_KEY,
  invalidateCashRegisterQueries,
} from "@/lib/cashRegisterQueries";
import { useSnackbarStore } from "@/store/useSnackbarStore";
import { getClients } from "@/services/clients.service";
import type {
  CartItem,
  InventorySource,
  NewSaleView,
  ProductSearchResult,
  SalePaymentType,
  LayawayOfferView,
  SaleDetail,
} from "@/types/ventas.types";
import type { Client } from "@/services/clients.service";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useAsyncEffect } from "@/hooks/useAsyncEffect";
import { SideModal } from "@/components/SideModal/SideModal";
import { TableCrud } from "@/components/TableCrud";
import { CreateCashClientModal } from "@/components/CreateCashClientModal";
import { CreditApplicationIntakeModal } from "@/components/CreditApplicationIntakeModal";
import { createCreditApplicationFromIntake } from "@/services/creditApplications.service";
import type { CreditApplicationBiometricsData } from "@/types/credit-application-form.types";
import { googleMapsBrowserApiKey } from "@/config/maps";
import { getBranchesCatalog } from "@/services/branches.service";
import { DeliveryAddressModal } from "@/components/DeliveryAddressModal";
import type { DeliveryAddressSelection } from "@/components/DeliveryAddressModal";
import { DeliveryDatePicker } from "@/components/DeliveryDatePicker";
import { ConfirmModal } from "@/components/ConfirmModal";
import { EconomicRevisionDialog } from "@/components/SaleBuilder/EconomicRevisionDialog";
import { BillingFieldsForm } from "@/components/BillingFieldsForm";
import { useBillingFieldsForm } from "@/hooks/useBillingFieldsForm";
import { formatStreetAddressLine } from "@/utils/address";
import { formatDateOnly } from "@/utils/date";
import {
  backorderedFromSources,
  hydratedLineQtyMax,
  overlayLiveInventoryOnSources,
  sellableCeilingForHydratedLine,
  reallocInventorySources,
  sellableMaxFromPickedSources,
  sourceSellableMax,
  toInventorySourcesPayload,
  inventorySourcesMatch,
  quoteCartMatchesSaved,
  cartReservedAtBranch,
  cartPendingSupplyTotal,
  liveLineBackorderedQuantity,
} from "@/utils/saleCartCoverage";
import {
  approvedSpecialDiscount,
  cartLineDiscounts,
  cartListSubtotal,
  extendUnitQuote,
  lineTotal,
  merchandiseTotal,
  patchCartLinePrices,
  selectCartLinePromotion,
} from "@/utils/saleCartPricing";
import {
  allocateCheckoutTenders,
  cashChangeDue,
} from "@/utils/saleCheckoutTenders";
import { creditInstallmentAmount, creditMinimumDownPayment, parseCreditDownPayment, roundToCents, sanitizeCreditDownPaymentInput } from "@/utils/number";
import {
  EconomicRevisionRequiredError,
  chargeFromAcceptedRevision,
  throwIfSaleError,
  type EconomicRevisionPreview,
} from "@/utils/economicRevision";
import {
  layawayDownPaymentError,
  layawayMinimumDeposit,
} from "@/utils/layaway";
import { SaleStockChangedError } from "@/utils/saleStockChanged";
import { StaticLocationMap } from "@/components/StaticLocationMap";
import dayjs from "@/lib/dayjs";
import { SALES_POS_BREAKPOINT } from "@/lib/layoutBreakpoints";
import { DiscountRequestModal } from "@/components/DiscountRequestModal";
import { ProductCodeScannerDialog } from "@/components/ProductCodeScannerDialog";
import { DiscountRequestStatusBanner } from "@/components/DiscountRequestStatusBanner";
import {
  formatSaleDiscountRequestReason,
  getDiscountRequestStatusLabel,
} from "@/utils/discountRequest";

const PT_MAP: Record<string, string[]> = {
  MSI: ["MSI", "TARJETA_MSI"],
  CASH: ["CONTADO", "CASH", "EFECTIVO"],
  CREDIT: ["CREDITO", "CREDIT", "CRÉDITO"],
  LAYAWAY: ["APARTADO", "LAYAWAY", "APART"],
};

function resolvePurchaseTypeId(
  paymentType: string,
  types: Array<{ id: number; code: string }>,
): number | null {
  const keywords = PT_MAP[paymentType] ?? [];
  return (
    types.find((type) =>
      keywords.some((keyword) => type.code.toUpperCase().includes(keyword)),
    )?.id ??
    types[0]?.id ??
    null
  );
}

const SEARCH_DEBOUNCE_MS = 350;

/** Max cash payment allowed for cash (contado) sales. */
const MAX_CASH_SALE_PAYMENT = 100_000;
const MAX_CASH_SALE_PAYMENT_MESSAGE =
  "No es posible realizar ventas de contado y pago en efectivo mayor a $100,000.00";

const GOOGLE_MAPS_API_KEY = googleMapsBrowserApiKey;

const STOCK_SHORTAGE_MESSAGE =
  "No hay existencia ni mercancía por surtir suficientes para esa cantidad.";

type PendingDiscountMutation =
  | { kind: "qty"; productId: number; delta: number }
  | { kind: "remove"; productId: number }
  | { kind: "promotion"; productId: number; promotionId: number }
  | { kind: "add" }
  | { kind: "paymentType"; value: SalePaymentType }
  | { kind: "cashierPaymentType"; value: SalePaymentType };

function qtyMaxForCartItem(
  item: CartItem,
  liveByProduct: Record<number, InventorySource[]> | undefined,
  coverageBranchId: number | null,
): number {
  const live = liveByProduct?.[item.productId];
  const sources = overlayLiveInventoryOnSources(item.sources, live);
  if (sources.length > 0) {
    return hydratedLineQtyMax(
      item.quantity,
      sellableMaxFromPickedSources(sources),
    );
  }
  if (live && coverageBranchId != null) {
    return hydratedLineQtyMax(
      item.quantity,
      sellableCeilingForHydratedLine(live, coverageBranchId),
    );
  }
  return item.quantity;
}

async function fetchLiveCartSources(
  productIds: number[],
  branchId: number,
): Promise<Record<number, InventorySource[]>> {
  const pairs = await Promise.all(
    productIds.map(async (id) => {
      const res = await getProductDetail(id, branchId, true);
      return [id, res.data?.inventorySources ?? []] as const;
    }),
  );
  return Object.fromEntries(pairs) as Record<number, InventorySource[]>;
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(value);
}

function toCheckoutDate(value: string | null | undefined): string | null {
  if (!value) return null;
  return value.slice(0, 10);
}

type SyncedDeliverySnapshot = {
  fulfillment: "delivery" | "pickup";
  addressId: number | null;
  pickupBranchId: number | null;
  dispatchBranchId: number | null;
  deliveryDate: string | null;
};

function sameDeliveryPlace(
  prev: SyncedDeliverySnapshot | null,
  next: SyncedDeliverySnapshot,
): boolean {
  return (
    prev != null &&
    prev.fulfillment === next.fulfillment &&
    prev.addressId === next.addressId &&
    prev.pickupBranchId === next.pickupBranchId &&
    prev.dispatchBranchId === next.dispatchBranchId
  );
}

function patchClientPrimaryAddress(
  client: Client,
  saved: ClientDeliveryAddress,
): Client {
  const primaryIndex = client.addresses.findIndex((address) => address.isPrimary);
  const index = primaryIndex >= 0 ? primaryIndex : 0;
  const current = client.addresses[index];
  const next = {
    id: current?.id ?? saved.addressId,
    addressId: saved.addressId,
    addressType: current?.addressType ?? "home",
    isPrimary: true,
    street: saved.street,
    externalNumber: saved.externalNumber,
    internalNumber: saved.internalNumber,
    postalCode: saved.postalCode,
    neighborhoodFullCode: saved.neighborhoodFullCode,
    neighborhoodName: saved.neighborhoodName,
    latitude: String(saved.latitude),
    longitude: String(saved.longitude),
  };
  const addresses =
    client.addresses.length === 0
      ? [next]
      : client.addresses.map((address, i) =>
          i === index ? { ...address, ...next, id: address.id } : address,
        );
  return {
    ...client,
    addresses,
    primaryAddressFormatted: saved.formatted,
  };
}

const CHANGE_LINK_SX = {
  textTransform: "none" as const,
  fontWeight: 600,
  px: 1,
  py: 0.25,
  minWidth: "auto",
};

const DELIVERY_TYPE_LABELS: Record<"delivery" | "pickup", string> = {
  delivery: "A domicilio",
  pickup: "En tienda o bodega",
};

const ORIGIN_COORDINATES_ALERT =
  "Faltan coordenadas en el domicilio origen. Por favor, actualiza los datos del cliente.";

function formatCheckoutDeliveryDate(date: string | null): string {
  if (!date) return "Sin fecha";
  return dayjs(date)
    .format("dddd D [de] MMMM, YYYY")
    .replace(/^\w/, (c) => c.toUpperCase());
}

function ReadOnlyField({
  label,
  value,
}: {
  label: string;
  value?: string | null;
}) {
  return (
    <Box sx={{ mb: 1.5 }}>
      <Typography
        variant="caption"
        color="text.secondary"
        display="block"
        mb={0.5}
      >
        {label}
      </Typography>
      <Typography variant="body2">{value?.trim() ? value : "—"}</Typography>
    </Box>
  );
}

function DeliveryMapPreview({
  coords,
  apiKey,
}: {
  coords: { lat: number; lng: number } | null;
  apiKey: string;
}) {
  if (coords && apiKey) {
    return (
      <Box sx={{ mb: 1.5 }}>
        <StaticLocationMap coords={coords} apiKey={apiKey} height={130} />
      </Box>
    );
  }
  return (
    <Box
      sx={{
        width: "100%",
        height: 130,
        bgcolor: "grey.200",
        borderRadius: 1,
        mb: 1.5,
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Typography variant="caption" color="text.disabled">
        {coords
          ? "Configura NEXT_PUBLIC_GOOGLE_MAPS_API_KEY para ver el mapa"
          : "Sin coordenadas registradas"}
      </Typography>
    </Box>
  );
}

function formatDownPaymentPercent(rate: number): string {
  const percent = rate * 100;
  return Number.isInteger(percent)
    ? String(percent)
    : percent.toFixed(2).replace(/\.?0+$/, "");
}

/** The term-change response is the new ticket. Keep every other sale field. */
function patchResumeSaleQuote(
  current: SaleDetail,
  result: UpdateSalePurchaseTypeResult,
): SaleDetail {
  const pricedById = new Map(result.items.map((item) => [item.id, item]));
  const layaway = result.checkout.type === "LAYAWAY" ? result.checkout : null;
  return {
    ...current,
    subtotal: result.totals.subtotal,
    discountAmount: result.totals.discountAmount,
    shippingAmount: result.totals.shippingAmount,
    loyaltyPointsValue: result.totals.loyaltyPointsValue,
    totalAmount: result.totals.totalAmount,
    economicRevision: result.economicRevision,
    ...(layaway
      ? {
          layawayTermId: layaway.selectedTermId,
          layawayOffer: {
            downPaymentRate: layaway.downPaymentRate,
            minimumDeposit: layaway.minimumDeposit,
            promotionName: layaway.promotionName,
            terms: layaway.terms,
            selectedTermId: layaway.selectedTermId,
          },
        }
      : {}),
    items: current.items.map((item) => {
      const priced = pricedById.get(item.id);
      if (!priced) return item;
      return {
        ...item,
        listPrice: priced.listPrice,
        unitPrice: priced.listPrice,
        discountAmount: priced.discountAmount,
        totalAmount: priced.totalAmount,
      };
    }),
  };
}

function SaleBuilderResumeSkeleton({ onExit }: { onExit: () => void }) {
  return (
    <PageShell aria-busy="true" aria-label="Cargando cotización">
      <PageHeader>
        <Stack
          direction="row"
          alignItems="center"
          spacing={1}
          minWidth={0}
          flex="1 1 auto"
        >
          <InlineMobileMenuButton />
          <IconButton size="small" onClick={onExit} aria-label="Cerrar">
            <X size={18} />
          </IconButton>
          <Skeleton variant="text" width={220} height={36} />
        </Stack>
        <Stack direction="row" spacing={1} flexShrink={0}>
          <Skeleton variant="rounded" width={160} height={36} />
          <Skeleton variant="rounded" width={140} height={36} />
        </Stack>
      </PageHeader>
      <MainGrid>
        <Stack spacing={2}>
          <Card>
            <Skeleton variant="text" width={120} height={28} sx={{ mb: 2 }} />
            <Stack spacing={1.5}>
              <Skeleton variant="rounded" height={96} />
              <Skeleton variant="rounded" height={96} />
            </Stack>
          </Card>
        </Stack>
        <StickySidebar>
          <SidebarCard>
            <Skeleton variant="text" width={110} height={24} sx={{ mb: 1.5 }} />
            <Skeleton variant="rounded" height={40} />
          </SidebarCard>
          <SidebarCard>
            <Skeleton variant="text" width={80} height={24} sx={{ mb: 1.5 }} />
            <Skeleton variant="rounded" height={72} />
          </SidebarCard>
        </StickySidebar>
      </MainGrid>
    </PageShell>
  );
}

export interface SaleBuilderProps {
  resumeSaleId: number | null;
  onExit: () => void;
  /**
   * 'vendedor' (default): arma el carrito y, para contado/crédito, la
   * registra sin cobrarla (queda PENDING_CASHIER para que el cajero la
   * cobre). Apartado es la excepción: sigue el flujo actual completo
   * (captura enganche/plazo) sin pasar por PENDING_CASHIER — ver plan
   * "Dudas resueltas, tarea SaleBuilder.tsx".
   * 'cajero': el carrito queda bloqueado (solo lectura). Contado/apartado
   * van al cobro; crédito exige biometría (o skip de supervisor) antes.
   */
  mode?: "vendedor" | "cajero";
  /** Next.js aún no resolvió el id de la ruta; no pintar el flujo de nueva venta. */
  resumeRoutePending?: boolean;
}

export function SaleBuilder({
  resumeSaleId,
  onExit,
  mode = "vendedor",
  resumeRoutePending = false,
}: SaleBuilderProps) {
  const theme = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [discountRequestModalOpen, setDiscountRequestModalOpen] =
    useState(false);
  const [pendingDiscountMutation, setPendingDiscountMutation] =
    useState<PendingDiscountMutation | null>(null);
  const [discountInvalidateLoading, setDiscountInvalidateLoading] =
    useState(false);
  const saleOperationLockRef = useRef(false);
  const checkoutIdempotencyKeyRef = useRef<string | null>(null);

  const [activeSaleId, setActiveSaleId] = useState<number | null>(null);
  const [activeSaleFolio, setActiveSaleFolio] = useState<string | null>(null);
  const [originalItemIds, setOriginalItemIds] = useState<Set<number>>(
    new Set(),
  );
  const [hydratedSaleId, setHydratedSaleId] = useState<number | null>(null);
  const [hydratedClientForSaleId, setHydratedClientForSaleId] = useState<
    number | null
  >(null);

  const [view, setView] = useState<NewSaleView>("form");
  const [discontinuedNotice, setDiscontinuedNotice] = useState(false);
  const [paymentType, setPaymentType] = useState<SalePaymentType>("CREDIT");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [clientSearch, setClientSearch] = useState("");
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [clientModalSearch, setClientModalSearch] = useState("");
  const [clientModalPage, setClientModalPage] = useState(0);
  const [clientModalLimit, setClientModalLimit] = useState(10);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [deliveryType, setDeliveryType] = useState<
    "delivery" | "pickup" | null
  >(null);
  const [deliveryBranch, setDeliveryBranch] = useState<{
    id: number;
    label: string;
  } | null>(null);
  const [deliveryBranchOverridden, setDeliveryBranchOverridden] =
    useState(false);
  const [branchPickerOpen, setBranchPickerOpen] = useState(false);
  const [useCustomDeliveryAddress, setUseCustomDeliveryAddress] =
    useState(false);
  const [customDeliveryAddress, setCustomDeliveryAddress] =
    useState<DeliveryAddressSelection | null>(null);
  const [shippingQuote, setShippingQuote] = useState<ShippingQuote | null>(
    null,
  );
  const [shippingQuoteLoading, setShippingQuoteLoading] = useState(false);
  const lastPatchedPurchaseTypeRef = useRef<number | null>(null);
  const [lastSeenGetRevision, setLastSeenGetRevision] = useState<
    number | null
  >(null);
  const [lastSyncedDelivery, setLastSyncedDelivery] =
    useState<SyncedDeliverySnapshot | null>(null);
  const [pickupReceiverErrorsVisible, setPickupReceiverErrorsVisible] =
    useState(false);
  const [pickupReceiver, setPickupReceiver] = useState<PickupReceiverDraft>(
    HOLDER_RECEIVER_DRAFT,
  );
  // Último receptor confirmado en el back. El default de la venta es HOLDER.
  const [lastSyncedReceiverKey, setLastSyncedReceiverKey] = useState(
    pickupReceiverKey(HOLDER_RECEIVER_DRAFT),
  );
  const [addressModal, setAddressModal] = useState<null | "origin" | "order">(
    null,
  );
  const [checkoutDeliveryDate, setCheckoutDeliveryDate] = useState<
    string | null
  >(null);
  const [checkoutDeliveryDateModalOpen, setCheckoutDeliveryDateModalOpen] =
    useState(false);
  const [deliveryDateWarningOpen, setDeliveryDateWarningOpen] =
    useState(false);
  const openDeliveryPickerAfterWarningRef = useRef(false);
  const [wantsInvoice, setWantsInvoice] = useState(false);
  const [cashAmount, setCashAmount] = useState("");
  const [cardAmount, setCardAmount] = useState("");
  const [extraCards, setExtraCards] = useState<Array<{ amount: string }>>(
    [],
  );
  const [selectedTerminal, setSelectedTerminal] = useState<number | null>(null);
  const [identityVerificationModalOpen, setIdentityVerificationModalOpen] = useState(false);
  const [biometricRequiredModalOpen, setBiometricRequiredModalOpen] = useState(false);
  const [missingBiometricsAuthOpen, setMissingBiometricsAuthOpen] = useState(false);
  const biometricPromptClientIdRef = useRef<number | null>(null);
  const [identityMarkedOk, setIdentityOk] = useState(false);
  const [saleEconomicRevision, setSaleEconomicRevision] = useState<
    number | null
  >(null);
  const [revisionPreview, setRevisionPreview] =
    useState<EconomicRevisionPreview | null>(null);
  const [checkoutRule, setCheckoutRule] =
    useState<UpdateSalePurchaseTypeResult["checkout"] | null>(null);
  const [creditDownPaymentText, setCreditDownPaymentText] = useState<
    string | null
  >(null);
  const [layawayDownPaymentText, setLayawayDownPaymentText] = useState<
    string | null
  >(null);
  const [createClientModalOpen, setCreateClientModalOpen] = useState(false);
  const [creditIntakeModalOpen, setCreditIntakeModalOpen] = useState(false);
  const [allowedTermMonths, setAllowedTermMonths] = useState<number[]>([
    12, 18, 24,
  ]);
  const [downPaymentRate, setDownPaymentRate] = useState(0.1);
  const [selectedTermMonths, setSelectedTermMonths] = useState(12);
  useEffect(() => {
    if (allowedTermMonths.length === 0) return;
    if (!allowedTermMonths.includes(selectedTermMonths)) {
      setSelectedTermMonths(allowedTermMonths[0]);
    }
  }, [allowedTermMonths, selectedTermMonths]);
  const [loyaltyPointsToRedeem, setLoyaltyPointsToRedeem] = useState(0);
  const [billingModalOpen, setBillingModalOpen] = useState(false);
  const [billingConfirmed, setBillingConfirmed] = useState(false);
  const [useClientBillingData, setUseClientBillingData] = useState(false);
  const billing = useBillingFieldsForm();

  const primaryCoords = useMemo(() => {
    if (!selectedClient?.addresses?.length) return null;
    const primary =
      selectedClient.addresses.find((a) => a.isPrimary) ??
      selectedClient.addresses[0];
    if (primary?.latitude == null || primary.longitude == null) return null;
    const lat = Number(primary.latitude);
    const lng = Number(primary.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return { lat, lng };
  }, [selectedClient]);

  const deliveryCoords = useMemo(() => {
    if (!useCustomDeliveryAddress || !customDeliveryAddress) {
      return primaryCoords;
    }
    if (
      customDeliveryAddress.latitude == null ||
      customDeliveryAddress.longitude == null
    ) {
      return null;
    }
    return {
      lat: customDeliveryAddress.latitude,
      lng: customDeliveryAddress.longitude,
    };
  }, [customDeliveryAddress, primaryCoords, useCustomDeliveryAddress]);

  const todayIsoDate = useMemo(() => dayjs().format("YYYY-MM-DD"), []);

  const [productSearch, setProductSearch] = useState("");
  const [productScannerOpen, setProductScannerOpen] = useState(false);
  const [productPage, setProductPage] = useState(0);
  const [productLimit, setProductLimit] = useState(10);
  const debouncedProductSearch = useDebouncedValue(
    productSearch,
    SEARCH_DEBOUNCE_MS,
  );
  const [productPageSearch, setProductPageSearch] = useState(
    debouncedProductSearch,
  );
  // Same render as the new term, so the request never goes out on a stale page.
  const productSearchChanged = productPageSearch !== debouncedProductSearch;
  if (productSearchChanged) {
    setProductPageSearch(debouncedProductSearch);
    setProductPage(0);
  }
  const effectiveProductPage = productSearchChanged ? 0 : productPage;

  const [selectedProductId, setSelectedProductId] = useState<number | null>(
    null,
  );
  const [quantityMap, setQuantityMap] = useState<Record<string, number>>({});
  const [showOtherBranches, setShowOtherBranches] = useState(false);

  const principalBranchId =
    useAuthStore((s) => s.user?.principalBranchId) ?? null;
  const activeSessionQuery = useQuery({
    queryKey: CASH_REGISTER_SESSION_SUMMARY_KEY,
    queryFn: async () => {
      try {
        return await getSessionSummary();
      } catch {
        return null;
      }
    },
    retry: false,
    staleTime: 60_000,
  });
  const workingBranchId =
    activeSessionQuery.data?.branch_id ?? principalBranchId ?? null;

  const { data: productSearchData, isLoading: searchLoading } = useQuery({
    queryKey: [
      "product-search",
      debouncedProductSearch,
      effectiveProductPage,
      productLimit,
      workingBranchId,
    ],
    enabled: view === "search" && workingBranchId != null,
    queryFn: async () => {
      if (workingBranchId == null) {
        return { rows: [], total: 0, page: 1, limit: productLimit };
      }
      const result = await searchProducts({
        search:
          debouncedProductSearch.trim().length > 1
            ? debouncedProductSearch
            : undefined,
        page: effectiveProductPage + 1,
        limit: productLimit,
        branch_id: workingBranchId,
      });
      if (result.error) throw new Error(result.error.message);
      return result.data ?? { rows: [], total: 0, page: 1, limit: 10 };
    },
  });

  const { data: purchaseTypesRes } = useQuery({
    queryKey: ["purchase-types"],
    queryFn: async () => {
      const res = await getPurchaseTypes();
      if (res.error) throw new Error(res.error.message);
      return res.data ?? [];
    },
    staleTime: Infinity,
  });
  const purchaseTypes = purchaseTypesRes ?? [];
  const purchaseTypeId = resolvePurchaseTypeId(paymentType, purchaseTypes);

  const {
    data: productDetail,
    isLoading: detailLoading,
    error: productDetailError,
  } = useQuery({
    queryKey: [
      "product-detail",
      selectedProductId,
      showOtherBranches,
      workingBranchId,
      purchaseTypeId,
    ],
    enabled:
      view === "product-detail" &&
      selectedProductId !== null &&
      workingBranchId != null,
    queryFn: async () => {
      if (!selectedProductId || workingBranchId == null) return null;
      const result = await getProductDetail(
        selectedProductId,
        workingBranchId,
        showOtherBranches,
        purchaseTypeId ?? undefined,
      );
      if (result.error) throw new Error(result.error.message);
      return result.data ?? null;
    },
    retry: (failureCount, error) => {
      const message = error instanceof Error ? error.message : "";
      if (message.includes("no está habilitado para su venta/exhibición")) {
        return false;
      }
      return failureCount < 3;
    },
  });

  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [lastImageProductId, setLastImageProductId] = useState<
    number | undefined
  >(productDetail?.id);
  if (productDetail?.id !== lastImageProductId) {
    setLastImageProductId(productDetail?.id);
    setSelectedImageIndex(0);
  }

  const debouncedClientModalSearch = useDebouncedValue(
    clientModalSearch,
    SEARCH_DEBOUNCE_MS,
  );
  const snackbar = useSnackbarStore();
  const showSuccess = useSnackbarStore((s) => s.showSuccess);

  useEffect(() => {
    if (!(productDetailError instanceof Error)) return;
    if (
      !productDetailError.message.includes(
        "no está habilitado para su venta/exhibición",
      )
    ) {
      return;
    }
    setSelectedProductId(null);
    setView("search");
  }, [productDetailError]);

  const handleCreditIntakeFinalize = async (
    payload: CreditApplicationBiometricsData,
  ) => {
    if (!selectedClient) return;

    try {
      const originBranchId =
        activeSessionQuery.data?.branch_id ?? principalBranchId ?? null;
      const result = await createCreditApplicationFromIntake(
        payload,
        selectedClient.id,
        originBranchId,
      );
      showSuccess(
        `Solicitud de crédito ${result.folio} creada para ${selectedClient.fullName}.`,
      );
      await router.push(`/solicitudes-credito/${result.id}`);
    } catch (err) {
      snackbar.showError(
        err instanceof Error
          ? err.message
          : "No se pudo crear la solicitud de crédito, intenta nuevamente.",
      );
      throw err;
    }
  };

  const { data: layawayTermsRes } = useQuery({
    queryKey: ["layaway-terms"],
    queryFn: async () => {
      const res = await getLayawayTerms();
      if (res.error) throw new Error(res.error.message);
      return res.data ?? [];
    },
    staleTime: Infinity,
  });
  const layawayTerms = layawayTermsRes ?? [];
  const [selectedLayawayTermId, setSelectedLayawayTermId] = useState<
    number | null
  >(null);
  const [layawayOfferTerms, setLayawayOfferTerms] = useState<
    LayawayOfferView["terms"]
  >([]);
  const visibleLayawayTerms =
    layawayOfferTerms.length > 0 ? layawayOfferTerms : layawayTerms;
  const activeLayawayTerm =
    visibleLayawayTerms.find((t) => t.id === selectedLayawayTermId) ??
    visibleLayawayTerms[0] ??
    null;
  if (
    paymentType === "LAYAWAY" &&
    selectedLayawayTermId == null &&
    visibleLayawayTerms.length > 0
  ) {
    const shortest = visibleLayawayTerms.reduce((best, term) =>
      term.days < best.days ? term : best,
    );
    setSelectedLayawayTermId(shortest.id);
  }
  const selectedOfferTerm =
    layawayOfferTerms.find((term) => term.id === selectedLayawayTermId) ??
    null;
  const layawayDownPaymentRate = selectedOfferTerm?.downPaymentRate ?? 0.1;
  const layawayPromotionName = selectedOfferTerm?.promotionName ?? null;
  const rememberLayawayOffer = (offer: LayawayOfferView) => {
    setLayawayOfferTerms(offer.terms);
    setSelectedLayawayTermId((current) =>
      current != null && offer.terms.some((term) => term.id === current)
        ? current
        : offer.selectedTermId,
    );
  };

  const { data: resumeSaleData, isError: resumeSaleError } = useQuery({
    queryKey: ["resume-sale-draft", resumeSaleId],
    enabled: resumeSaleId !== null && !Number.isNaN(resumeSaleId),
    queryFn: async () => {
      const res = await getSaleDetail(resumeSaleId!);
      if (res.error) throw new Error(res.error.message);
      return res.data!;
    },
  });

  // Cotización registrada (pendiente de cobro) o apartado en cobro: mismos
  // términos comerciales, solo caja cobra. No reabrir el editor.
  const isCajeroMode =
    mode === "cajero" ||
    resumeSaleData?.status === "PENDING_CASHIER" ||
    resumeSaleData?.status === "PENDING_PAYMENT";

  const currentBranchId =
    workingBranchId ?? resumeSaleData?.branchId ?? null;
  const coverageBranchId = resumeSaleData?.branchId ?? currentBranchId;
  const branchUnresolved =
    !activeSessionQuery.isLoading && currentBranchId == null;

  const resumeClientId = resumeSaleData?.client?.id ?? null;
  const { data: resumeClientData } = useQuery({
    queryKey: ["resume-sale-client", resumeClientId],
    enabled: resumeClientId !== null,
    queryFn: async () => {
      const res = await getClients({
        page: 1,
        limit: 1,
        client_id: resumeClientId!,
      });
      if (res.error) throw new Error(res.error.message);
      return res.data?.rows[0] ?? null;
    },
  });

  const loyaltyClientId = selectedClient?.id ?? resumeClientId;
  const { data: clientLoyalty, isPending: loyaltyLoading } = useQuery({
    queryKey: ["pos-client-loyalty", loyaltyClientId],
    enabled: paymentType === "CREDIT" && loyaltyClientId != null,
    queryFn: () => getClientLoyalty(loyaltyClientId!),
  });

  const identityOk =
    identityMarkedOk ||
    Boolean(resumeSaleData?.identityVerifiedAt) ||
    Boolean(resumeSaleData?.identityVerificationAuthorizedBy);

  // Adjust local state during render when resume data first arrives, per
  // https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes
  if (resumeSaleData && hydratedSaleId !== resumeSaleData.id) {
    setHydratedSaleId(resumeSaleData.id);
    setActiveSaleId(resumeSaleData.id);
    setActiveSaleFolio(resumeSaleData.folio);
    setOriginalItemIds(new Set(resumeSaleData.items.map((item) => item.id)));

    setCart(
      resumeSaleData.items.map((item) => ({
        productId: item.product.id,
        sku: item.product.code,
        productName: item.product.name,
        brandName: null,
        imageUrl: item.product.imageUrl,
        originalPrice: item.listPrice ?? item.unitPrice,
        discountAmount: item.discountAmount,
        unitPrice:
          item.quantity > 0
            ? item.totalAmount / item.quantity
            : item.unitPrice,
        quantity: item.quantity,
        sources: item.inventorySources,
        saleItemId: item.id,
        backorderedQuantity: item.backorderedQuantity,
        isDiscontinued: item.product.isDiscontinued,
        selectedPromotionId: item.selectedPromotionId ?? null,
      })),
    );

    let nextPaymentType: SalePaymentType = "CREDIT";
    if (resumeSaleData.purchaseType) {
      const upper = resumeSaleData.purchaseType.toUpperCase();
      const matched = Object.entries(PT_MAP).find(([, keywords]) =>
        keywords.some((k) => upper.includes(k)),
      );
      if (matched) {
        nextPaymentType = matched[0] as SalePaymentType;
        setPaymentType(nextPaymentType);
      }
    }

    if (resumeSaleData.layawayOffer) {
      rememberLayawayOffer(resumeSaleData.layawayOffer);
    } else if (resumeSaleData.layawayTermId != null) {
      setSelectedLayawayTermId(resumeSaleData.layawayTermId);
    }
    if (resumeSaleData.creditDownPaymentAmount != null) {
      setCreditDownPaymentText(
        resumeSaleData.creditDownPaymentAmount.toFixed(2),
      );
    }
    if (resumeSaleData.layawayDownPaymentAmount != null) {
      setLayawayDownPaymentText(
        resumeSaleData.layawayDownPaymentAmount.toFixed(2),
      );
    }
    if (resumeSaleData.creditOffer) {
      setAllowedTermMonths(resumeSaleData.creditOffer.termMonths);
      setDownPaymentRate(resumeSaleData.creditOffer.minimumDownPaymentRate);
    }

    if (resumeSaleData.deliveryType === "ADDRESS") {
      setDeliveryType("delivery");
      const deliveryAddressId = resumeSaleData.deliveryAddressId;
      const isCustomAddress =
        deliveryAddressId != null &&
        deliveryAddressId !== resumeSaleData.client?.primaryAddress?.id;
      if (isCustomAddress) {
        const latitude =
          resumeSaleData.deliveryAddressLatitude != null
            ? Number(resumeSaleData.deliveryAddressLatitude)
            : null;
        const longitude =
          resumeSaleData.deliveryAddressLongitude != null
            ? Number(resumeSaleData.deliveryAddressLongitude)
            : null;
        setCustomDeliveryAddress({
          id: deliveryAddressId,
          formatted:
            resumeSaleData.deliveryAddressFormatted ??
            "Dirección de entrega personalizada",
          latitude:
            latitude != null && Number.isFinite(latitude) ? latitude : null,
          longitude:
            longitude != null && Number.isFinite(longitude) ? longitude : null,
        });
        setUseCustomDeliveryAddress(true);
      } else {
        setCustomDeliveryAddress(null);
        setUseCustomDeliveryAddress(false);
      }
    } else if (resumeSaleData.deliveryType === "BRANCH") {
      setDeliveryType("pickup");
      setCustomDeliveryAddress(null);
      setUseCustomDeliveryAddress(false);
      const savedReceiver = draftFromPickupReceiver(
        resumeSaleData.pickupReceiver,
      );
      setPickupReceiver(savedReceiver);
      setLastSyncedReceiverKey(pickupReceiverKey(savedReceiver));
      if (resumeSaleData.deliveryBranchId != null) {
        setDeliveryBranch({
          id: resumeSaleData.deliveryBranchId,
          label: resumeSaleData.deliveryBranchName ?? "",
        });
        setDeliveryBranchOverridden(true);
      }
    } else {
      setDeliveryType(null);
      setCustomDeliveryAddress(null);
      setUseCustomDeliveryAddress(false);
    }

    if (resumeSaleData.shippingCoverage) {
      setShippingQuote({
        amount: resumeSaleData.shippingAmount ?? null,
        zoneId: null,
        zoneName: null,
        inZone: resumeSaleData.shippingCoverage === "IN_ZONE",
        coverage: resumeSaleData.shippingCoverage,
        economicRevision: resumeSaleData.economicRevision,
      });
    }

    const hydratedDeliveryDate = toCheckoutDate(resumeSaleData.deliveryDate);
    if (hydratedDeliveryDate) {
      setCheckoutDeliveryDate(hydratedDeliveryDate);
    }

    const nextIdentityOk =
      Boolean(resumeSaleData.identityVerifiedAt) ||
      Boolean(resumeSaleData.identityVerificationAuthorizedBy);
    setIdentityOk(nextIdentityOk);
    setSaleEconomicRevision(resumeSaleData.economicRevision ?? null);
    setLastSeenGetRevision(resumeSaleData.economicRevision ?? null);
    if (resumeSaleData.deliveryType === "ADDRESS") {
      setLastSyncedDelivery({
        fulfillment: "delivery",
        addressId: resumeSaleData.deliveryAddressId ?? null,
        pickupBranchId: null,
        dispatchBranchId:
          resumeSaleData.dispatchBranchId ?? resumeSaleData.branchId ?? null,
        deliveryDate: hydratedDeliveryDate,
      });
    } else if (resumeSaleData.deliveryType === "BRANCH") {
      setLastSyncedDelivery({
        fulfillment: "pickup",
        addressId: null,
        pickupBranchId: resumeSaleData.deliveryBranchId ?? null,
        dispatchBranchId:
          resumeSaleData.dispatchBranchId ?? resumeSaleData.branchId ?? null,
        deliveryDate: hydratedDeliveryDate,
      });
    } else {
      setLastSyncedDelivery(null);
    }
  }

  if (
    resumeSaleData &&
    hydratedSaleId === resumeSaleData.id &&
    lastSeenGetRevision !== (resumeSaleData.economicRevision ?? null)
  ) {
    setLastSeenGetRevision(resumeSaleData.economicRevision ?? null);
    setSaleEconomicRevision(resumeSaleData.economicRevision ?? null);
    if (resumeSaleData.creditOffer) {
      setAllowedTermMonths(resumeSaleData.creditOffer.termMonths);
      setDownPaymentRate(resumeSaleData.creditOffer.minimumDownPaymentRate);
    }
    if (resumeSaleData.layawayOffer) {
      rememberLayawayOffer(resumeSaleData.layawayOffer);
    }
    setCart((prev) =>
      patchCartLinePrices(
        prev,
        resumeSaleData.items.map((item) => ({
          productId: item.product.id,
          originalPrice: item.listPrice ?? item.unitPrice,
          discountAmount: item.discountAmount,
          totalAmount: item.totalAmount,
        })),
      ),
    );
  }

  if (
    resumeClientData &&
    hydratedSaleId !== null &&
    hydratedClientForSaleId !== hydratedSaleId
  ) {
    setHydratedClientForSaleId(hydratedSaleId);
    setSelectedClient(resumeClientData);
    if (!isCajeroMode && resumeClientData.creditStatus === "MOROSO") {
      setPaymentType("CASH");
    } else if (
      !isCajeroMode &&
      resumeClientData.biometricsPending &&
      paymentType === "CREDIT" &&
      biometricPromptClientIdRef.current !== resumeClientData.id
    ) {
      biometricPromptClientIdRef.current = resumeClientData.id;
      setBiometricRequiredModalOpen(true);
    }
  }

  if (view === "checkout" && paymentType === "CREDIT" && !identityOk) {
    setView("form");
  }

  // Guarda quién recoge (endpoint 15) solo si cambió. Debe correr después de
  // setDeliveryDate (la venta ya es BRANCH) y antes de getSaleDetail.
  // `force` reenvía un tercero cuando la entrega se reescribió en el back.
  const syncPickupReceiver = async (saleId: number, force: boolean) => {
    const key = pickupReceiverKey(pickupReceiver);
    const changed = key !== lastSyncedReceiverKey;
    if (!changed && !(force && pickupReceiver.type === "THIRD_PARTY")) return;
    const validationError = getPickupReceiverError(pickupReceiver);
    if (validationError) {
      setPickupReceiverErrorsVisible(true);
      throw new Error(validationError);
    }
    await updatePickupReceiver(saleId, toPickupReceiverPayload(pickupReceiver));
    setLastSyncedReceiverKey(key);
  };

  const syncDeliverySelection = async (saleId: number) => {
    const deliveryDate =
      deliveryType === "pickup"
        ? effectivePickupDate || checkoutDeliveryDate || undefined
        : checkoutDeliveryDate ?? undefined;
    const deliveryDateKey = deliveryDate ?? null;
    const dispatchBranchId = coverageBranchId ?? null;

    if (deliveryType === "delivery") {
      const clientPrimaryAddress =
        selectedClient?.addresses?.find((a) => a.isPrimary) ??
        selectedClient?.addresses?.[0];
      const addressId = useCustomDeliveryAddress
        ? customDeliveryAddress?.id
        : clientPrimaryAddress?.addressId;
      if (addressId) {
        const snapshot: SyncedDeliverySnapshot = {
          fulfillment: "delivery",
          addressId,
          pickupBranchId: null,
          dispatchBranchId,
          deliveryDate: deliveryDateKey,
        };
        const placeUnchanged = sameDeliveryPlace(
          lastSyncedDelivery,
          snapshot,
        );
        const dateUnchanged =
          lastSyncedDelivery?.deliveryDate === deliveryDateKey;
        if (!placeUnchanged || !dateUnchanged) {
          await setDeliveryDate(saleId, {
            delivery_type: "ADDRESS",
            address_id: addressId,
            ...(deliveryDate ? { delivery_date: deliveryDate } : {}),
          });
        }
        // Always re-quote: zone tariffs can change while the address stays put.
        // quoteAndPersistShipping no-ops when amount, zone, coverage and branch match.
        const quote = await quoteShipping(saleId, {
          address_id: addressId,
          dispatch_branch_id: coverageBranchId ?? undefined,
        });
        setShippingQuote(quote);
        if (quote.economicRevision != null) {
          setSaleEconomicRevision(quote.economicRevision);
        }
        setLastSyncedDelivery(snapshot);
      }
    } else if (deliveryType === "pickup" && effectiveDeliveryBranch) {
      const snapshot: SyncedDeliverySnapshot = {
        fulfillment: "pickup",
        addressId: null,
        pickupBranchId: effectiveDeliveryBranch.id,
        dispatchBranchId,
        deliveryDate: deliveryDateKey,
      };
      const placeUnchanged = sameDeliveryPlace(
        lastSyncedDelivery,
        snapshot,
      );
      const dateUnchanged =
        lastSyncedDelivery?.deliveryDate === deliveryDateKey;
      const deliveryRewritten = !placeUnchanged || !dateUnchanged;
      if (deliveryRewritten) {
        await setDeliveryDate(saleId, {
          delivery_type: "BRANCH",
          branch_id: effectiveDeliveryBranch.id,
          ...(deliveryDate ? { delivery_date: deliveryDate } : {}),
        });
      }
      await syncPickupReceiver(saleId, deliveryRewritten);
      setShippingQuote(null);
      setLastSyncedDelivery(snapshot);
    }
  };

  const applyQuotedPrices = (result: UpdateSalePurchaseTypeResult) => {
    setSaleEconomicRevision(result.economicRevision);
    setCheckoutRule(result.checkout);
    if (result.checkout.type === "CREDIT") {
      setAllowedTermMonths(result.checkout.allowedTermMonths);
    }
    if (result.checkout.type === "LAYAWAY") {
      rememberLayawayOffer(result.checkout);
    }
    setCart((prev) =>
      patchCartLinePrices(
        prev,
        result.items.map((item) => ({
          productId: item.productId,
          originalPrice: item.listPrice,
          discountAmount: item.discountAmount,
          totalAmount: item.totalAmount,
        })),
      ),
    );
  };

  const shortfallItemIdsRef = useRef<Set<number>>(new Set());

  const ensureSaleSynced = async (): Promise<{
    id: number;
    folio: string;
  }> => {
    const keywords = PT_MAP[paymentType] ?? [];
    const pt =
      purchaseTypes.find((p) =>
        keywords.some((k) => p.code.toUpperCase().includes(k)),
      ) ?? purchaseTypes[0];
    if (!pt) throw new Error("No se encontró el tipo de compra");

    let saleId: number;
    let folio: string;

    if (activeSaleId === null) {
      // Sale ownership stays with the operating branch. Inventory sources are
      // persisted per item and may belong to another branch.
      const draftBranchId = currentBranchId;
      if (draftBranchId == null) {
        throw new Error("No se pudo determinar tu sucursal");
      }
      const draftRes = await createSaleDraft({
        branch_id: draftBranchId,
        purchase_type_id: pt.id,
        client_id: selectedClient?.id,
        origin: "STORE",
      });
      if (draftRes.error) throw new Error(draftRes.error.message);
      saleId = draftRes.data!.id;
      folio = draftRes.data!.folio;

      const createdIds: Array<{ productId: number; saleItemId: number }> = [];
      for (const item of cart) {
        const inventorySources = toInventorySourcesPayload(item.sources);
        const itemRes = await addSaleItem(saleId, {
          product_id: item.productId,
          quantity: item.quantity,
          ...(inventorySources.length > 0
            ? { inventory_sources: inventorySources }
            : {}),
          ...(item.selectedPromotionId != null
            ? { promotion_id: item.selectedPromotionId }
            : {}),
        });
        if (itemRes.error) throw new Error(itemRes.error.message);
        if (itemRes.data?.id != null) {
          createdIds.push({
            productId: item.productId,
            saleItemId: itemRes.data.id,
          });
        }
      }

      setActiveSaleId(saleId);
      setActiveSaleFolio(folio);
      setOriginalItemIds(new Set(createdIds.map((row) => row.saleItemId)));
      lastPatchedPurchaseTypeRef.current = pt.id;
      if (createdIds.length > 0) {
        setCart((prev) =>
          prev.map((item) => {
            const created = createdIds.find(
              (row) => row.productId === item.productId,
            );
            return created
              ? { ...item, saleItemId: created.saleItemId }
              : item;
          }),
        );
      }
    } else {
      saleId = activeSaleId;
      folio = activeSaleFolio ?? "";

      // Modo cajero: el carrito/cliente están bloqueados en la UI y la venta
      // ya no está en DRAFT, así que el backend rechaza estos endpoints
      // (guard status !== DRAFT) — no hay nada que sincronizar.
      if (!isCajeroMode) {
        if (selectedClient) {
          const clientRes = await updateSaleClient(saleId, selectedClient.id);
          if (clientRes.error) throw new Error(clientRes.error.message);
        }

        const persistedTypeMatches =
          lastPatchedPurchaseTypeRef.current === pt.id ||
          (lastPatchedPurchaseTypeRef.current == null &&
            resumeSaleData?.purchaseType != null &&
            keywords.some((k) =>
              resumeSaleData.purchaseType!.toUpperCase().includes(k),
            ));
        if (!persistedTypeMatches) {
          const purchaseTypeRes = await updateSalePurchaseType(saleId, {
            purchase_type_id: pt.id,
            economic_revision: economicRevision,
          });
          if (purchaseTypeRes.error)
            throw new Error(purchaseTypeRes.error.message);
          lastPatchedPurchaseTypeRef.current = pt.id;
          if (purchaseTypeRes.data) {
            applyQuotedPrices(purchaseTypeRes.data);
          }
        } else {
          lastPatchedPurchaseTypeRef.current = pt.id;
        }

        const currentIds = new Set(
          cart.filter((item) => item.saleItemId).map((item) => item.saleItemId!),
        );

        let cartWrote = false;
        for (const originalId of originalItemIds) {
          if (!currentIds.has(originalId)) {
            const removeRes = await removeSaleItem(saleId, originalId);
            if (
              removeRes.error &&
              !/no encontrado/i.test(removeRes.error.message)
            ) {
              throw new Error(removeRes.error.message);
            }
            cartWrote = true;
          }
        }

        const hydratedById = new Map(
          (resumeSaleData?.items ?? []).map((item) => [item.id, item]),
        );
        const addedIds: Array<{ productId: number; saleItemId: number }> = [];
        for (const item of cart) {
          const inventorySources = toInventorySourcesPayload(item.sources);
          if (item.saleItemId) {
            const hydrated = hydratedById.get(item.saleItemId);
            const shortfallAccepted = shortfallItemIdsRef.current.has(
              item.saleItemId,
            );
            const unchanged =
              !shortfallAccepted &&
              hydrated != null &&
              item.quantity === hydrated.quantity &&
              (item.selectedPromotionId ?? null) ===
                (hydrated.selectedPromotionId ?? null) &&
              inventorySourcesMatch(
                inventorySources,
                toInventorySourcesPayload(hydrated.inventorySources),
              );
            if (unchanged) continue;
            const updateRes = await updateSaleItem(saleId, item.saleItemId, {
              quantity: item.quantity,
              ...(inventorySources.length > 0
                ? { inventory_sources: inventorySources }
                : {}),
              ...(shortfallAccepted ? { accept_shortfall: true } : {}),
              promotion_id: item.selectedPromotionId ?? null,
            });
            if (updateRes.error) throw new Error(updateRes.error.message);
            shortfallItemIdsRef.current.delete(item.saleItemId);
            cartWrote = true;
          } else {
            const itemRes = await addSaleItem(saleId, {
              product_id: item.productId,
              quantity: item.quantity,
              ...(inventorySources.length > 0
                ? { inventory_sources: inventorySources }
                : {}),
              ...(item.selectedPromotionId != null
                ? { promotion_id: item.selectedPromotionId }
                : {}),
            });
            if (itemRes.error) throw new Error(itemRes.error.message);
            cartWrote = true;
            if (itemRes.data?.id != null) {
              addedIds.push({
                productId: item.productId,
                saleItemId: itemRes.data.id,
              });
            }
          }
        }

        if (cartWrote) {
          const detailRes = await getSaleDetail(saleId);
          if (detailRes.data?.economicRevision != null) {
            setSaleEconomicRevision(detailRes.data.economicRevision);
          }
        }

        const nextIds = new Set(currentIds);
        for (const added of addedIds) nextIds.add(added.saleItemId);
        setOriginalItemIds(nextIds);
        if (addedIds.length > 0) {
          setCart((prev) =>
            prev.map((item) => {
              const added = addedIds.find(
                (row) => row.productId === item.productId,
              );
              return added
                ? { ...item, saleItemId: added.saleItemId }
                : item;
            }),
          );
        }
      }
    }

    if (!isCajeroMode && paymentType === "LAYAWAY" && activeLayawayTerm) {
      const termRes = await updateSaleLayawayTerm(saleId, activeLayawayTerm.id);
      if (termRes.error) throw new Error(termRes.error.message);
    }

    // Cajero cobra el ticket ya registrado: envío y entrega no se recotizan.
    if (!isCajeroMode) {
      await syncDeliverySelection(saleId);
      const downPaymentRes = await updateSaleCreditDownPayment(
        saleId,
        paymentType === "CREDIT" ? Number(enganche.toFixed(2)) : null,
      );
      if (downPaymentRes.error) throw new Error(downPaymentRes.error.message);
      const layawayDownPaymentRes = await updateSaleLayawayDownPayment(
        saleId,
        paymentType === "LAYAWAY" ? Number(layawayEnganche.toFixed(2)) : null,
      );
      if (layawayDownPaymentRes.error)
        throw new Error(layawayDownPaymentRes.error.message);
    }
    return { id: saleId, folio };
  };

  const guardarCotizacionMutation = useMutation({
    mutationFn: async () => {
      await ensureSaleSynced();
    },
    onSuccess: async () => {
      if (resumeSaleId !== null) {
        showSuccess("Cotización actualizada.");
        await queryClient
          .invalidateQueries({
            queryKey: ["resume-sale-draft", resumeSaleId],
          })
          .catch(() => undefined);
        void queryClient.invalidateQueries({ queryKey: ["sale-drafts"] });
      } else {
        showSuccess(
          "Cotización guardada. Puedes retomarla desde Cotizaciones guardadas.",
        );
        void router.push("/cotizaciones-guardadas");
      }
    },
    onError: (err: Error) => {
      snackbar.showError(err.message);
    },
  });

  const cobrarMutation = useMutation({
    mutationFn: async () => {
      if (isCardPayment && !selectedTerminal) {
        throw new Error("Selecciona una terminal para el pago con tarjeta");
      }
      const cashPaymentAmount =
        parseFloat(cashAmount.replace(/[^0-9.]/g, "")) || 0;
      if (
        paymentType === "CASH" &&
        cashPaymentAmount >= MAX_CASH_SALE_PAYMENT
      ) {
        throw new Error(MAX_CASH_SALE_PAYMENT_MESSAGE);
      }
      if (paymentType === "MSI" && !selectedTerminal) {
        throw new Error("Selecciona una terminal para el pago con tarjeta");
      }

      const { id: saleId } = await ensureSaleSynced();

      const billingPayload: SaleInvoiceBillingPayload | undefined =
        wantsInvoice && billingConfirmed
          ? {
            rfc: billing.values.rfc,
            business_name: billing.values.businessName,
            tax_regime_id: billing.values.taxRegimeId,
            cfdi_use_id: billing.values.cfdiUseId,
            neighborhood_code: billing.values.fiscalNeighborhoodFullCode,
            street: billing.values.fiscalStreet,
            external_number: billing.values.fiscalExternalNumber,
            postal_code: billing.values.fiscalPostalCode,
            email: billing.values.sendInvoiceByEmail
              ? billing.values.invoiceEmail
              : undefined,
          }
          : undefined;

      const isLayawayCheckout = paymentType === "LAYAWAY";

      if (deliveryType === "delivery") {
        const clientPrimaryAddress =
          selectedClient?.addresses?.find((a) => a.isPrimary) ??
          selectedClient?.addresses?.[0];
        const addressId = useCustomDeliveryAddress
          ? customDeliveryAddress?.id
          : clientPrimaryAddress?.addressId;
        if (!addressId) {
          throw new Error("Falta la dirección de entrega");
        }
        // Vendedor ya persistió en ensureSaleSynced. Cajero: fecha al cobrar,
        // sin recotizar envío. No reescribir si el snapshot no cambió — en
        // pickup cada setDeliveryDate subía economic_revision y el cobro
        // mandaba la revisión anterior. Un apartado no programa entrega aquí:
        // el servidor (409) la difiere hasta que quede liquidado.
        if (isCajeroMode && checkoutDeliveryDate && !isLayawayCheckout) {
          const snapshot: SyncedDeliverySnapshot = {
            fulfillment: "delivery",
            addressId,
            pickupBranchId: null,
            dispatchBranchId: coverageBranchId ?? null,
            deliveryDate: checkoutDeliveryDate,
          };
          const placeUnchanged = sameDeliveryPlace(
            lastSyncedDelivery,
            snapshot,
          );
          const dateUnchanged =
            lastSyncedDelivery?.deliveryDate === snapshot.deliveryDate;
          if (!placeUnchanged || !dateUnchanged) {
            await setDeliveryDate(saleId, {
              delivery_type: "ADDRESS",
              address_id: addressId,
              delivery_date: checkoutDeliveryDate,
            });
            setLastSyncedDelivery(snapshot);
          }
        }
      } else if (
        isCajeroMode &&
        deliveryType === "pickup" &&
        effectiveDeliveryBranch
      ) {
        const pickupDate = isLayawayCheckout
          ? undefined
          : effectivePickupDate || checkoutDeliveryDate || undefined;
        if (pickupDate) {
          const snapshot: SyncedDeliverySnapshot = {
            fulfillment: "pickup",
            addressId: null,
            pickupBranchId: effectiveDeliveryBranch.id,
            dispatchBranchId: coverageBranchId ?? null,
            deliveryDate: pickupDate,
          };
          const placeUnchanged = sameDeliveryPlace(
            lastSyncedDelivery,
            snapshot,
          );
          const dateUnchanged =
            lastSyncedDelivery?.deliveryDate === snapshot.deliveryDate;
          const deliveryRewritten = !placeUnchanged || !dateUnchanged;
          if (deliveryRewritten) {
            await setDeliveryDate(saleId, {
              delivery_type: "BRANCH",
              branch_id: effectiveDeliveryBranch.id,
              delivery_date: pickupDate,
            });
            setLastSyncedDelivery(snapshot);
          }
          await syncPickupReceiver(saleId, deliveryRewritten);
        } else {
          await syncPickupReceiver(saleId, false);
        }
      }

      const detailRes = await getSaleDetail(saleId);
      if (detailRes.error) throw new Error(detailRes.error.message);
      const revision =
        detailRes.data?.economicRevision ?? economicRevision;
      if (detailRes.data?.economicRevision != null) {
        setSaleEconomicRevision(detailRes.data.economicRevision);
      }

      const extraCardTenders = extraCards
        .slice(0, 1)
        .map((card) => ({
          amount: parseFloat(card.amount.replace(/[^0-9.]/g, "")) || 0,
        }))
        .filter((card) => card.amount > 0);

      const tenderDue =
        paymentType === "CREDIT"
          ? enganche
          : paymentType === "LAYAWAY"
            ? layawayEnganche
            : totalFinal;
      const allocatedTenders = allocateCheckoutTenders({
        due: tenderDue,
        cashReceived: paymentType === "MSI" ? 0 : cashAmtNum,
        cards:
          paymentType === "MSI"
            ? [
                {
                  amount: roundToCents(tenderDue),
                  payment_terminal_id: selectedTerminal ?? undefined,
                },
              ]
            : [
                ...(cardAmtNum > 0
                  ? [
                      {
                        amount: cardAmtNum,
                        payment_terminal_id: selectedTerminal ?? undefined,
                      },
                    ]
                  : []),
                ...extraCardTenders.map((card) => ({
                  amount: card.amount,
                  payment_terminal_id: selectedTerminal ?? undefined,
                })),
              ],
      });
      const tenders =
        allocatedTenders.length > 0
          ? allocatedTenders
          : paymentType === "MSI"
            ? [
                {
                  payment_method: "CARD" as const,
                  amount: roundToCents(tenderDue),
                  payment_terminal_id: selectedTerminal ?? undefined,
                },
              ]
            : [
                {
                  payment_method: "CASH" as const,
                  amount: roundToCents(tenderDue),
                  received_amount: cashAmtNum || roundToCents(tenderDue),
                },
              ];

      if (paymentType === "CREDIT") {
        if (!identityOk) {
          throw new Error(
            "Debe verificar la identidad del cliente o registrar una omisión autorizada por supervisor.",
          );
        }
        if (!selectedClient)
          throw new Error("Se requiere un cliente para venta a crédito");
        const creditTenders =
          tenders.length > 0
            ? tenders
            : [
              {
                payment_method: (isCardPayment ? "CARD" : "CASH") as
                  | "CASH"
                  | "CARD",
                amount: enganche,
                payment_terminal_id: selectedTerminal ?? undefined,
              },
            ];
        const creditRes = await confirmCreditSale(saleId, {
          term_months: selectedTermMonths,
          down_payment: enganche,
          payment_method: isCardPayment ? "CARD" : "CASH",
          payment_terminal_id: selectedTerminal ?? undefined,
          tenders: creditTenders,
          economic_revision: revision,
          loyalty_points: loyaltyPointsUsed,
          ...billingPayload,
        });
        throwIfSaleError(creditRes.error);
        return creditRes.data!;
      }

      if (paymentType === "LAYAWAY") {
        if (!activeLayawayTerm)
          throw new Error("Selecciona un plazo de apartado");
        const depositAmount = layawayEnganche;
        const layawayTenders =
          tenders.length > 0
            ? tenders
            : [
              {
                payment_method: (isCardPayment ? "CARD" : "CASH") as
                  | "CASH"
                  | "CARD",
                amount: depositAmount,
                payment_terminal_id: selectedTerminal ?? undefined,
              },
            ];
        const layawayRes = await createLayaway(saleId, {
          layaway_term_id: activeLayawayTerm.id,
          deposit_amount: depositAmount,
          payment_method: isCardPayment ? "CARD" : "CASH",
          payment_terminal_id: selectedTerminal ?? undefined,
          tenders: layawayTenders,
          economic_revision: revision,
        });
        throwIfSaleError(layawayRes.error);
        return {
          id: saleId,
          folio: activeSaleFolio ?? "",
          status: "ACTIVE",
        };
      }

      const checkoutRes = await checkoutSale(saleId, {
        ...billingPayload,
        tenders,
        economic_revision: revision,
        idempotency_key:
          checkoutIdempotencyKeyRef.current ??
          (checkoutIdempotencyKeyRef.current = crypto.randomUUID()),
      });
      throwIfSaleError(checkoutRes.error);
      return checkoutRes.data!;
    },
    onSuccess: (data) => {
      // En modo cajero, SaleBuilder se monta dentro de /ventas/[id] (misma
      // ruta, mismo saleId): el push de abajo solo cambia el query string,
      // así que Next.js no remonta la página y el detalle no se refresca
      // solo con eso — hay que invalidar la query del padre para que deje
      // de renderizar SaleBuilder (status ya no es PENDING_CASHIER) y
      // muestre VentaDetalle.
      void queryClient.invalidateQueries({
        queryKey: ["venta-detail", data.id],
      });
      invalidateCashRegisterQueries(queryClient);
      void queryClient.invalidateQueries({ queryKey: ["sales"] });
      checkoutIdempotencyKeyRef.current = null;
      void router.push(`/ventas/${data.id}?nuevo=1`);
    },
    onError: (err: Error) => {
      if (err instanceof EconomicRevisionRequiredError) {
        setRevisionPreview(err.preview);
        return;
      }
      if (handleSaleStockChanged(err)) return;
      snackbar.showError(err.message);
    },
  });

  /**
   * 409 SALE_STOCK_CHANGED: la existencia se movió entre armar y registrar.
   * Avisa con el snackbar del builder y recalcula la cobertura del carrito
   * (misma lectura que `hydrated-cart-coverage`) para que el vendedor vea el
   * Chip "por surtir" antes de reintentar. En caja la venta ya está guardada:
   * solo se refresca el borrador.
   */
  const handleSaleStockChanged = (err: Error): boolean => {
    if (!(err instanceof SaleStockChangedError)) return false;
    snackbar.showError(err.message);
    // La venta DRAFT sigue con la fuente `existence` que ya no alcanza: el
    // reintento debe re-resolver esos renglones (mismo PATCH de siempre) para
    // que el faltante quede persistido como por surtir.
    for (const line of err.lines) {
      shortfallItemIdsRef.current.add(line.saleItemId);
    }
    const saleId = activeSaleId ?? resumeSaleId;
    if (saleId != null) {
      void queryClient.invalidateQueries({
        queryKey: ["resume-sale-draft", saleId],
      });
    }
    void queryClient.invalidateQueries({
      queryKey: ["hydrated-cart-coverage"],
    });
    if (!isCajeroMode && coverageBranchId != null) {
      const productIds = [...new Set(cart.map((item) => item.productId))];
      void fetchLiveCartSources(productIds, coverageBranchId).then(
        (live) =>
          setCart((prev) =>
            prev.map((item) => {
              const sources = overlayLiveInventoryOnSources(
                item.sources,
                live[item.productId],
              );
              if (sources === item.sources) return item;
              return {
                ...item,
                sources,
                backorderedQuantity: backorderedFromSources(
                  sources,
                  item.quantity,
                ),
              };
            }),
          ),
      );
    }
    return true;
  };

  const registerSaleMutation = useMutation({
    mutationFn: async () => {
      const { id: saleId } = await ensureSaleSynced();
      // Same as cobrar: persist (create + items + delivery) bumps
      // economic_revision, and this mutation still holds the pre-sync 0.
      const detailRes = await getSaleDetail(saleId);
      if (detailRes.error) throw new Error(detailRes.error.message);
      const revision =
        detailRes.data?.economicRevision ?? economicRevision;
      if (detailRes.data?.economicRevision != null) {
        setSaleEconomicRevision(detailRes.data.economicRevision);
      }
      const registerRes = await registerSale(saleId, {
        economic_revision: revision,
        ...(paymentType === "CREDIT"
          ? { credit_down_payment_amount: enganche }
          : {}),
        ...(paymentType === "LAYAWAY"
          ? { layaway_down_payment_amount: layawayEnganche }
          : {}),
      });
      throwIfSaleError(registerRes.error);
      return saleId;
    },
    onSuccess: (saleId) => {
      void queryClient.invalidateQueries({
        queryKey: ["resume-sale-draft", saleId],
      });
      showSuccess("Venta registrada. Queda pendiente de cobro en caja.");
      onExit();
    },
    onError: (err: Error) => {
      if (err instanceof EconomicRevisionRequiredError) {
        setRevisionPreview(err.preview);
        return;
      }
      if (handleSaleStockChanged(err)) return;
      snackbar.showError(err.message);
    },
  });

  const acceptRevisionMutation = useMutation({
    mutationFn: async (preview: EconomicRevisionPreview) => {
      const saleId = activeSaleId ?? resumeSaleId;
      if (saleId == null) {
        throw new Error("La venta no está lista");
      }
      const res = await acceptSaleEconomicRevision(
        saleId,
        preview.economicRevision,
      );
      if (res.error) throw new Error(res.error.message);
      return { saleId, preview };
    },
    onSuccess: ({ saleId, preview }) => {
      setRevisionPreview(null);
      const charge = chargeFromAcceptedRevision(preview, paymentType);
      if (paymentType === "MSI") {
        setCashAmount("");
        setCardAmount(charge.tenderDue.toFixed(2));
        setExtraCards([]);
      } else if (paymentType === "CREDIT" || paymentType === "CASH") {
        setCashAmount(charge.tenderDue.toFixed(2));
      }
      if (paymentType === "LAYAWAY") {
        const layawayPercent = Math.round(layawayDownPaymentRate * 10000) / 100;
        const newMinimum = layawayMinimumDeposit(charge.total, layawayPercent);
        const newEnganche = Math.max(layawayEnganche, newMinimum);
        if (newEnganche > layawayEnganche) {
          setLayawayDownPaymentText(newEnganche.toFixed(2));
        }
        const otherTenders = roundToCents(cardAmtNum + extraCardAmtNum);
        if (roundToCents(cashAmtNum + otherTenders) !== newEnganche) {
          setCashAmount(
            Math.max(0, roundToCents(newEnganche - otherTenders)).toFixed(2),
          );
        }
      }
      void queryClient.invalidateQueries({
        queryKey: ["resume-sale-draft", saleId],
      });
      showSuccess(
        isCajeroMode
          ? "Totales actualizados. Revisa el resumen antes de cobrar."
          : "Totales actualizados. Revisa el resumen antes de registrar.",
      );
    },
    onError: (err: Error) => {
      snackbar.showError(err.message);
    },
  });

  const resetCheckoutCapture = () => {
    setCashAmount("");
    setCardAmount("");
    setExtraCards([]);
    setSelectedTerminal(null);
    checkoutIdempotencyKeyRef.current = null;
    setView("form");
  };

  const applyPurchaseTypeSnapshot = (
    result: UpdateSalePurchaseTypeResult,
    nextPaymentType: SalePaymentType,
  ) => {
    setPaymentType(nextPaymentType);
    lastPatchedPurchaseTypeRef.current = result.purchaseType.id;
    applyQuotedPrices(result);
    if (nextPaymentType !== "CREDIT") {
      setIdentityOk(false);
      setIdentityVerificationModalOpen(false);
    }
    if (nextPaymentType === "CREDIT") {
      setSelectedTermMonths(12);
    }
    if (nextPaymentType === "LAYAWAY" && result.checkout.type === "LAYAWAY") {
      rememberLayawayOffer(result.checkout);
    } else if (nextPaymentType !== "LAYAWAY") {
      setSelectedLayawayTermId(null);
      setLayawayOfferTerms([]);
    }
    resetCheckoutCapture();
  };

  const purchaseTypeMutation = useMutation({
    mutationFn: async (value: SalePaymentType) => {
      if (activeSaleId == null) {
        throw new Error("La venta no está lista");
      }
      const nextId = resolvePurchaseTypeId(value, purchaseTypes);
      if (nextId == null) {
        throw new Error("Tipo de venta no disponible");
      }
      const revision =
        saleEconomicRevision ??
        shippingQuote?.economicRevision ??
        resumeSaleData?.economicRevision ??
        0;
      const res = await updateSalePurchaseType(activeSaleId, {
        purchase_type_id: nextId,
        economic_revision: revision,
      });
      if (res.error) throw new Error(res.error.message);
      if (!res.data) {
        throw new Error("No se pudo actualizar el tipo de venta");
      }
      return { value, result: res.data };
    },
    onSuccess: async ({ value, result }) => {
      applyPurchaseTypeSnapshot(result, value);
      // Cashier totals come from the sale query; keep the mutation pending
      // until it refetches so checkout never uses the previous type's total.
      await queryClient.invalidateQueries({
        queryKey: ["resume-sale-draft", resumeSaleId],
      });
    },
    onError: (err: Error) => {
      snackbar.showError(err.message);
    },
  });

  const layawayTermMutation = useMutation({
    mutationFn: async (termId: number) => {
      if (activeSaleId == null) {
        throw new Error("La venta no está lista");
      }
      const revision =
        saleEconomicRevision ??
        shippingQuote?.economicRevision ??
        resumeSaleData?.economicRevision ??
        0;
      const res = await updateSaleLayawayTerm(activeSaleId, termId, revision);
      if (res.error) throw new Error(res.error.message);
      if (!res.data) {
        throw new Error("No se pudo actualizar el plazo");
      }
      return res.data;
    },
    onMutate: async () => {
      await queryClient.cancelQueries({
        queryKey: ["resume-sale-draft", resumeSaleId ?? activeSaleId],
      });
    },
    onSuccess: (result) => {
      applyQuotedPrices(result);
      if (
        result.checkout.type === "LAYAWAY" &&
        result.checkout.selectedTermId != null
      ) {
        setSelectedLayawayTermId(result.checkout.selectedTermId);
      }
      setCashAmount("");
      setCardAmount("");
      setExtraCards([]);
      setSelectedTerminal(null);
      checkoutIdempotencyKeyRef.current = null;
      const queryKey = ["resume-sale-draft", resumeSaleId ?? activeSaleId];
      queryClient.setQueryData<SaleDetail>(queryKey, (current) =>
        current ? patchResumeSaleQuote(current, result) : current,
      );
      void queryClient.invalidateQueries({ queryKey });
    },
    onError: (err: Error) => {
      snackbar.showError(err.message);
    },
  });

  const saleOperationPending =
    guardarCotizacionMutation.isPending ||
    cobrarMutation.isPending ||
    registerSaleMutation.isPending ||
    acceptRevisionMutation.isPending ||
    purchaseTypeMutation.isPending ||
    layawayTermMutation.isPending;

  const executeSaleOperation = async (operation: () => Promise<unknown>) => {
    if (saleOperationLockRef.current) return;
    saleOperationLockRef.current = true;
    try {
      await operation();
    } catch {
      // Each mutation reports its own contextual error through onError.
    } finally {
      saleOperationLockRef.current = false;
    }
  };

  const { data: clientSearchData, isLoading: clientSearchLoading } = useQuery({
    queryKey: [
      "client-search",
      debouncedClientModalSearch,
      clientModalPage,
      clientModalLimit,
    ],
    enabled: clientModalOpen,
    queryFn: async () => {
      const result = await getClients({
        search:
          debouncedClientModalSearch.trim().length > 1
            ? debouncedClientModalSearch
            : undefined,
        page: clientModalPage + 1,
        limit: clientModalLimit,
      });
      if (result.error) throw new Error(result.error.message);
      return result.data ?? { rows: [], total: 0, page: 1, limit: 10 };
    },
  });

  const productSources = useMemo(
    () =>
      (productDetail?.inventorySources ?? []).map((s) => ({
        ...s,
        quantity: quantityMap[s.sourceKey] ?? 0,
      })),
    [productDetail, quantityMap],
  );

  // Sucursal a la que ya está comprometido el ticket, tomada de los artículos
  // que ya están en el carrito. `warehouse`/`incoming` no cuentan como sucursal
  // porque son bodega central compartida, no una sucursal física.
  const cartBranch = useMemo(() => {
    const branchSrc = cart
      .flatMap((item) => item.sources)
      .find((s) => s.sourceType === "branch" && s.quantity > 0);
    return branchSrc
      ? { id: branchSrc.branchId, label: branchSrc.label }
      : null;
  }, [cart]);

  // Sucursal que el usuario está seleccionando en el producto que está armando
  // ahora mismo (antes de darle "Continuar" y que entre al carrito).
  const selectionBranch = useMemo(() => {
    const branchSrc = productSources.find(
      (s) => s.sourceType === "branch" && s.quantity > 0,
    );
    return branchSrc
      ? { id: branchSrc.branchId, label: branchSrc.label }
      : null;
  }, [productSources]);

  const lockedBranch = cartBranch ?? selectionBranch;

  const isCardPayment =
    paymentType === "MSI" ||
    (Boolean(cardAmount) && parseFloat(cardAmount) > 0) ||
    extraCards.some((card) => parseFloat(card.amount.replace(/[^0-9.]/g, "")) > 0);
  const isCheckoutView = view === "checkout";

  const paymentTerminalBranchId = activeSessionQuery.data?.branch_id ?? null;
  const paymentTerminalsQuery = useQuery({
    queryKey: ["payment-terminals-catalog", paymentTerminalBranchId],
    queryFn: () => getPaymentTerminalsCatalog(paymentTerminalBranchId!),
    enabled: isCheckoutView && paymentTerminalBranchId != null,
    staleTime: 60_000,
  });
  const paymentTerminals = paymentTerminalsQuery.data ?? [];
  const paymentTerminalsLoading =
    isCheckoutView &&
    (activeSessionQuery.isLoading || paymentTerminalsQuery.isLoading);
  const hasPaymentTerminals = paymentTerminals.length > 0;

  if (
    isCheckoutView &&
    !paymentTerminalsLoading &&
    !hasPaymentTerminals
  ) {
    // MSI keeps the locked card total visible when the branch has no terminals.
    if (paymentType !== "MSI" && cardAmount !== "") {
      setCardAmount("");
    }
    if (selectedTerminal != null) {
      setSelectedTerminal(null);
    }
  }

  const isBranchSourceLocked = (src: {
    sourceType: string;
    branchId?: number;
  }) =>
    src.sourceType === "branch" &&
    lockedBranch !== null &&
    src.branchId !== lockedBranch.id;

  const { data: branchesCatalog = [] } = useQuery({
    queryKey: ["branches-catalog-pickup"],
    queryFn: async () => {
      const branches = await getBranchesCatalog();
      return branches.filter((b) => !b.is_main_warehouse);
    },
    enabled: branchPickerOpen || deliveryType === "pickup",
    staleTime: 5 * 60 * 1000,
  });

  const currentBranchOption = useMemo(() => {
    if (currentBranchId == null) return null;
    const fromCatalog = branchesCatalog.find((b) => b.id === currentBranchId);
    if (fromCatalog) return { id: fromCatalog.id, label: fromCatalog.name };
    return { id: currentBranchId, label: "Sucursal actual" };
  }, [branchesCatalog, currentBranchId]);

  // Pickup: sucursal actual por default. "Cambiar" fija un override.
  const effectiveDeliveryBranch = deliveryBranchOverridden
    ? deliveryBranch
    : currentBranchOption;

  const cartProductIds = useMemo(
    () => cart.map((i) => i.productId).join(","),
    [cart],
  );

  const cartCoverageProductIds = useMemo(
    () =>
      [...new Set(cart.map((item) => item.productId))].sort((a, b) => a - b),
    [cart],
  );

  const { data: hydratedLiveSources } = useQuery({
    queryKey: [
      "hydrated-cart-coverage",
      coverageBranchId,
      cartCoverageProductIds,
    ],
    enabled:
      hydratedSaleId != null &&
      cartCoverageProductIds.length > 0 &&
      coverageBranchId != null,
    queryFn: () =>
      fetchLiveCartSources(cartCoverageProductIds, coverageBranchId!),
    staleTime: 30_000,
  });

  const coverageCart = useMemo(() => {
    if (isCajeroMode || !hydratedLiveSources) return cart;
    return cart.map((item) => {
      const backorderedQuantity = liveLineBackorderedQuantity(
        item,
        hydratedLiveSources[item.productId],
      );
      return backorderedQuantity === item.backorderedQuantity
        ? item
        : { ...item, backorderedQuantity };
    });
  }, [cart, hydratedLiveSources, isCajeroMode]);

  const isApprovedSpecialDiscount =
    resumeSaleData?.discountRequest?.status === "APPROVED";

  const { data: hasStockAtDeliveryBranch } = useQuery({
    queryKey: [
      "delivery-branch-stock",
      effectiveDeliveryBranch?.id,
      cartProductIds,
    ],
    enabled:
      deliveryType === "pickup" && !!effectiveDeliveryBranch && cart.length > 0,
    queryFn: async () => {
      const checks = await Promise.all(
        cart.map(async (item) => {
          const res = await getProductDetail(
            item.productId,
            effectiveDeliveryBranch!.id,
            true,
          );
          const available =
            res.data?.inventorySources.find(
              (s) => s.branchId === effectiveDeliveryBranch!.id,
            )?.available ?? 0;
          return available >= item.quantity;
        }),
      );
      return checks.every(Boolean);
    },
  });

  const isDeliveryBranchCurrent =
    effectiveDeliveryBranch?.id === currentBranchId;
  const isReservedAtDeliveryBranch =
    resumeSaleData?.status === "PENDING_CASHIER" &&
    effectiveDeliveryBranch != null &&
    cartReservedAtBranch(cart, effectiveDeliveryBranch.id);
  const isSameDayPickup =
    deliveryType === "pickup" &&
    isDeliveryBranchCurrent &&
    (isReservedAtDeliveryBranch || hasStockAtDeliveryBranch === true);

  // El apartado difiere la fecha de entrega hasta liquidar (banner ya
  // existente en ventas/[id].tsx); el pickup del mismo día sigue con fecha
  // automática y no muestra el campo.
  const showCheckoutDeliveryDateField =
    paymentType !== "LAYAWAY" &&
    (deliveryType === "delivery" ||
      (deliveryType === "pickup" && !isSameDayPickup));

  // La fecha de recolección en otra sucursal con stock (escenario 3) y la
  // fecha de domicilio quedan diferidas para después del pago; el único caso
  // con fecha automática es el pickup inmediato en la sucursal actual.
  const effectivePickupDate = isSameDayPickup ? todayIsoDate : "";

  const handleUseClientBillingDataToggle = (checked: boolean) => {
    setUseClientBillingData(checked);
    if (checked && selectedClient) {
      const primaryAddress =
        selectedClient.addresses?.find((a) => a.isPrimary) ??
        selectedClient.addresses?.[0];
      billing.setValues((prev) => ({
        ...prev,
        businessName: selectedClient.businessName || selectedClient.fullName,
        rfc: selectedClient.rfc || prev.rfc,
        fiscalPostalCode:
          selectedClient.billingPostalCode ||
          primaryAddress?.postalCode ||
          prev.fiscalPostalCode,
        fiscalNeighborhoodFullCode: "-1",
        fiscalState: "",
        fiscalCity: "",
        fiscalStreet:
          selectedClient.billingStreet ||
          primaryAddress?.street ||
          prev.fiscalStreet,
        fiscalExternalNumber:
          primaryAddress?.externalNumber || prev.fiscalExternalNumber,
        invoiceEmail:
          selectedClient.invoiceEmail ||
          selectedClient.email ||
          prev.invoiceEmail,
      }));
    }
  };

  const handleSelectDeliveryBranch = (branch: {
    id: number;
    label: string;
  }) => {
    setDeliveryBranch(branch);
    setDeliveryBranchOverridden(true);
    setBranchPickerOpen(false);
  };

  const handleSelectProduct = (product: ProductSearchResult) => {
    setSelectedProductId(product.id);
    setQuantityMap({});
    setShowOtherBranches(false);
    setView("product-detail");
  };

  const handleProductCodeScanned = async (code: string) => {
    setProductScannerOpen(false);
    const trimmed = code.trim();
    if (!trimmed) return;
    if (workingBranchId == null) {
      snackbar.showError(
        "No hay sucursal de trabajo para validar el artículo.",
      );
      return;
    }
    const result = await lookupPosProductByCode(trimmed, workingBranchId);
    if (result.error || !result.data) return;
    setSelectedProductId(result.data.id);
    setQuantityMap({});
    setShowOtherBranches(false);
    setView("product-detail");
  };

  const canAddToCart = (): boolean => {
    if (!productDetail) return false;
    const totalQty = productSources.reduce((s, src) => s + src.quantity, 0);
    if (totalQty === 0) return false;
    if (totalQty > sellableMaxFromPickedSources(productSources)) {
      snackbar.showError(STOCK_SHORTAGE_MESSAGE);
      return false;
    }

    const branchSourcesWithQty = productSources.filter(
      (src) => src.sourceType === "branch" && src.quantity > 0,
    );
    if (new Set(branchSourcesWithQty.map((s) => s.branchId)).size > 1) {
      snackbar.showError(
        "No puedes combinar existencia de distintas sucursales en el mismo artículo.",
      );
      return false;
    }
    const pickedBranchId = branchSourcesWithQty[0]?.branchId;
    if (
      lockedBranch &&
      pickedBranchId !== undefined &&
      pickedBranchId !== lockedBranch.id
    ) {
      snackbar.showError(
        `Ya tienes artículos de "${lockedBranch.label}" en este ticket. Quita esos artículos para poder agregar de otra sucursal.`,
      );
      return false;
    }
    return true;
  };

  const commitAddToCart = (): boolean => {
    if (!canAddToCart() || !productDetail) return false;
    const totalQty = productSources.reduce((s, src) => s + src.quantity, 0);

    // Exceso sobre existencia de las fuentes elegidas = piezas de pedido
    // aceptado ("por surtir"). El spinner no deja vender más que eso.
    const backorderedQuantity = backorderedFromSources(
      productSources,
      totalQty,
    );

    setCart((prev) => {
      const existing = prev.findIndex((c) => c.productId === productDetail.id);
      const newItem: CartItem = {
        productId: productDetail.id,
        sku: productDetail.sku,
        productName: productDetail.name,
        brandName: productDetail.brandName,
        imageUrl: productDetail.imageUrl,
        originalPrice: productDetail.originalPrice,
        discountAmount: productDetail.discountAmount,
        unitPrice: productDetail.finalPrice,
        quantity: totalQty,
        sources: productSources,
        backorderedQuantity,
        isDiscontinued: productDetail.isDiscontinued,
      };
      if (existing >= 0) {
        const updated = [...prev];
        updated[existing] = {
          ...updated[existing],
          quantity: totalQty,
          sources: productSources,
          backorderedQuantity,
          isDiscontinued: productDetail.isDiscontinued,
        };
        return updated;
      }
      return [...prev, newItem];
    });
    if (productDetail.isDiscontinued) {
      setDiscontinuedNotice(true);
    }
    setView("form");
    setSelectedProductId(null);
    setShowOtherBranches(false);
    setProductSearch("");
    return true;
  };

  const applyCartQtyChange = (productId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item;
          const maxQty = qtyMaxForCartItem(
            item,
            hydratedLiveSources,
            coverageBranchId,
          );
          const quantity = Math.min(
            maxQty,
            Math.max(0, item.quantity + delta),
          );
          if (item.sources.length === 0) {
            return { ...item, quantity };
          }
          const sources = reallocInventorySources(
            overlayLiveInventoryOnSources(
              item.sources,
              hydratedLiveSources?.[item.productId],
            ),
            quantity,
          );
          return {
            ...item,
            quantity,
            sources,
            backorderedQuantity: backorderedFromSources(sources, quantity),
          };
        })
        .filter((item) => item.quantity > 0),
    );
  };

  const applyRemoveFromCart = (productId: number) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const applyCartPromotionChange = (productId: number, promotionId: number) => {
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId
          ? selectCartLinePromotion(item, promotionId)
          : item,
      ),
    );
  };

  const handleConfirmDiscountInvalidation = async () => {
    const mutation = pendingDiscountMutation;
    const request = resumeSaleData?.discountRequest;
    if (!mutation || !request) return;

    if (mutation.kind === "cashierPaymentType") {
      setDiscountInvalidateLoading(true);
      try {
        await purchaseTypeMutation.mutateAsync(mutation.value);
        setPendingDiscountMutation(null);
      } finally {
        setDiscountInvalidateLoading(false);
      }
      return;
    }

    setDiscountInvalidateLoading(true);
    const res = await invalidateSaleDiscount(request.id);
    if (res.error) {
      snackbar.showError(
        `No se pudo invalidar el descuento especial: ${res.error.message}`,
      );
      setDiscountInvalidateLoading(false);
      return;
    }

    void queryClient.invalidateQueries({
      queryKey: ["resume-sale-draft", resumeSaleId],
    });

    if (mutation.kind === "qty") {
      applyCartQtyChange(mutation.productId, mutation.delta);
    } else if (mutation.kind === "remove") {
      applyRemoveFromCart(mutation.productId);
    } else if (mutation.kind === "promotion") {
      applyCartPromotionChange(mutation.productId, mutation.promotionId);
    } else if (mutation.kind === "add") {
      commitAddToCart();
    } else {
      setPaymentType(mutation.value);
    }

    setPendingDiscountMutation(null);
    setDiscountInvalidateLoading(false);
  };

  const handleAddToCart = () => {
    if (isApprovedSpecialDiscount) {
      if (!canAddToCart()) return;
      setPendingDiscountMutation({ kind: "add" });
      return;
    }
    commitAddToCart();
  };

  const handleCartQtyChange = (productId: number, delta: number) => {
    if (delta === 0) return;
    const item = cart.find((c) => c.productId === productId);
    if (!item) return;
    const maxQty = qtyMaxForCartItem(
      item,
      hydratedLiveSources,
      coverageBranchId,
    );
    const next = Math.min(maxQty, Math.max(0, item.quantity + delta));
    if (next === item.quantity) {
      if (delta > 0) snackbar.showError(STOCK_SHORTAGE_MESSAGE);
      return;
    }
    if (isApprovedSpecialDiscount) {
      setPendingDiscountMutation({ kind: "qty", productId, delta });
      return;
    }
    applyCartQtyChange(productId, delta);
  };

  const handleRemoveFromCart = (productId: number) => {
    if (isApprovedSpecialDiscount) {
      setPendingDiscountMutation({ kind: "remove", productId });
      return;
    }
    applyRemoveFromCart(productId);
  };

  const handleCartPromotionChange = (
    productId: number,
    promotionId: number,
  ) => {
    if (isApprovedSpecialDiscount) {
      setPendingDiscountMutation({ kind: "promotion", productId, promotionId });
      return;
    }
    applyCartPromotionChange(productId, promotionId);
  };

  const handleQtyChange = (sourceKey: string, delta: number) => {
    setQuantityMap((prev) => ({
      ...prev,
      [sourceKey]: Math.max(0, (prev[sourceKey] ?? 0) + delta),
    }));
  };

  const totalCartQty = cart.reduce((s, item) => s + item.quantity, 0);
  const isMorosoClient = selectedClient?.creditStatus === "MOROSO";

  const handlePaymentTypeChange = (value: SalePaymentType) => {
    if (isMorosoClient && value !== "CASH" && value !== "MSI") return;
    if (value === paymentType) return;
    if (value === "CREDIT" && selectedClient?.biometricsPending) {
      setBiometricRequiredModalOpen(true);
    }
    if (purchaseTypeMutation.isPending) return;
    if (isCajeroMode) {
      if (isApprovedSpecialDiscount) {
        setPendingDiscountMutation({ kind: "cashierPaymentType", value });
        return;
      }
      purchaseTypeMutation.mutate(value);
      return;
    }
    if (isApprovedSpecialDiscount) {
      setPendingDiscountMutation({ kind: "paymentType", value });
      return;
    }
    setPaymentType(value);
  };

  const handleLayawayTermChange = (termId: number) => {
    if (
      termId === selectedLayawayTermId ||
      layawayTermMutation.isPending ||
      purchaseTypeMutation.isPending
    ) {
      return;
    }
    if (isCajeroMode) {
      layawayTermMutation.mutate(termId);
      return;
    }
    setSelectedLayawayTermId(termId);
  };
  const isClientWithoutActiveCredit =
    paymentType === "CREDIT" && selectedClient?.creditStatus !== "ACTIVE";

  const isDeliveryAddressReady =
    deliveryType === "delivery" &&
    (useCustomDeliveryAddress
      ? customDeliveryAddress?.latitude != null &&
        customDeliveryAddress.longitude != null
      : primaryCoords != null);

  const deliveryAddressId =
    deliveryType !== "delivery"
      ? null
      : useCustomDeliveryAddress
        ? (customDeliveryAddress?.id ?? null)
        : (selectedClient?.addresses?.find((a) => a.isPrimary)?.addressId ??
          selectedClient?.addresses?.[0]?.addressId ??
          null);
  const debouncedDeliveryAddressId = useDebouncedValue(deliveryAddressId, 200);
  // quoteAddress reads the row by id. The coord key reruns the quote when an
  // in-place origin update keeps that same id.
  const deliveryCoordKey = deliveryCoords
    ? `${deliveryCoords.lat}:${deliveryCoords.lng}`
    : "";
  const debouncedDeliveryCoordKey = useDebouncedValue(deliveryCoordKey, 200);

  useAsyncEffect(
    async (isCancelled) => {
      if (deliveryType !== "delivery") {
        setShippingQuote(null);
        setShippingQuoteLoading(false);
        return;
      }
      if (debouncedDeliveryAddressId == null || coverageBranchId == null) {
        setShippingQuote(null);
        setShippingQuoteLoading(false);
        return;
      }
      setShippingQuoteLoading(true);
      try {
        const quote = await previewShippingQuote({
          address_id: debouncedDeliveryAddressId,
          dispatch_branch_id: coverageBranchId,
        });
        if (!isCancelled()) setShippingQuote(quote);
      } catch (error) {
        if (!isCancelled()) {
          setShippingQuote(null);
          snackbar.showError(
            error instanceof Error
              ? error.message
              : "No se pudo cotizar el envío",
          );
        }
      } finally {
        if (!isCancelled()) setShippingQuoteLoading(false);
      }
    },
    [
      deliveryType,
      debouncedDeliveryAddressId,
      debouncedDeliveryCoordKey,
      coverageBranchId,
    ],
  );

  const cartPriceKey = cart
    .map(
      (item) =>
        `${item.productId}:${item.quantity}:${item.selectedPromotionId ?? ""}`,
    )
    .join(",");
  const debouncedCartPriceKey = useDebouncedValue(cartPriceKey, 200);

  useAsyncEffect(
    async (isCancelled) => {
      if (
        isCajeroMode ||
        cart.length === 0 ||
        purchaseTypeId == null ||
        coverageBranchId == null
      ) {
        return;
      }
      if (activeSaleId != null && lastPatchedPurchaseTypeRef.current == null) {
        lastPatchedPurchaseTypeRef.current = purchaseTypeId;
      } else if (
        activeSaleId != null &&
        lastPatchedPurchaseTypeRef.current !== purchaseTypeId
      ) {
        const res = await updateSalePurchaseType(activeSaleId, {
          purchase_type_id: purchaseTypeId,
          economic_revision:
            saleEconomicRevision ??
            shippingQuote?.economicRevision ??
            resumeSaleData?.economicRevision ??
            0,
        });
        if (isCancelled()) return;
        if (res.error) {
          snackbar.showError(res.error.message);
          return;
        }
        lastPatchedPurchaseTypeRef.current = purchaseTypeId;
        if (res.data) {
          applyQuotedPrices(res.data);
        }
      }

      try {
        const preview = await previewCartPrices({
          branch_id: coverageBranchId,
          purchase_type_id: purchaseTypeId,
          ...(selectedClient?.id != null || resumeClientId != null
            ? { client_id: selectedClient?.id ?? resumeClientId ?? undefined }
            : {}),
          ...(paymentType === "LAYAWAY" && selectedLayawayTermId != null
            ? { layaway_term_id: selectedLayawayTermId }
            : {}),
          items: cart.map((item) => ({
            product_id: item.productId,
            quantity: item.quantity,
            ...(item.selectedPromotionId != null
              ? { promotion_id: item.selectedPromotionId }
              : {}),
          })),
        });
        if (isCancelled()) return;
        setCart((prev) => patchCartLinePrices(prev, preview.lines));
        setAllowedTermMonths(preview.termMonths);
        setDownPaymentRate(preview.minimumDownPaymentRate);
        if (paymentType === "LAYAWAY") {
          rememberLayawayOffer(preview.layawayOffer);
        }
      } catch (error) {
        if (!isCancelled()) {
          snackbar.showError(
            error instanceof Error
              ? error.message
              : "No se pudieron actualizar las promociones",
          );
        }
      }
    },
    [
      isCajeroMode,
      debouncedCartPriceKey,
      purchaseTypeId,
      coverageBranchId,
      activeSaleId,
      paymentType,
      selectedClient?.id,
      resumeClientId,
      selectedLayawayTermId,
    ],
  );

  const isPickupReady = deliveryType === "pickup" && !!effectiveDeliveryBranch;

  const isDeliveryInfoReady =
    deliveryType === "delivery"
      ? isDeliveryAddressReady
      : deliveryType === "pickup"
        ? isPickupReady
        : false;

  const canProceed =
    totalCartQty > 0 &&
    !isClientWithoutActiveCredit &&
    deliveryType !== null &&
    isDeliveryInfoReady &&
    (deliveryType !== "delivery" || shippingQuote?.coverage === "IN_ZONE");

  const subtotalOriginal = cartListSubtotal(cart);
  const totalDiscounts = cartLineDiscounts(cart);
  const approvedDiscountRequest =
    resumeSaleData?.discountRequest?.status === "APPROVED"
      ? resumeSaleData.discountRequest
      : null;
  const specialDiscount = approvedDiscountRequest
    ? approvedSpecialDiscount({
        lines: cart,
        approvedDiscountPct: approvedDiscountRequest.approvedDiscountPct,
        approvedDiscountAmount: approvedDiscountRequest.approvedDiscountAmount,
        items: approvedDiscountRequest.items,
      })
    : { total: 0, bySaleItemId: {} as Record<number, number> };
  const specialDiscountAmount = specialDiscount.total;
  const merchandiseNet = merchandiseTotal(cart, specialDiscountAmount);
  const shippingAmount =
    deliveryType === "delivery" && shippingQuote?.coverage === "IN_ZONE"
      ? (shippingQuote.amount ?? 0)
      : 0;
  const loyaltyAvailable = clientLoyalty?.available ?? 0;
  const maxLoyaltyRedeem = Math.min(
    loyaltyAvailable,
    Math.max(0, Math.floor(merchandiseNet + 1e-9)),
  );
  const loyaltyPointsUsed =
    paymentType === "CREDIT"
      ? Math.min(
        Math.max(0, Math.floor(loyaltyPointsToRedeem)),
        maxLoyaltyRedeem,
      )
      : 0;
  const payableMerchandise = roundToCents(merchandiseNet - loyaltyPointsUsed);
  const quotedServerTotal =
    isCajeroMode && resumeSaleData?.totalAmount != null
      ? roundToCents(resumeSaleData.totalAmount)
      : null;
  const totalFinal = roundToCents(
    quotedServerTotal != null
      ? Math.max(0, quotedServerTotal - loyaltyPointsUsed)
      : payableMerchandise + shippingAmount,
  );
  const layawayPercent = Math.round(layawayDownPaymentRate * 10000) / 100;
  const layawayMinimum = layawayMinimumDeposit(totalFinal, layawayPercent);
  const typedLayawayEnganche =
    layawayDownPaymentText == null
      ? null
      : parseCreditDownPayment(layawayDownPaymentText);
  const layawayDownPaymentInvalid =
    paymentType === "LAYAWAY" &&
    layawayDownPaymentText != null &&
    layawayDownPaymentError(totalFinal, typedLayawayEnganche, layawayPercent) != null;
  const layawayEnganche =
    typedLayawayEnganche != null && !layawayDownPaymentInvalid
      ? typedLayawayEnganche
      : layawayMinimum;
  const layawayRemaining = roundToCents(totalFinal - layawayEnganche);
  const totalPending = cartPendingSupplyTotal(coverageCart);
  const showPendingSupplyAlert = totalPending > 0;
  const showShippingInSummary =
    deliveryType === "delivery" &&
    (shippingQuoteLoading || shippingQuote?.coverage === "IN_ZONE");
  const shippingSummaryLabel = "Envío";
  const shippingSummaryValue = shippingQuoteLoading
    ? "Calculando…"
    : formatCurrency(shippingAmount);
  const economicRevision =
    saleEconomicRevision ??
    shippingQuote?.economicRevision ??
    resumeSaleData?.economicRevision ??
    0;
  const cashAmtNum = parseFloat(cashAmount.replace(/[^0-9.]/g, "")) || 0;
  const cardAmtNum = parseFloat(cardAmount.replace(/[^0-9.]/g, "")) || 0;
  const extraCardAmtNum = extraCards.slice(0, 1).reduce(
    (sum, card) =>
      sum + (parseFloat(card.amount.replace(/[^0-9.]/g, "")) || 0),
    0,
  );
  const exceedsCashLimit =
    paymentType === "CASH" && cashAmtNum >= MAX_CASH_SALE_PAYMENT;
  const totalPaid = roundToCents(cashAmtNum + cardAmtNum + extraCardAmtNum);
  const minimumEnganche = creditMinimumDownPayment(totalFinal, downPaymentRate);
  const typedEnganche =
    creditDownPaymentText == null
      ? null
      : parseCreditDownPayment(creditDownPaymentText);
  const creditDownPaymentInvalid =
    paymentType === "CREDIT" &&
    creditDownPaymentText != null &&
    (typedEnganche == null ||
      typedEnganche < minimumEnganche - 0.001 ||
      typedEnganche > totalFinal + 0.001);
  const enganche =
    paymentType === "CREDIT"
      ? typedEnganche != null && !creditDownPaymentInvalid
        ? typedEnganche
        : minimumEnganche
      : checkoutRule?.type === "CREDIT"
        ? checkoutRule.minimumDownPayment
        : creditMinimumDownPayment(totalFinal, downPaymentRate);
  const montoAFinanciar = roundToCents(totalFinal - enganche);
  const earnAmountToSpend = resumeSaleData?.loyaltyEarnAmountToSpend ?? null;
  const earnPointsAwarded = resumeSaleData?.loyaltyEarnPointsAwarded ?? 1;
  const loyaltyPointsToEarn =
    paymentType !== "CREDIT"
      ? 0
      : earnAmountToSpend != null && earnAmountToSpend > 0
        ? Math.floor(payableMerchandise / earnAmountToSpend) *
        (earnPointsAwarded ?? 1)
        : (resumeSaleData?.loyaltyPointsToEarn ?? 0);
  const creditAvailable =
    checkoutRule?.type === "CREDIT"
      ? checkoutRule.creditAvailable
      : selectedClient?.creditAvailable;
  const creditLineExceeded =
    paymentType === "CREDIT" &&
    creditAvailable != null &&
    montoAFinanciar > creditAvailable + 0.009;

  const previousMinimumEnganche = useRef(minimumEnganche);
  useEffect(() => {
    const previous = previousMinimumEnganche.current;
    previousMinimumEnganche.current = minimumEnganche;
    if (paymentType !== "CREDIT" || creditDownPaymentText == null) return;
    if (minimumEnganche <= previous) return;
    const parsed = parseCreditDownPayment(creditDownPaymentText);
    if (parsed != null && parsed < minimumEnganche) {
      setCreditDownPaymentText(minimumEnganche.toFixed(2));
    }
  }, [paymentType, creditDownPaymentText, minimumEnganche]);

  // Al cambiar de plazo, o si el mínimo se mueve y el monto era ese mínimo,
  // el campo pasa al nuevo mínimo. Un anticipo mayor se conserva.
  const [previousLayawayQuote, setPreviousLayawayQuote] = useState({
    termId: selectedLayawayTermId,
    minimum: layawayMinimum,
  });
  if (
    previousLayawayQuote.termId !== selectedLayawayTermId ||
    previousLayawayQuote.minimum !== layawayMinimum
  ) {
    const previousMinimum = previousLayawayQuote.minimum;
    const termChanged =
      previousLayawayQuote.termId !== selectedLayawayTermId;
    setPreviousLayawayQuote({
      termId: selectedLayawayTermId,
      minimum: layawayMinimum,
    });
    if (paymentType === "LAYAWAY") {
      const parsed =
        layawayDownPaymentText == null
          ? null
          : parseCreditDownPayment(layawayDownPaymentText);
      const followsMinimum =
        parsed == null || Math.abs(parsed - previousMinimum) < 0.01;
      if (
        (termChanged && followsMinimum) ||
        (parsed != null &&
          (followsMinimum || parsed < layawayMinimum))
      ) {
        setLayawayDownPaymentText(layawayMinimum.toFixed(2));
      }
    }
  }

  const handleIdentityVerified = () => {
    setIdentityOk(true);
    setIdentityVerificationModalOpen(false);
    if (activeSaleId != null) {
      void queryClient.invalidateQueries({
        queryKey: ["resume-sale-draft", activeSaleId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["venta-detail", activeSaleId],
      });
    }
    setCashAmount(enganche.toFixed(2));
    setView("checkout");
  };

  const handleIdentityDialogClose = useCallback(() => {
    setIdentityVerificationModalOpen(false);
  }, []);
  const amountToPay =
    paymentType === "CREDIT"
      ? enganche
      : paymentType === "LAYAWAY"
        ? layawayEnganche
        : roundToCents(totalFinal);
  const change = cashChangeDue(
    amountToPay,
    cashAmtNum,
    cardAmtNum + extraCardAmtNum,
  );

  const PAYMENT_OPTIONS: {
    value: SalePaymentType;
    label: string;
  }[] = [
      { value: "CREDIT", label: "Crédito" },
      { value: "CASH", label: "Contado" },
      { value: "LAYAWAY", label: "Apartado" },
      { value: "MSI", label: "Tarjeta a MSI" },
    ];

  useEffect(() => {
    if (view !== "checkout" || paymentType !== "MSI") return;
    const msiCardAmount = roundToCents(totalFinal).toFixed(2);
    if (cardAmount !== msiCardAmount) {
      setCardAmount(msiCardAmount);
    }
    if (cashAmount !== "") {
      setCashAmount("");
    }
    if (extraCards.length > 0) {
      setExtraCards([]);
    }
  }, [
    view,
    paymentType,
    totalFinal,
    cardAmount,
    cashAmount,
    extraCards.length,
  ]);

  const discountInvalidateModal = (
    <ConfirmModal
      open={pendingDiscountMutation != null}
      loading={discountInvalidateLoading}
      onClose={() => {
        if (discountInvalidateLoading) return;
        setPendingDiscountMutation(null);
      }}
      onConfirm={handleConfirmDiscountInvalidation}
      type="warning"
      title="Se invalidará el descuento"
      description={
        pendingDiscountMutation?.kind === "cashierPaymentType"
          ? "Al cambiar el tipo de venta se invalidará el descuento especial aprobado y se recalcularán los precios. ¿Deseas continuar?"
          : "Si continúas, el descuento especial aprobado se invalidará. Tendrás que solicitar uno nuevo si lo necesitas."
      }
      confirmLabel="Continuar"
      cancelLabel="Cancelar"
    />
  );

  const economicRevisionModal = (
    <EconomicRevisionDialog
      open={revisionPreview != null}
      preview={revisionPreview}
      paymentType={paymentType}
      keepsSpecialDiscount={approvedDiscountRequest != null}
      productNameById={(productId) =>
        cart.find((item) => item.productId === productId)?.productName ??
        `Artículo ${productId}`
      }
      loading={acceptRevisionMutation.isPending}
      onClose={() => {
        if (acceptRevisionMutation.isPending) return;
        setRevisionPreview(null);
      }}
      onConfirm={() => {
        if (!revisionPreview) return;
        void executeSaleOperation(() =>
          acceptRevisionMutation.mutateAsync(revisionPreview),
        );
      }}
    />
  );

  const biometricCreditDialog = (
    <BiometricCreditRequiredDialog
      open={biometricRequiredModalOpen}
      onClose={() => setBiometricRequiredModalOpen(false)}
      onGoToProfile={() => {
        if (!selectedClient) return;
        setBiometricRequiredModalOpen(false);
        void router.push(`/clientes/${selectedClient.id}?enrollBiometrics=1`);
      }}
    />
  );

  const resumeIdReady =
    resumeSaleId !== null && !Number.isNaN(resumeSaleId);
  const waitingForResumeHydrate =
    resumeIdReady && hydratedSaleId !== resumeSaleId;
  if (resumeRoutePending || (waitingForResumeHydrate && !resumeSaleError)) {
    return <SaleBuilderResumeSkeleton onExit={onExit} />;
  }
  if (resumeIdReady && resumeSaleError) {
    return (
      <PageShell>
        <PageHeader>
          <Stack direction="row" alignItems="center" spacing={1} minWidth={0}>
            <InlineMobileMenuButton />
            <IconButton size="small" onClick={onExit} aria-label="Cerrar">
              <X size={18} />
            </IconButton>
            <Typography variant="h6" fontWeight={700} noWrap>
              Cotización
            </Typography>
          </Stack>
        </PageHeader>
        <Box px={3} py={2}>
          <Alert severity="error">No se pudo cargar la cotización.</Alert>
        </Box>
      </PageShell>
    );
  }

  if (view === "search") {
    return (
      <>
        <PageShell contained>
          <SearchHeader>
            <InlineMobileMenuButton />
            <IconButton
              onClick={() => setView("form")}
              aria-label="Cerrar"
              sx={{
                width: 44,
                height: 44,
                flexShrink: 0,
                bgcolor: "background.paper",
                border: "1px solid",
                borderColor: "divider",
                borderRadius: 1.5,
                "&:hover": { bgcolor: "action.hover" },
              }}
            >
              <X size={20} />
            </IconButton>
            <SearchInputWrap>
              <OutlinedInput
                autoFocus
                fullWidth
                placeholder="Buscar por código o nombre..."
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                startAdornment={
                  <InputAdornment position="start">
                    <Search size={16} color={theme.palette.text.secondary} />
                  </InputAdornment>
                }
                endAdornment={
                  !isCajeroMode ? (
                    <InputAdornment position="end" sx={{ mr: -1.5 }}>
                      <Button
                        color="primary"
                        startIcon={<ScanLine size={16} />}
                        onClick={() => setProductScannerOpen(true)}
                        aria-label="Escanear código de producto"
                        sx={{
                          minHeight: 28,
                          px: 1.75,
                          borderLeft: "1px solid",
                          borderColor: "divider",
                          borderRadius: 0,
                          fontWeight: 600,
                          textTransform: "none",
                          whiteSpace: "nowrap",
                        }}>
                        Escanear
                      </Button>
                    </InputAdornment>
                  ) : undefined
                }
                sx={{
                  height: 44,
                  bgcolor: "background.paper",
                  borderRadius: 1.5,
                  "& .MuiOutlinedInput-notchedOutline": {
                    borderColor: "divider",
                  },
                }}
              />
            </SearchInputWrap>
          </SearchHeader>

          <PageContent>
            <TableCrud<ProductSearchResult>
              fillHeight
              columns={[
                {
                  id: "imageUrl",
                  label: "",
                  type: "text",
                  size: "xs",
                  format: (value) => (
                    <Box
                      component="img"
                      src={(value as string | null) ?? "/placeholder-product.png"}
                      alt=""
                      sx={{
                        display: "block",
                        width: 40,
                        height: 40,
                        borderRadius: 1,
                        objectFit: "cover",
                        bgcolor: "action.hover",
                      }}
                    />
                  ),
                },
                {
                  id: "code",
                  label: "Código",
                  type: "text",
                  size: "xs",
                },
                {
                  id: "name",
                  label: "Nombre",
                  type: "text",
                  size: "xl",
                  truncate: true,
                },
                {
                  id: "finalPrice",
                  label: "Precio final",
                  type: "currency",
                  size: "md",
                  align: "right",
                  format: (value, row) => (
                    <Stack spacing={0.25} alignItems="flex-end">
                      <Typography
                        component="span"
                        variant="body2"
                        fontWeight={700}
                        color={
                          row.isDiscontinued
                            ? "error.main"
                            : "text.primary"
                        }
                      >
                        {formatCurrency(Number(value))}
                      </Typography>
                      {saleLifecycleChipLabel(row) && (
                        <Stack direction="row" spacing={0.5} alignItems="center">
                          <Box
                            component="span"
                            sx={{
                              width: 5,
                              height: 5,
                              borderRadius: "50%",
                              bgcolor: "error.main",
                            }}
                          />
                          <Typography
                            component="span"
                            variant="caption"
                            fontWeight={600}
                            color="error.main"
                            lineHeight={1.2}
                          >
                            {saleLifecycleChipLabel(row)}
                          </Typography>
                        </Stack>
                      )}
                    </Stack>
                  ),
                },
              ]}
              rows={productSearchData?.rows ?? []}
              loading={searchLoading}
              emptyMessage="No se encontraron artículos"
              rowKey="id"
              page={effectiveProductPage}
              rowsPerPage={productLimit}
              totalRows={productSearchData?.total ?? 0}
              onPageChange={setProductPage}
              onRowsPerPageChange={setProductLimit}
              onRowClick={handleSelectProduct}
            />
          </PageContent>
        </PageShell>
        <ProductCodeScannerDialog
          open={productScannerOpen}
          onClose={() => setProductScannerOpen(false)}
          onCodeScanned={handleProductCodeScanned}
        />
      </>
    );
  }

  if (view === "product-detail") {
    const totalQty = productSources.reduce((s, src) => s + src.quantity, 0);
    const lineQuote = extendUnitQuote(
      {
        originalPrice: productDetail?.originalPrice ?? 0,
        discountAmount: productDetail?.discountAmount ?? 0,
        finalPrice: productDetail?.finalPrice ?? 0,
      },
      totalQty,
    );

    return (
      <>
        <PageShell>
          <PageHeader>
            <Stack direction="row" alignItems="center" spacing={1} minWidth={0}>
              <InlineMobileMenuButton />
              <IconButton
                size="medium"
                onClick={() => {
                  setShowOtherBranches(false);
                  setView("search");
                }}
                aria-label="Volver"
              >
                <ArrowLeft size={20} />
              </IconButton>
              <Typography variant="subtitle1" fontWeight={600} noWrap>
                {productDetail?.name ?? "Cargando…"}
              </Typography>
            </Stack>
            <TouchButton
              variant="contained"
              disabled={totalQty === 0 || !productDetail}
              onClick={handleAddToCart}
            >
              Continuar
            </TouchButton>
          </PageHeader>

          {detailLoading || !productDetail ? (
            <Box sx={{ display: "flex", justifyContent: "center", pt: 8 }}>
              <CircularProgress />
            </Box>
          ) : (
            <ProductDetailLayout>
              <ProductGallery>
                <Paper
                  variant="outlined"
                  sx={{
                    width: "100%",
                    borderRadius: 2,
                    bgcolor: "background.paper",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    p: 3,
                    gap: 2,
                  }}
                >
                  <Box
                    sx={{
                      width: "100%",
                      height: 340,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Box
                      component="img"
                      src={
                        productDetail.images?.[selectedImageIndex]?.imageUrl ??
                        productDetail.imageUrl ??
                        "/placeholder-product.png"
                      }
                      alt={productDetail.name}
                      sx={{
                        maxWidth: "100%",
                        maxHeight: "100%",
                        objectFit: "contain",
                      }}
                    />
                  </Box>
                  {(productDetail.images?.length ?? 0) > 1 && (
                    <Box
                      sx={{
                        display: "flex",
                        gap: 1,
                        width: "100%",
                        overflowX: "auto",
                        pb: 0.5,
                      }}
                    >
                      {productDetail.images?.map((image, index) => (
                        <Box
                          key={image.imageUrl}
                          component="img"
                          src={image.imageUrl}
                          alt={`${productDetail.name} ${index + 1}`}
                          onClick={() => setSelectedImageIndex(index)}
                          sx={{
                            width: 56,
                            height: 56,
                            flexShrink: 0,
                            objectFit: "contain",
                            borderRadius: 1,
                            cursor: "pointer",
                            border: "2px solid",
                            borderColor:
                              index === selectedImageIndex
                                ? "primary.main"
                                : "divider",
                            p: 0.5,
                          }}
                        />
                      ))}
                    </Box>
                  )}
                </Paper>
              </ProductGallery>

              <ProductDetailPanel>
                <Paper
                  variant="outlined"
                  sx={{
                    width: "100%",
                    borderRadius: 2,
                    bgcolor: "background.paper",
                    p: { xs: 2.5, md: 4 },
                  }}
                >
                  <Typography variant="caption" color="text.secondary">
                    Código: {productDetail.sku}
                  </Typography>
                  <Typography variant="h5" fontWeight={700} mt={0.5} mb={0.25}>
                    {productDetail.name}
                  </Typography>
                  {saleLifecycleChipLabel(productDetail) && (
                    <Chip
                      size="small"
                      color="error"
                      label={saleLifecycleChipLabel(productDetail)}
                      sx={{ mt: 0.5, mb: 1 }}
                    />
                  )}
                  {productDetail.isDiscontinued && (
                    <Alert severity="warning" sx={{ mt: 1, mb: 1 }}>
                      {DISCONTINUED_SALE_WARNING}
                    </Alert>
                  )}
                  {productDetail.brandName && (
                    <Typography variant="body2" color="text.secondary" mb={2}>
                      {productDetail.brandName}
                    </Typography>
                  )}

                  <Stack
                    direction="row"
                    spacing={{ xs: 2, md: 4 }}
                    mb={3}
                    mt={1.5}
                    flexWrap="wrap"
                    useFlexGap
                  >
                    <Box minWidth={100}>
                      <Typography variant="caption" color="text.secondary">
                        Precio original
                      </Typography>
                      <Typography variant="h6" fontWeight={700}>
                        {formatCurrency(lineQuote.originalPrice)}
                      </Typography>
                    </Box>
                    <Box minWidth={100}>
                      <Typography variant="caption" color="text.secondary">
                        Descuento
                      </Typography>
                      <Typography variant="h6" fontWeight={700} color="error.main">
                        -{formatCurrency(lineQuote.discountAmount)}
                      </Typography>
                    </Box>
                    <Box minWidth={100}>
                      <Typography variant="caption" color="text.secondary">
                        Total
                      </Typography>
                      <Typography variant="h6" fontWeight={700}>
                        {formatCurrency(lineQuote.total)}
                      </Typography>
                    </Box>
                  </Stack>

                  <Typography variant="body2" fontWeight={600} mb={1.5}>
                    Selecciona el origen del artículo a entregar al cliente
                  </Typography>

                  {lockedBranch && lockedBranch.id !== currentBranchId && (
                    <Box
                      sx={{
                        bgcolor: "warning.50",
                        border: "1px solid",
                        borderColor: "warning.light",
                        borderRadius: 2,
                        px: 2,
                        py: 1.25,
                        mb: 2,
                      }}
                    >
                      <Typography variant="caption" color="warning.dark">
                        Este ticket ya tiene artículos de &quot;{lockedBranch.label}
                        &quot;. Solo puedes seguir agregando artículos de esa
                        sucursal. Para agregar de otra, primero quita los artículos
                        actuales del carrito.
                      </Typography>
                    </Box>
                  )}

                  {/* Orígenes principales: sucursal actual + bodega (existencia + por surtir) */}
                  <Stack spacing={1.5}>
                    {productSources
                      .filter(
                        (src) =>
                          src.sourceType === "warehouse" ||
                          src.branchId === currentBranchId,
                      )
                      .map((src) => {
                        const isWarehouse = src.sourceType === "warehouse";
                        const isCurrentBranch =
                          src.sourceType === "branch" &&
                          src.branchId === currentBranchId;

                        const sourceLabel = isCurrentBranch
                          ? `Ésta sucursal (${src.label})`
                          : "Bodega";

                        const SourceIcon = isCurrentBranch ? Store : Warehouse;

                        const branchLocked = isBranchSourceLocked(src);

                        return (
                          <InventorySourceCard
                            key={src.sourceKey}
                            sx={{ opacity: branchLocked ? 0.6 : 1 }}
                          >
                            <InventorySourceRow>
                              <InventorySourceMeta>
                                <Box
                                  sx={{
                                    color: "text.secondary",
                                    display: "flex",
                                    flexShrink: 0,
                                  }}
                                >
                                  <SourceIcon size={16} />
                                </Box>
                                <Typography
                                  variant="body2"
                                  sx={{ minWidth: 0, wordBreak: "break-word" }}
                                >
                                  {sourceLabel}
                                </Typography>
                              </InventorySourceMeta>

                              <InventorySourceActions>
                                {(isWarehouse || isCurrentBranch) && (
                                  <>
                                    <Stack spacing={0.25} flexShrink={0}>
                                      <Stack
                                        direction="row"
                                        alignItems="center"
                                        spacing={0.75}
                                      >
                                        <Truck
                                          size={13}
                                          color={theme.palette.text.disabled}
                                        />
                                        <Typography
                                          variant="caption"
                                          color="text.secondary"
                                          noWrap
                                        >
                                          En tránsito: {src.inTransit ?? 0}
                                        </Typography>
                                      </Stack>
                                      {src.estimatedArrival ? (
                                        <Typography
                                          variant="caption"
                                          color="text.secondary"
                                          noWrap
                                        >
                                          Llegada estimada:{" "}
                                          {formatDateOnly(
                                            src.estimatedArrival,
                                            "DD/MM/YYYY",
                                          )}
                                        </Typography>
                                      ) : null}
                                    </Stack>
                                    <Stack
                                      direction="row"
                                      alignItems="center"
                                      spacing={0.75}
                                      flexShrink={0}
                                    >
                                      <Package
                                        size={13}
                                        color={theme.palette.text.disabled}
                                      />
                                      <Typography
                                        variant="caption"
                                        color="text.secondary"
                                        noWrap
                                      >
                                        Existencia: {src.available}
                                      </Typography>
                                    </Stack>
                                  </>
                                )}
                                <Box sx={{ flexShrink: 0 }}>
                                  <NumberSpinner
                                    value={src.quantity}
                                    onChange={(val: number) =>
                                      handleQtyChange(
                                        src.sourceKey,
                                        val - src.quantity,
                                      )
                                    }
                                    min={0}
                                    max={sourceSellableMax(src)}
                                    disabled={branchLocked}
                                    size="medium"
                                    iconSize={14}
                                  />
                                </Box>
                              </InventorySourceActions>
                            </InventorySourceRow>
                            {branchLocked && lockedBranch && (
                              <Typography
                                variant="caption"
                                color="text.disabled"
                                display="block"
                                mt={0.75}
                              >
                                No disponible: ya tienes artículos de &quot;
                                {lockedBranch.label}&quot; en este ticket.
                              </Typography>
                            )}
                          </InventorySourceCard>
                        );
                      })}
                  </Stack>

                  {!showOtherBranches && productDetail?.hasOtherBranches && (
                    <Button
                      variant="text"
                      size="small"
                      onClick={() => setShowOtherBranches(true)}
                      sx={{ mt: 1.5, px: 1 }}
                    >
                      Consultar existencia en otras sucursales
                    </Button>
                  )}

                  {showOtherBranches && (
                    <>
                      <Typography variant="body2" fontWeight={600} mt={2} mb={1.5}>
                        Existencia en otras sucursales
                      </Typography>
                      <Stack spacing={1.5}>
                        {productSources
                          .filter(
                            (src) =>
                              src.sourceType === "branch" &&
                              src.branchId !== currentBranchId,
                          )
                          .map((src) => {
                            const branchLocked = isBranchSourceLocked(src);
                            return (
                              <InventorySourceCard
                                key={src.sourceKey}
                                sx={{ opacity: branchLocked ? 0.6 : 1 }}
                              >
                                <InventorySourceRow>
                                  <InventorySourceMeta>
                                    <Box
                                      sx={{
                                        color: "text.secondary",
                                        display: "flex",
                                        flexShrink: 0,
                                      }}
                                    >
                                      <Store size={16} />
                                    </Box>
                                    <Typography
                                      variant="body2"
                                      sx={{ minWidth: 0, wordBreak: "break-word" }}
                                    >
                                      {src.label}
                                    </Typography>
                                  </InventorySourceMeta>
                                  <InventorySourceActions>
                                    <Stack
                                      direction="row"
                                      alignItems="center"
                                      spacing={0.75}
                                      flexShrink={0}
                                    >
                                      <Package
                                        size={13}
                                        color={theme.palette.text.disabled}
                                      />
                                      <Typography
                                        variant="caption"
                                        color="text.secondary"
                                        noWrap
                                      >
                                        Existencia: {src.available}
                                      </Typography>
                                    </Stack>
                                    <Box sx={{ flexShrink: 0 }}>
                                      <NumberSpinner
                                        value={src.quantity}
                                        onChange={(val: number) =>
                                          handleQtyChange(
                                            src.sourceKey,
                                            val - src.quantity,
                                          )
                                        }
                                        min={0}
                                        max={src.available}
                                        disabled={branchLocked}
                                        size="medium"
                                        iconSize={14}
                                      />
                                    </Box>
                                  </InventorySourceActions>
                                </InventorySourceRow>
                                {branchLocked && lockedBranch && (
                                  <Typography
                                    variant="caption"
                                    color="text.disabled"
                                    display="block"
                                    mt={0.75}
                                  >
                                    No disponible: ya tienes artículos de &quot;
                                    {lockedBranch.label}&quot; en este ticket.
                                  </Typography>
                                )}
                              </InventorySourceCard>
                            );
                          })}
                      </Stack>
                    </>
                  )}
                </Paper>
              </ProductDetailPanel>
            </ProductDetailLayout>
          )}
        </PageShell>
        {discountInvalidateModal}
        {economicRevisionModal}
      </>
    );
  }

  const creditDownPaymentErrorText =
    paymentType === "CREDIT" &&
      creditDownPaymentText != null &&
      creditDownPaymentInvalid
      ? typedEnganche != null && typedEnganche > totalFinal + 0.001
        ? "El enganche no puede ser mayor al total de la venta"
        : `El enganche no puede ser menor al ${formatDownPaymentPercent(downPaymentRate)}% (${formatCurrency(minimumEnganche)})`
      : null;
  const creditDownPaymentShown =
    creditDownPaymentText ?? minimumEnganche.toFixed(2);
  const creditDownPaymentParsed = parseCreditDownPayment(
    creditDownPaymentShown,
  );
  const creditDownPaymentAtMinimum =
    creditDownPaymentParsed != null &&
    Math.abs(creditDownPaymentParsed - minimumEnganche) < 0.001;
  const creditDownPaymentShare =
    creditDownPaymentParsed != null &&
      totalFinal > 0 &&
      !creditDownPaymentAtMinimum
      ? `${Math.round((creditDownPaymentParsed / totalFinal) * 100)}%`
      : null;
  const creditLineShortageAlert = () =>
    creditLineExceeded && creditAvailable != null ? (
      <Alert severity="error">
        Línea de crédito insuficiente. Disponible:{" "}
        {formatCurrency(creditAvailable)}, Requerido:{" "}
        {formatCurrency(montoAFinanciar)}.
      </Alert>
    ) : null;
  const creditDownPaymentField =
    paymentType === "CREDIT" ? (
      <Stack spacing={0.5} py={1.25}>
        <DownPaymentField
          valueText={creditDownPaymentShown}
          onChange={(text) =>
            setCreditDownPaymentText(sanitizeCreditDownPaymentInput(text))
          }
          onCommit={() => {
            if (creditDownPaymentText == null) return;
            const parsed = parseCreditDownPayment(creditDownPaymentText);
            if (parsed == null) return;
            setCreditDownPaymentText(parsed.toFixed(2));
          }}
          onUseMinimum={() =>
            setCreditDownPaymentText(minimumEnganche.toFixed(2))
          }
          minimum={minimumEnganche}
          minimumPercentLabel="10%"
          sharePercentLabel={creditDownPaymentShare}
          errorText={creditDownPaymentErrorText}
          atMinimum={creditDownPaymentAtMinimum}
          ariaLabel="Enganche solicitado"
        />
        {creditLineShortageAlert()}
      </Stack>
    ) : null;

  const layawayDownPaymentShown =
    layawayDownPaymentText ?? layawayMinimum.toFixed(2);
  const layawayDownPaymentParsed = parseCreditDownPayment(
    layawayDownPaymentShown,
  );
  const layawayDownPaymentAtMinimum =
    layawayDownPaymentParsed != null &&
    Math.abs(layawayDownPaymentParsed - layawayMinimum) < 0.001;
  const layawayDownPaymentShare =
    layawayDownPaymentParsed != null &&
    totalFinal > 0 &&
    !layawayDownPaymentAtMinimum
      ? `${Math.round((layawayDownPaymentParsed / totalFinal) * 100)}%`
      : null;
  const layawayDownPaymentField =
    paymentType === "LAYAWAY" ? (
      <Stack spacing={0.5} py={1.25}>
        <DownPaymentField
          valueText={layawayDownPaymentShown}
          onChange={(text) =>
            setLayawayDownPaymentText(sanitizeCreditDownPaymentInput(text))
          }
          onCommit={() => {
            if (layawayDownPaymentText == null) return;
            const parsed = parseCreditDownPayment(layawayDownPaymentText);
            if (parsed == null) return;
            setLayawayDownPaymentText(parsed.toFixed(2));
          }}
          onUseMinimum={() =>
            setLayawayDownPaymentText(layawayMinimum.toFixed(2))
          }
          minimum={layawayMinimum}
          minimumPercentLabel={`${formatDownPaymentPercent(layawayDownPaymentRate)}%`}
          detail={
            layawayPromotionName ? `Promoción ${layawayPromotionName}` : null
          }
          sharePercentLabel={layawayDownPaymentShare}
          errorText={
            layawayDownPaymentInvalid
              ? layawayDownPaymentError(
                  totalFinal,
                  typedLayawayEnganche,
                  layawayPercent,
                )
              : null
          }
          atMinimum={layawayDownPaymentAtMinimum}
          ariaLabel="Enganche del apartado"
        />
      </Stack>
    ) : null;

  if (view === "checkout") {
    const canRegister =
      !saleOperationPending &&
      totalPaid >= amountToPay &&
      !exceedsCashLimit &&
      (paymentType !== "CREDIT" ||
        (identityOk && !creditDownPaymentInvalid && !creditLineExceeded)) &&
      (paymentType !== "LAYAWAY" || !layawayDownPaymentInvalid) &&
      (!isCardPayment ||
        (hasPaymentTerminals && selectedTerminal != null));

    return (
      <PageShell aria-busy={saleOperationPending}>
        <PageHeader>
          <Stack direction="row" alignItems="center" spacing={1}>
            <InlineMobileMenuButton />
            <IconButton
              size="medium"
              disabled={saleOperationPending}
              onClick={() => setView("form")}
              aria-label="Volver"
            >
              <X size={20} />
            </IconButton>
            <Typography variant="h6" fontWeight={700}>
              Confirmar venta
            </Typography>
          </Stack>
        </PageHeader>

        <CheckoutGrid>
          {showPendingSupplyAlert && (
            <PendingSupplyAlert sx={{ gridColumn: "1 / -1" }} />
          )}
          <Stack spacing={3}>
            <Paper variant="outlined" sx={{ borderRadius: 2, p: 2.5 }}>
              <Typography variant="subtitle1" fontWeight={700}>
                Confirmación de artículos
              </Typography>
              <Typography variant="body2" color="text.secondary" mb={2}>
                Confirma los artículos para este cliente
              </Typography>
              <Stack spacing={1.5}>
                {coverageCart.map((item) => (
                  <Box
                    key={item.productId}
                    sx={{
                      border: "1px solid",
                      borderColor: "divider",
                      borderRadius: 1.5,
                      p: 1.5,
                    }}
                  >
                    <Stack direction="row" alignItems="center" spacing={1.5}>
                      <Box
                        sx={{
                          width: 56,
                          height: 56,
                          flexShrink: 0,
                          borderRadius: 1,
                          overflow: "hidden",
                          bgcolor: "grey.100",
                        }}
                      >
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.productName}
                            style={{
                              width: "100%",
                              height: "100%",
                              objectFit: "cover",
                            }}
                          />
                        ) : (
                          <Box
                            sx={{
                              width: "100%",
                              height: "100%",
                              bgcolor: "grey.200",
                            }}
                          />
                        )}
                      </Box>
                      <Box flex={1} minWidth={0}>
                        <Typography variant="caption" color="text.secondary">
                          Código: {item.sku}
                        </Typography>
                        <Typography variant="body2" fontWeight={600} noWrap>
                          {item.productName}
                        </Typography>
                        {item.brandName && (
                          <Typography variant="caption" color="text.secondary">
                            {item.brandName}
                          </Typography>
                        )}
                        {saleLifecycleChipLabel(item) && (
                          <Chip
                            size="small"
                            color="error"
                            label={saleLifecycleChipLabel(item)}
                            sx={{ mt: 0.5, height: 20 }}
                          />
                        )}
                      </Box>
                      <Stack
                        direction="row"
                        alignItems="flex-start"
                        spacing={3}
                        flexShrink={0}
                      >
                        <Box textAlign="right">
                          <Typography variant="caption" color="text.secondary">
                            Cantidad
                          </Typography>
                          <Typography variant="body2" fontWeight={600}>
                            {item.quantity}
                          </Typography>
                        </Box>
                        <Box textAlign="right">
                          <Typography variant="caption" color="text.secondary">
                            Precio original
                          </Typography>
                          <Typography variant="body2" fontWeight={600}>
                            {formatCurrency(item.originalPrice)}
                          </Typography>
                        </Box>
                        {(item.discountAmount > 0 ||
                          (specialDiscount.bySaleItemId[item.saleItemId ?? -1] ??
                            0) > 0) && (
                          <Box textAlign="right">
                            <Stack spacing={0.75} alignItems="flex-end">
                              {item.discountAmount > 0 && (
                                <Box>
                                  <Typography
                                    variant="caption"
                                    color="text.secondary"
                                  >
                                    {(specialDiscount.bySaleItemId[
                                      item.saleItemId ?? -1
                                    ] ?? 0) > 0
                                      ? "Promoción"
                                      : "Descuento"}
                                  </Typography>
                                  <Typography
                                    variant="body2"
                                    fontWeight={600}
                                    color="error.main"
                                  >
                                    -{formatCurrency(item.discountAmount)}
                                  </Typography>
                                </Box>
                              )}
                              {(specialDiscount.bySaleItemId[
                                item.saleItemId ?? -1
                              ] ?? 0) > 0 && (
                                <Box>
                                  <Typography
                                    variant="caption"
                                    color="text.secondary"
                                  >
                                    Descuento especial
                                  </Typography>
                                  <Typography
                                    variant="body2"
                                    fontWeight={600}
                                    color="error.main"
                                  >
                                    -
                                    {formatCurrency(
                                      specialDiscount.bySaleItemId[
                                        item.saleItemId ?? -1
                                      ] ?? 0,
                                    )}
                                  </Typography>
                                </Box>
                              )}
                            </Stack>
                          </Box>
                        )}
                        <Box textAlign="right">
                          <Typography variant="caption" color="text.secondary">
                            Total
                          </Typography>
                          <Typography variant="body2" fontWeight={600}>
                            {formatCurrency(
                              lineTotal(item) -
                                (specialDiscount.bySaleItemId[
                                  item.saleItemId ?? -1
                                ] ?? 0),
                            )}
                          </Typography>
                        </Box>
                      </Stack>
                    </Stack>
                    {item.backorderedQuantity > 0 && (
                      <BackorderChip
                        backorderedQuantity={item.backorderedQuantity}
                        quantity={item.quantity}
                        sx={{ mt: 1 }}
                      />
                    )}
                  </Box>
                ))}
              </Stack>
            </Paper>

            <Paper variant="outlined" sx={{ borderRadius: 2, p: 2.5 }}>
              <Typography variant="subtitle1" fontWeight={700}>
                Facturación
              </Typography>
              <Typography variant="body2" color="text.secondary" mb={2}>
                Selecciona los datos de facturación del cliente
              </Typography>
              <Stack
                direction="row"
                alignItems="center"
                spacing={1}
                mb={wantsInvoice ? 2 : 0}
              >
                <Switch
                  checked={wantsInvoice}
                  onChange={(e) => {
                    setWantsInvoice(e.target.checked);
                    if (e.target.checked && !billingConfirmed) {
                      billing.reset();
                      setUseClientBillingData(false);
                      setBillingModalOpen(true);
                    }
                  }}
                  size="small"
                />
                <Typography variant="body2">
                  {wantsInvoice ? "Si desea facturar" : "No desea facturar"}
                </Typography>
              </Stack>
              {wantsInvoice && billingConfirmed && (
                <Box
                  sx={{
                    border: "1px solid",
                    borderColor: "divider",
                    borderRadius: 1.5,
                    p: 2,
                    position: "relative",
                  }}
                >
                  <IconButton
                    size="small"
                    sx={{ position: "absolute", top: 8, right: 8 }}
                    onClick={() => setBillingModalOpen(true)}
                  >
                    <Pencil size={14} />
                  </IconButton>
                  <Typography variant="body2" fontWeight={600} mb={0.25}>
                    {billing.values.businessName}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" mb={0.25}>
                    {billing.values.rfc}
                  </Typography>
                  <Stack
                    direction="row"
                    alignItems="center"
                    spacing={1}
                    mb={0.25}
                  >
                    <Typography variant="body2" color="text.secondary">
                      {formatStreetAddressLine({
                        street: billing.values.fiscalStreet,
                        externalNumber: billing.values.fiscalExternalNumber,
                      })}
                    </Typography>
                    <Box
                      sx={{ width: "1px", height: 14, bgcolor: "divider" }}
                    />
                    <Typography variant="body2" color="text.secondary">
                      CP. {billing.values.fiscalPostalCode}
                    </Typography>
                  </Stack>
                  {billing.values.sendInvoiceByEmail &&
                    billing.values.invoiceEmail && (
                      <Typography
                        variant="body2"
                        sx={{ color: "primary.main" }}
                      >
                        {billing.values.invoiceEmail}
                      </Typography>
                    )}
                </Box>
              )}
            </Paper>
          </Stack>

          <Stack spacing={2}>
            <Paper variant="outlined" sx={{ borderRadius: 2, p: 2.5 }}>
              <Stack spacing={1}>
                <Stack direction="row" justifyContent="space-between">
                  <Typography variant="body2" color="text.secondary">
                    Subtotal
                  </Typography>
                  <Typography variant="body2">
                    {formatCurrency(subtotalOriginal)}
                  </Typography>
                </Stack>
                {totalDiscounts > 0 && (
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="body2" color="text.secondary">
                      Descuentos
                    </Typography>
                    <Typography variant="body2" color="error.main">
                      -{formatCurrency(totalDiscounts)}
                    </Typography>
                  </Stack>
                )}
                {specialDiscountAmount > 0 && (
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="body2" color="text.secondary">
                      Descuento especial aprobado
                    </Typography>
                    <Typography variant="body2" color="error.main">
                      -{formatCurrency(specialDiscountAmount)}
                    </Typography>
                  </Stack>
                )}
                {showShippingInSummary && (
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="body2" color="text.secondary">
                      {shippingSummaryLabel}
                    </Typography>
                    <Typography variant="body2">
                      {shippingSummaryValue}
                    </Typography>
                  </Stack>
                )}
                <Stack direction="row" justifyContent="space-between">
                  <Typography variant="body2" color="text.secondary">
                    Total
                  </Typography>
                  <Typography variant="body2">
                    {formatCurrency(totalFinal)}
                  </Typography>
                </Stack>

                {paymentType === "CREDIT" && (
                  <>
                    <Box
                      sx={{
                        mt: 1,
                        p: 1.75,
                        borderRadius: 2,
                        bgcolor: "background.lowerGray",
                        border: "1px solid",
                        borderColor: "divider",
                      }}
                    >
                      <Stack spacing={1.25}>
                        <Stack
                          direction="row"
                          alignItems="center"
                          justifyContent="space-between"
                          gap={1}
                        >
                          <Stack
                            direction="row"
                            alignItems="center"
                            spacing={0.75}
                          >
                            <Box
                              sx={{
                                display: "flex",
                                color: "primary.main",
                              }}
                            >
                              <Sparkles size={16} />
                            </Box>
                            <Typography variant="subtitle2" fontWeight={700}>
                              Folypuntos
                            </Typography>
                          </Stack>
                          {loyaltyLoading ? (
                            <Skeleton
                              variant="rounded"
                              width={88}
                              height={24}
                            />
                          ) : (
                            <Chip
                              size="small"
                              label={`${loyaltyAvailable.toLocaleString("es-MX")} pts`}
                              sx={{
                                height: 24,
                                fontWeight: 600,
                                bgcolor: "background.paper",
                              }}
                            />
                          )}
                        </Stack>

                        <Typography variant="caption" color="text.secondary">
                          1 Folypunto = $1.00 · saldo{" "}
                          {formatCurrency(loyaltyAvailable)}
                        </Typography>

                        {loyaltyLoading ? (
                          <Skeleton
                            variant="rounded"
                            height={40}
                            sx={{ borderRadius: 1.5 }}
                          />
                        ) : maxLoyaltyRedeem > 0 ? (
                          <Stack
                            direction="row"
                            alignItems="center"
                            justifyContent="space-between"
                            gap={1.5}
                          >
                            <Box minWidth={0}>
                              <Typography variant="body2" fontWeight={600}>
                                Usar en esta venta
                              </Typography>
                              {loyaltyPointsUsed < maxLoyaltyRedeem && (
                                <Button
                                  size="small"
                                  variant="text"
                                  onClick={() =>
                                    setLoyaltyPointsToRedeem(maxLoyaltyRedeem)
                                  }
                                  sx={{
                                    minWidth: 0,
                                    px: 0,
                                    mt: -0.25,
                                    textTransform: "none",
                                    fontSize: "0.75rem",
                                  }}
                                >
                                  Usar todo
                                </Button>
                              )}
                            </Box>
                            <Stack alignItems="flex-end" spacing={0.25}>
                              <NumberSpinner
                                value={loyaltyPointsUsed}
                                min={0}
                                max={maxLoyaltyRedeem}
                                onChange={setLoyaltyPointsToRedeem}
                                inputWidth={56}
                              />
                              <Typography
                                variant="caption"
                                color="text.secondary"
                              >
                                {formatCurrency(loyaltyPointsUsed)}
                              </Typography>
                            </Stack>
                          </Stack>
                        ) : (
                          <Typography variant="caption" color="text.secondary">
                            Este cliente no tiene Folypuntos para canjear.
                          </Typography>
                        )}

                        {loyaltyPointsUsed > 0 && (
                          <Stack
                            direction="row"
                            justifyContent="space-between"
                          >
                            <Typography
                              variant="body2"
                              color="text.secondary"
                            >
                              Descuento aplicado
                            </Typography>
                            <Typography
                              variant="body2"
                              color="error.main"
                              fontWeight={600}
                            >
                              −{formatCurrency(loyaltyPointsUsed)}
                            </Typography>
                          </Stack>
                        )}

                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                          sx={{
                            pt: 1,
                            borderTop: "1px dashed",
                            borderColor: "divider",
                          }}
                        >
                          <Box minWidth={0}>
                            <Typography variant="body2" fontWeight={600}>
                              Al liquidar
                            </Typography>
                            <Typography
                              variant="caption"
                              color="text.secondary"
                            >
                              Se acreditan al pagar el crédito
                            </Typography>
                          </Box>
                          <Typography
                            variant="body2"
                            fontWeight={700}
                            color="success.dark"
                          >
                            +{loyaltyPointsToEarn.toLocaleString("es-MX")} pts
                          </Typography>
                        </Stack>
                      </Stack>
                    </Box>
                    {creditDownPaymentField}
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      mt={1}
                    >
                      <Typography variant="h6" fontWeight={700}>
                        Monto a financiar
                      </Typography>
                      <Typography variant="h6" fontWeight={700}>
                        {formatCurrency(montoAFinanciar)}
                      </Typography>
                    </Stack>
                    <Stack
                      direction="row"
                      alignItems="center"
                      justifyContent="space-between"
                      gap={1}
                    >
                      <Select
                        size="small"
                        value={selectedTermMonths}
                        onChange={(e) =>
                          setSelectedTermMonths(Number(e.target.value))
                        }
                        sx={{ minWidth: 110, ...saleInputSx }}
                      >
                        {allowedTermMonths.map((months) => (
                          <MenuItem key={months} value={months}>
                            {months} meses
                          </MenuItem>
                        ))}
                      </Select>
                      <Typography variant="body2" fontWeight={600}>
                        {formatCurrency(
                          creditInstallmentAmount(
                            montoAFinanciar,
                            selectedTermMonths,
                          ),
                        )}
                      </Typography>
                    </Stack>
                  </>
                )}
                {paymentType === "LAYAWAY" && activeLayawayTerm && (
                  <>
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      mt={1}
                    >
                      <Typography variant="h6" fontWeight={700}>
                        Fecha límite:
                      </Typography>
                      <Typography variant="h6" fontWeight={700}>
                        {dayjs()
                          .add(activeLayawayTerm.days, "day")
                          .format("D [de] MMMM")}
                      </Typography>
                    </Stack>
                    {layawayDownPaymentField}
                    <Select
                      size="small"
                      value={activeLayawayTerm.id}
                      disabled={layawayTermMutation.isPending}
                      onChange={(e) =>
                        handleLayawayTermChange(Number(e.target.value))
                      }
                      sx={{ minWidth: 140, ...saleInputSx }}
                    >
                      {visibleLayawayTerms.map((term) => (
                        <MenuItem key={term.id} value={term.id}>
                          {term.name}
                        </MenuItem>
                      ))}
                    </Select>
                  </>
                )}
              </Stack>
            </Paper>

            <SaleCheckoutPaymentPanel
              cashAmount={cashAmount}
              cardAmount={cardAmount}
              onCashAmountChange={setCashAmount}
              onCardAmountChange={setCardAmount}
              extraCards={extraCards}
              onExtraCardsChange={setExtraCards}
              isCardPayment={isCardPayment}
              exceedsCashLimit={exceedsCashLimit}
              cashLimitErrorMessage={MAX_CASH_SALE_PAYMENT_MESSAGE}
              selectedTerminal={selectedTerminal}
              onTerminalChange={setSelectedTerminal}
              terminals={paymentTerminals}
              terminalsLoading={paymentTerminalsLoading}
              cardPaymentDisabled={
                paymentTerminalsLoading || !hasPaymentTerminals
              }
              showNoTerminalsWarning={
                !paymentTerminalsLoading && !hasPaymentTerminals
              }
              restrictedCardOnly={paymentType === "MSI"}
              showChange={paymentType !== "MSI"}
              change={change}
              canRegister={canRegister}
              isPending={saleOperationPending}
              amountToPay={amountToPay}
              onRegister={() => {
                if (showCheckoutDeliveryDateField && !checkoutDeliveryDate) {
                  setDeliveryDateWarningOpen(true);
                } else {
                  void executeSaleOperation(() => cobrarMutation.mutateAsync());
                }
              }}
            />
          </Stack>
        </CheckoutGrid>

        <ConfirmModal
          open={deliveryDateWarningOpen}
          onClose={() => {
            openDeliveryPickerAfterWarningRef.current = false;
            setDeliveryDateWarningOpen(false);
          }}
          onCancel={() => {
            openDeliveryPickerAfterWarningRef.current = true;
            setDeliveryDateWarningOpen(false);
          }}
          onConfirm={() => {
            openDeliveryPickerAfterWarningRef.current = false;
            setDeliveryDateWarningOpen(false);
            void executeSaleOperation(() => cobrarMutation.mutateAsync());
          }}
          onExited={() => {
            if (!openDeliveryPickerAfterWarningRef.current) return;
            openDeliveryPickerAfterWarningRef.current = false;
            setCheckoutDeliveryDateModalOpen(true);
          }}
          type="warning"
          title="¿Continuar sin asignar fecha de entrega?"
          description="No has asignado una fecha de entrega. Podrás asignarla después desde el detalle de la venta, pero se recomienda confirmarla con el cliente antes de cobrar."
          confirmLabel="Continuar sin fecha"
          cancelLabel="Asignar fecha"
        />

        <DeliveryDatePicker
          open={checkoutDeliveryDateModalOpen}
          onClose={() => setCheckoutDeliveryDateModalOpen(false)}
          branchId={currentBranchId ?? undefined}
          shippingZoneId={
            deliveryType === "delivery"
              ? shippingQuote?.zoneId ??
                (shippingQuoteLoading || !shippingQuote ? undefined : null)
              : undefined
          }
          value={checkoutDeliveryDate}
          onConfirm={(date) => {
            setCheckoutDeliveryDate(date);
            setCheckoutDeliveryDateModalOpen(false);
          }}
        />

        <SideModal
          open={billingModalOpen}
          onClose={() => setBillingModalOpen(false)}
          title="Agregar datos de facturación"
          maxWidth="lg"
        >
          <Stack spacing={3}>
            <BillingFieldsForm
              values={billing.values}
              onChange={billing.setValue}
              whatsappFallbackNumber={selectedClient?.phoneNumber ?? undefined}
              lockedFields={
                useClientBillingData
                  ? {
                    businessName: true,
                    rfc: true,
                    fiscalStreet: true,
                    fiscalExternalNumber: true,
                  }
                  : undefined
              }
              beforeFields={
                selectedClient ? (
                  <FormControlLabel
                    control={
                      <Switch
                        checked={useClientBillingData}
                        onChange={(e) =>
                          handleUseClientBillingDataToggle(e.target.checked)
                        }
                      />
                    }
                    label="Usar los mismos datos del cliente"
                  />
                ) : undefined
              }
            />

            <Button
              variant="contained"
              sx={{ textTransform: "none", alignSelf: "flex-start" }}
              onClick={() => {
                setBillingConfirmed(true);
                setBillingModalOpen(false);
              }}
            >
              Guardar
            </Button>
          </Stack>
        </SideModal>
        {discountInvalidateModal}
        {economicRevisionModal}
        {biometricCreditDialog}
      </PageShell>
    );
  }

  return (
    <PageShell aria-busy={saleOperationPending}>
      <SaleBuilderHeader
        title={
          isCajeroMode && activeSaleFolio
            ? `Cobro ${activeSaleFolio}`
            : resumeSaleId !== null && activeSaleFolio
              ? `Cotización ${activeSaleFolio}`
              : "Nueva venta"
        }
        onExit={onExit}
        isCajeroMode={isCajeroMode}
        canProceed={canProceed}
        showDiscountButton={resumeSaleId !== null}
        discountDisabled={
          resumeSaleData == null ||
          (resumeSaleData.discountRequest != null &&
            resumeSaleData.discountRequest.status !== "INVALIDATED")
        }
        operationPending={saleOperationPending}
        savePending={guardarCotizacionMutation.isPending}
        saveDisabled={cart.length === 0 || (branchUnresolved && activeSaleId === null)}
        registerPending={registerSaleMutation.isPending}
        saveLabel={
          resumeSaleId !== null ? "Actualizar cotización" : "Guardar cotización"
        }
        onSave={() =>
          void executeSaleOperation(() =>
            guardarCotizacionMutation.mutateAsync(),
          )
        }
        onDiscount={() => {
          if (
            resumeSaleData != null &&
            quoteCartMatchesSaved(cart, resumeSaleData.items)
          ) {
            setDiscountRequestModalOpen(true);
            return;
          }
          snackbar.showWarning(
            "Actualiza la cotización para solicitar el descuento con las piezas actuales.",
          );
        }}
        onRegisterSale={() =>
          void executeSaleOperation(() => registerSaleMutation.mutateAsync())
        }
        creditLineExceeded={
          creditLineExceeded ||
          creditDownPaymentInvalid ||
          layawayDownPaymentInvalid
        }
        proceedLabel={
          paymentType === "CREDIT" && !identityOk
            ? "Validar identidad"
            : "Proceder al cobro"
        }
        onProceedToCheckout={() => {
          // Mismo criterio que syncPickupReceiver: solo se valida lo que
          // cambió, para no exigir el celular enmascarado de un tercero ya guardado.
          if (
            isCajeroMode &&
            deliveryType === "pickup" &&
            pickupReceiverKey(pickupReceiver) !== lastSyncedReceiverKey
          ) {
            const receiverError = getPickupReceiverError(pickupReceiver);
            if (receiverError) {
              setPickupReceiverErrorsVisible(true);
              snackbar.showWarning(receiverError);
              return;
            }
          }
          if (paymentType === "CREDIT" && !identityOk) {
            if (selectedClient?.biometricsPending) {
              setMissingBiometricsAuthOpen(true);
            } else {
              setIdentityVerificationModalOpen(true);
            }
          } else {
            if (paymentType === "LAYAWAY" && cashAmount.trim() === "") {
              setCashAmount(layawayEnganche.toFixed(2));
            }
            if (paymentType === "MSI") {
              setCashAmount("");
              setCardAmount(roundToCents(totalFinal).toFixed(2));
              setExtraCards([]);
            }
            setView("checkout");
          }
        }}
      />

      <MainGrid>
        {showPendingSupplyAlert && (
          <PendingSupplyAlert sx={{ gridColumn: "1 / -1" }} />
        )}
        <Stack spacing={2}>
          {branchUnresolved && (
            <Alert severity="warning">
              No se pudo determinar tu sucursal.
            </Alert>
          )}
          {isCajeroMode && paymentType === "CREDIT" && !identityOk && (
            <Alert severity="info">
              Valida la identidad del titular del crédito antes de cobrar el
              enganche.
            </Alert>
          )}
          {resumeSaleData?.discountRequest != null && (
            <DiscountRequestStatusBanner
              motivo={formatSaleDiscountRequestReason(
                resumeSaleData.discountRequest,
              )}
              estado={getDiscountRequestStatusLabel(
                resumeSaleData.discountRequest.status,
              )}
              status={resumeSaleData.discountRequest.status}
              warning={
                resumeSaleData.discountRequest.status === "APPROVED"
                  ? "Cualquier cambio en artículos, cantidades o tipo de venta invalidará este descuento."
                  : undefined
              }
            />
          )}
          <Card>
            <Stack
              direction="row"
              alignItems="flex-start"
              justifyContent="space-between"
              spacing={1.5}
              flexWrap="wrap"
              useFlexGap
            >
              <Box minWidth={0} flex="1 1 160px">
                <Typography variant="subtitle1" fontWeight={700}>
                  Artículos
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Agrega los artículos para este cliente.
                </Typography>
              </Box>
              {!isCajeroMode && (
                <Stack
                  direction="row"
                  spacing={1}
                  flexShrink={0}
                  sx={{ "& .MuiButton-root": { flexShrink: 0 } }}
                >
                  <TouchButton
                    variant="option"
                    color="inherit"
                    startIcon={<ScanLine size={16} />}
                    onClick={() => setProductScannerOpen(true)}
                  >
                    Escanear artículos
                  </TouchButton>
                  <TouchButton
                    variant="option"
                    color="inherit"
                    startIcon={<Search size={16} />}
                    onClick={() => setView("search")}
                  >
                    Buscar
                  </TouchButton>
                </Stack>
              )}
            </Stack>

            {discontinuedNotice && (
              <Alert
                severity="warning"
                sx={{ mt: 2 }}
                onClose={() => setDiscontinuedNotice(false)}
              >
                {DISCONTINUED_SALE_WARNING}
              </Alert>
            )}

            {cart.length === 0 ? (
              <EmptyCartBox>
                <Typography variant="body2" color="text.disabled">
                  No tienes artículos agregados a esta venta
                </Typography>
              </EmptyCartBox>
            ) : (
              <>
                <Stack spacing={1.5}>
                  {coverageCart.map((item) => (
                    <SaleCartItemRow
                      key={item.productId}
                      item={item}
                      isLayaway={paymentType === "LAYAWAY"}
                      isCajeroMode={isCajeroMode}
                      specialDiscountAmount={
                        specialDiscount.bySaleItemId[item.saleItemId ?? -1] ?? 0
                      }
                      currentBranchId={currentBranchId}
                      qtyMax={qtyMaxForCartItem(
                        item,
                        hydratedLiveSources,
                        coverageBranchId,
                      )}
                      onRemove={handleRemoveFromCart}
                      onQtyChange={handleCartQtyChange}
                      onPromotionChange={handleCartPromotionChange}
                    />
                  ))}
                </Stack>

                <Box mt={2}>
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    py={1.25}
                  >
                    <Typography variant="body2" color="text.secondary">
                      Subtotal
                    </Typography>
                    <Typography variant="body2" fontWeight={500}>
                      {formatCurrency(subtotalOriginal)}
                    </Typography>
                  </Stack>

                  {totalDiscounts > 0 && (
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      py={1.25}
                    >
                      <Typography variant="body2" color="text.secondary">
                        Descuentos
                      </Typography>
                      <Typography
                        variant="body2"
                        fontWeight={500}
                        color="error.main"
                      >
                        -{formatCurrency(totalDiscounts)}
                      </Typography>
                    </Stack>
                  )}

                  {specialDiscountAmount > 0 && (
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      py={1.25}
                    >
                      <Typography variant="body2" color="text.secondary">
                        Descuento especial aprobado
                      </Typography>
                      <Typography
                        variant="body2"
                        fontWeight={500}
                        color="error.main"
                      >
                        -{formatCurrency(specialDiscountAmount)}
                      </Typography>
                    </Stack>
                  )}

                  {showShippingInSummary && (
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      py={1.25}
                    >
                      <Typography variant="body2" color="text.secondary">
                        {shippingSummaryLabel}
                      </Typography>
                      <Typography variant="body2" fontWeight={500}>
                        {shippingSummaryValue}
                      </Typography>
                    </Stack>
                  )}

                  <TotalBar>
                    <Typography variant="body2" fontWeight={600}>
                      Total
                    </Typography>
                    <Typography variant="body2" fontWeight={700}>
                      {formatCurrency(totalFinal)}
                    </Typography>
                  </TotalBar>

                  {paymentType === "CREDIT" && (
                    <>
                      {creditDownPaymentField}
                      <Stack
                        direction="row"
                        justifyContent="space-between"
                        alignItems="center"
                        py={1.25}
                      >
                        <Typography variant="body2" fontWeight={700}>
                          Monto a financiar
                        </Typography>
                        <Typography variant="body2" fontWeight={700}>
                          {formatCurrency(montoAFinanciar)}
                        </Typography>
                      </Stack>
                    </>
                  )}

                  {paymentType === "LAYAWAY" && (
                    <>
                      {layawayDownPaymentField}
                      <Box
                        sx={{
                          bgcolor: "grey.100",
                          borderRadius: 1,
                          px: 1.5,
                          py: 1.5,
                          mt: 1,
                        }}
                      >
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                          mb={1.5}
                        >
                          <Typography variant="body2" fontWeight={600}>
                            Total a liquidar
                          </Typography>
                          <Typography variant="h6" fontWeight={700}>
                            {formatCurrency(layawayRemaining)}
                          </Typography>
                        </Stack>

                        <Typography
                          variant="caption"
                          color="text.secondary"
                          display="block"
                          mb={1}
                        >
                          Plazo disponible:
                        </Typography>

                        <TermPillsRow>
                          {visibleLayawayTerms.map((term) => (
                            <TermPill
                              key={term.id}
                              active={selectedLayawayTermId === term.id}
                              disabled={layawayTermMutation.isPending}
                              onClick={() => handleLayawayTermChange(term.id)}
                            >
                              {term.name}
                            </TermPill>
                          ))}
                        </TermPillsRow>
                      </Box>
                    </>
                  )}
                </Box>
              </>
            )}
          </Card>
        </Stack>

        <StickySidebar>
          <SidebarCard>
            <Typography variant="subtitle2" fontWeight={700} mb={1.5}>
              Tipo de venta
            </Typography>
            <PaymentTypeRow>
              {PAYMENT_OPTIONS.map((opt) => (
                <Box
                  key={opt.value}
                  sx={{ flex: "1 1 140px", minWidth: 0, display: "flex" }}
                >
                  <PaymentTypeButton
                    active={paymentType === opt.value}
                    disabled={
                      purchaseTypeMutation.isPending ||
                      layawayTermMutation.isPending ||
                      (isMorosoClient &&
                        opt.value !== "CASH" &&
                        opt.value !== "MSI")
                    }
                    onClick={() => handlePaymentTypeChange(opt.value)}
                    sx={{ width: "100%" }}
                  >
                    {opt.label}
                  </PaymentTypeButton>
                </Box>
              ))}
            </PaymentTypeRow>
          </SidebarCard>

          <SidebarCard>
            {selectedClient ? (
              <>
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  mb={1.5}
                >
                  <Typography variant="subtitle2" fontWeight={700}>
                    Cliente
                  </Typography>
                  <Button
                    size="small"
                    variant="text"
                    disabled={isCajeroMode}
                    sx={{
                      ...CHANGE_LINK_SX,
                      fontSize: "0.875rem",
                    }}
                    onClick={() => {
                      setClientModalOpen(true);
                      setClientModalSearch("");
                    }}
                  >
                    Cambiar
                  </Button>
                </Stack>

                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  spacing={1}
                  mb={0.5}
                >
                  <Typography
                    variant="body2"
                    fontWeight={600}
                    title={selectedClient.fullName}
                    sx={{
                      flex: 1,
                      minWidth: 0,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {selectedClient.fullName}
                  </Typography>
                  <Chip
                    label={
                      selectedClient.creditStatus === "MOROSO"
                        ? "Moroso"
                        : selectedClient.creditStatus === "ACTIVE"
                          ? "Con crédito"
                          : "Sin crédito"
                    }
                    size="small"
                    color={
                      selectedClient.creditStatus === "MOROSO"
                        ? "error"
                        : selectedClient.creditStatus === "ACTIVE"
                          ? "success"
                          : "default"
                    }
                    sx={{
                      fontWeight: 600,
                      fontSize: "0.7rem",
                      flexShrink: 0,
                    }}
                  />
                </Stack>

                {selectedClient.phoneNumber && (
                  <Typography variant="body2" color="text.secondary" mb={0.25}>
                    {selectedClient.phoneNumber}
                  </Typography>
                )}
                {selectedClient.email && (
                  <Typography variant="body2" color="text.secondary" mb={1.5}>
                    {selectedClient.email}
                  </Typography>
                )}

                {isMorosoClient && (
                  <Box
                    sx={{
                      bgcolor: theme.palette.app.chip.variants.error.background,
                      border: "1px solid",
                      borderColor: "error.main",
                      borderRadius: 1,
                      px: 1.5,
                      py: 1,
                    }}
                  >
                    <Typography
                      variant="caption"
                      color="error.main"
                      fontWeight={600}
                    >
                      Este cliente está en mora y solo puede realizar compras
                      de contado o tarjeta a MSI.
                    </Typography>
                  </Box>
                )}

                {paymentType === "CREDIT" &&
                  selectedClient.creditStatus == null && (
                    <Button
                      fullWidth
                      variant="outlined"
                      size="small"
                      startIcon={<CreditCard size={16} />}
                      sx={{
                        justifyContent: "flex-start",
                        mt: 1.5,
                        minHeight: 44,
                        height: 44,
                        maxHeight: 44,
                        px: 1.5,
                      }}
                      onClick={() => setCreditIntakeModalOpen(true)}
                    >
                      Solicitar crédito para este cliente
                    </Button>
                  )}
              </>
            ) : (
              <>
                <Typography variant="subtitle2" fontWeight={700} mb={0.5}>
                  Cliente
                </Typography>
                <Typography variant="body2" color="text.secondary" mb={1.5}>
                  Agrega los artículos para este cliente.
                </Typography>

                <OutlinedInput
                  fullWidth
                  size="small"
                  placeholder="Buscar cliente"
                  value={clientSearch}
                  onClick={() => {
                    setClientModalOpen(true);
                    setClientModalSearch("");
                  }}
                  startAdornment={
                    <InputAdornment position="start">
                      <Search size={16} />
                    </InputAdornment>
                  }
                  sx={{ mb: 1.5, cursor: "pointer", ...saleInputSx }}
                />

                {(paymentType === "CASH" ||
                  paymentType === "LAYAWAY" ||
                  paymentType === "MSI") && (
                  <Button
                    fullWidth
                    variant="outlined"
                    size="small"
                    startIcon={<Plus size={16} />}
                    sx={{
                      justifyContent: "flex-start",
                      minHeight: 44,
                      height: 44,
                      maxHeight: 44,
                      px: 1.5,
                    }}
                    onClick={() => setCreateClientModalOpen(true)}
                  >
                    Registrar nuevo cliente
                  </Button>
                )}
              </>
            )}
          </SidebarCard>

          {selectedClient && (
            <SidebarCard>
              <Typography variant="subtitle2" fontWeight={700} mb={1.5}>
                Entrega
              </Typography>

              {isCajeroMode ? (
                <>
                  <ReadOnlyField
                    label="Fecha de entrega"
                    value={formatCheckoutDeliveryDate(checkoutDeliveryDate)}
                  />
                  <ReadOnlyField
                    label="Tipo de entrega"
                    value={
                      deliveryType
                        ? DELIVERY_TYPE_LABELS[deliveryType]
                        : "Sin tipo de entrega"
                    }
                  />
                  {deliveryType === "delivery" && (
                    <>
                      <DeliveryMapPreview
                        coords={deliveryCoords}
                        apiKey={GOOGLE_MAPS_API_KEY}
                      />
                      {primaryCoords == null && (
                        <Alert severity="warning" sx={{ mb: 1.5 }}>
                          {ORIGIN_COORDINATES_ALERT}
                        </Alert>
                      )}
                      <ReadOnlyField
                        label="Dirección de entrega"
                        value={
                          useCustomDeliveryAddress
                            ? customDeliveryAddress?.formatted
                            : selectedClient.primaryAddressFormatted
                        }
                      />
                      <ReadOnlyField
                        label="Email"
                        value={selectedClient.email}
                      />
                      <ReadOnlyField
                        label="Teléfono de quién recibe"
                        value={selectedClient.phoneNumber}
                      />
                    </>
                  )}
                  {deliveryType === "pickup" && (
                    <ReadOnlyField
                      label="Sucursal de entrega"
                      value={
                        effectiveDeliveryBranch
                          ? `${effectiveDeliveryBranch.label}${effectiveDeliveryBranch.id === currentBranchId
                            ? " [Actual]"
                            : ""
                          }`
                          : undefined
                      }
                    />
                  )}
                  {deliveryType === "pickup" && (
                    <PickupReceiverFields
                      value={pickupReceiver}
                      onChange={setPickupReceiver}
                      savedPhoneMasked={resumeSaleData?.pickupReceiver?.thirdPartyPhoneMasked}
                      showErrors={pickupReceiverErrorsVisible}
                    />
                  )}
                </>
              ) : (
                <>
                  {showCheckoutDeliveryDateField && (
                    <Box sx={{ mb: 1.5 }}>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        display="block"
                        mb={0.5}
                      >
                        Fecha de entrega (opcional)
                      </Typography>
                      <Box
                        onClick={() => setCheckoutDeliveryDateModalOpen(true)}
                        sx={{
                          ...saleFieldTriggerSx,
                          color: checkoutDeliveryDate
                            ? "text.primary"
                            : "text.secondary",
                        }}
                      >
                        {checkoutDeliveryDate
                          ? formatCheckoutDeliveryDate(checkoutDeliveryDate)
                          : "Asignar fecha de entrega"}
                        <Calendar size={16} />
                      </Box>
                    </Box>
                  )}

                  <Select
                    fullWidth
                    size="small"
                    displayEmpty
                    value={deliveryType ?? ""}
                    onChange={(e) =>
                      setDeliveryType(
                        (e.target.value || null) as "delivery" | "pickup" | null,
                      )
                    }
                    sx={{ mb: 1.5, ...saleInputSx }}
                    MenuProps={{
                      PaperProps: {
                        sx: {
                          borderRadius: 2,
                          border: "1px solid",
                          borderColor: "divider",
                          mt: 0.5,
                          boxShadow: 2,
                        },
                      },
                    }}
                  >
                    <MenuItem value="" disabled>
                      <Typography variant="body2" color="text.secondary">
                        Selecciona un tipo de entrega
                      </Typography>
                    </MenuItem>
                    <MenuItem value="delivery">A domicilio</MenuItem>
                    <MenuItem value="pickup">En tienda o bodega</MenuItem>
                  </Select>

                  {deliveryType === "delivery" && (
                    <>
                      <DeliveryMapPreview
                        coords={deliveryCoords}
                        apiKey={GOOGLE_MAPS_API_KEY}
                      />
                      {primaryCoords == null && (
                        <Alert
                          severity="warning"
                          onClick={() => setAddressModal("origin")}
                          sx={{ mb: 1.5, cursor: "pointer" }}
                        >
                          {ORIGIN_COORDINATES_ALERT}
                        </Alert>
                      )}
                      {shippingQuote && shippingQuote.coverage !== "IN_ZONE" ? (
                        <Alert severity="error" sx={{ mb: 1.5 }}>
                          No hay cobertura de envío para esta dirección. Cambia a
                          recoger en sucursal o elige otro domicilio que sí esté en
                          zona.
                        </Alert>
                      ) : null}

                      <Stack
                        direction="row"
                        alignItems="center"
                        justifyContent="space-between"
                        mb={0.5}
                      >
                        <Typography variant="caption" color="text.secondary">
                          Dirección de entrega
                        </Typography>
                        <Button
                          size="small"
                          variant="text"
                          sx={{
                            ...CHANGE_LINK_SX,
                            fontSize: "0.75rem",
                          }}
                          onClick={() => setAddressModal("order")}
                        >
                          Cambiar
                        </Button>
                      </Stack>
                      <Typography variant="body2" mb={0.5}>
                        {useCustomDeliveryAddress
                          ? (customDeliveryAddress?.formatted ??
                            "Sin dirección capturada")
                          : (selectedClient.primaryAddressFormatted ??
                            "Sin dirección registrada")}
                      </Typography>
                      {useCustomDeliveryAddress && (
                        <Button
                          size="small"
                          variant="text"
                          sx={{
                            ...CHANGE_LINK_SX,
                            fontSize: "0.75rem",
                            mb: 1,
                          }}
                          onClick={() => {
                            setUseCustomDeliveryAddress(false);
                            setCustomDeliveryAddress(null);
                          }}
                        >
                          Usar dirección del cliente
                        </Button>
                      )}
                      {selectedClient.email && (
                        <Typography variant="body2" color="text.secondary" mb={1.5}>
                          {selectedClient.email}
                        </Typography>
                      )}

                      <Stack
                        direction="row"
                        alignItems="center"
                        justifyContent="space-between"
                        mb={1.5}
                      >
                        <Typography variant="caption" color="text.secondary">
                          Teléfono de quién recibe
                        </Typography>
                      </Stack>
                      {selectedClient.phoneNumber && (
                        <Typography variant="body2" color="text.secondary">
                          {selectedClient.phoneNumber}
                        </Typography>
                      )}
                    </>
                  )}

                  {deliveryType === "pickup" && (
                    <>
                      <Stack
                        direction="row"
                        alignItems="center"
                        justifyContent="space-between"
                        mb={0.5}
                      >
                        <Typography variant="caption" color="text.secondary">
                          Sucursal de entrega
                        </Typography>
                        <Button
                          size="small"
                          variant="text"
                          sx={{
                            ...CHANGE_LINK_SX,
                            fontSize: "0.75rem",
                          }}
                          onClick={() => setBranchPickerOpen(true)}
                        >
                          Cambiar
                        </Button>
                      </Stack>
                      <Typography variant="body2" fontWeight={600} mb={1.5}>
                        {effectiveDeliveryBranch
                          ? `${effectiveDeliveryBranch.label}${effectiveDeliveryBranch.id === currentBranchId
                            ? " [Actual]"
                            : ""
                          }`
                          : "Selecciona una sucursal"}
                      </Typography>

                      {effectiveDeliveryBranch &&
                        !isSameDayPickup &&
                        hasStockAtDeliveryBranch === undefined && (
                          <Typography variant="caption" color="text.secondary">
                            Verificando existencia en esta sucursal...
                          </Typography>
                        )}

                      {isSameDayPickup && (
                        <Alert severity="success" sx={{ mb: 1 }}>
                          Entrega hoy mismo en tienda.
                        </Alert>
                      )}

                      <PickupReceiverFields
                        value={pickupReceiver}
                        onChange={setPickupReceiver}
                        savedPhoneMasked={resumeSaleData?.pickupReceiver?.thirdPartyPhoneMasked}
                        showErrors={pickupReceiverErrorsVisible}
                      />
                    </>
                  )}
                </>
              )}
            </SidebarCard>
          )}

          <DeliveryDatePicker
            open={checkoutDeliveryDateModalOpen}
            onClose={() => setCheckoutDeliveryDateModalOpen(false)}
            branchId={currentBranchId ?? undefined}
            shippingZoneId={
              deliveryType === "delivery"
                ? shippingQuote?.zoneId ??
                  (shippingQuoteLoading || !shippingQuote ? undefined : null)
                : undefined
            }
            value={checkoutDeliveryDate}
            onConfirm={(date) => {
              setCheckoutDeliveryDate(date);
              setCheckoutDeliveryDateModalOpen(false);
            }}
          />

          <Dialog
            open={branchPickerOpen}
            onClose={() => setBranchPickerOpen(false)}
            maxWidth="xs"
            fullWidth
          >
            <DialogContent sx={{ p: 0 }}>
              <Typography
                variant="subtitle1"
                fontWeight={700}
                sx={{ p: 2, pb: 1 }}
              >
                Selecciona la sucursal de entrega
              </Typography>
              <List sx={{ maxHeight: 360, overflowY: "auto" }}>
                {branchesCatalog.map((b) => (
                  <ListItemButton
                    key={b.id}
                    selected={effectiveDeliveryBranch?.id === b.id}
                    onClick={() =>
                      handleSelectDeliveryBranch({ id: b.id, label: b.name })
                    }
                  >
                    <ListItemText
                      primary={b.name}
                      secondary={
                        b.id === currentBranchId
                          ? "Sucursal actual"
                          : undefined
                      }
                    />
                  </ListItemButton>
                ))}
              </List>
            </DialogContent>
          </Dialog>

          <DeliveryAddressModal
            open={addressModal != null}
            title={
              addressModal === "origin"
                ? "Domicilio del cliente"
                : "Nueva dirección de entrega"
            }
            onClose={() => setAddressModal(null)}
            initial={
              addressModal === "origin"
                ? (selectedClient?.addresses.find((address) => address.isPrimary) ??
                  selectedClient?.addresses[0])
                : null
            }
            onSubmit={async (draft) => {
              if (!selectedClient) {
                throw new Error(
                  "Selecciona un cliente antes de guardar el domicilio",
                );
              }
              const persistedSaleId =
                activeSaleId ?? (resumeIdReady ? resumeSaleId : null);
              if (addressModal === "origin") {
                const saved = await updateClientPrimaryAddress(
                  selectedClient.id,
                  draft,
                );
                setSelectedClient((prev) =>
                  prev ? patchClientPrimaryAddress(prev, saved) : prev,
                );
                if (persistedSaleId != null && !useCustomDeliveryAddress) {
                  await setDeliveryDate(persistedSaleId, {
                    delivery_type: "ADDRESS",
                    address_id: saved.addressId,
                    ...(checkoutDeliveryDate
                      ? { delivery_date: checkoutDeliveryDate }
                      : {}),
                  });
                  setLastSyncedDelivery({
                    fulfillment: "delivery",
                    addressId: saved.addressId,
                    pickupBranchId: null,
                    dispatchBranchId: coverageBranchId ?? null,
                    deliveryDate: checkoutDeliveryDate,
                  });
                }
                setAddressModal(null);
                showSuccess("Domicilio del cliente actualizado.");
                return;
              }
              const saved = await saveOrderDeliveryAddress(
                {
                  ...draft,
                  ...(useCustomDeliveryAddress && customDeliveryAddress
                    ? { addressId: customDeliveryAddress.id }
                    : {}),
                },
                persistedSaleId ?? undefined,
              );
              setCustomDeliveryAddress({
                id: saved.addressId,
                formatted: saved.formatted,
                latitude: saved.latitude,
                longitude: saved.longitude,
              });
              setUseCustomDeliveryAddress(true);
              if (persistedSaleId != null) {
                setLastSyncedDelivery({
                  fulfillment: "delivery",
                  addressId: saved.addressId,
                  pickupBranchId: null,
                  dispatchBranchId: coverageBranchId ?? null,
                  deliveryDate: saved.deliveryDate,
                });
              }
              setAddressModal(null);
              showSuccess("Dirección de entrega actualizada.");
            }}
          />

          <IdentityVerificationDialog
            open={identityVerificationModalOpen}
            saleId={activeSaleId}
            onVerified={handleIdentityVerified}
            onClose={handleIdentityDialogClose}
          />

          <MissingBiometricsAuthorizationDialog
            open={missingBiometricsAuthOpen}
            saleId={activeSaleId}
            onClose={() => setMissingBiometricsAuthOpen(false)}
            onAuthorized={() => {
              setMissingBiometricsAuthOpen(false);
              handleIdentityVerified();
            }}
            onEnroll={() => {
              if (!selectedClient) return;
              setMissingBiometricsAuthOpen(false);
              void router.push(
                `/clientes/${selectedClient.id}?enrollBiometrics=1`,
              );
            }}
          />

          {biometricCreditDialog}

          <SideModal
            open={clientModalOpen}
            onClose={() => setClientModalOpen(false)}
            title="Buscar cliente"
            description="Ingresa el nombre o número de teléfono del cliente para buscar."
            maxWidth="xl"
            fullScreenBreakpoint={SALES_POS_BREAKPOINT}
            lockContentScroll
            headerActions={
              <Button
                variant="outlined"
                size="small"
                startIcon={<Plus size={16} />}
                sx={{ whiteSpace: "nowrap", px: 2 }}
                onClick={() => {
                  setClientModalOpen(false);
                  setCreateClientModalOpen(true);
                }}
              >
                Registrar nuevo
              </Button>
            }
          >
            <Box
              sx={(theme) => ({
                position: "sticky",
                top: 0,
                zIndex: 3,
                flex: "0 0 auto",
                backgroundColor: theme.palette.background.content,
              })}
            >
              <OutlinedInput
                fullWidth
                size="small"
                placeholder="Ingresa el nombre del cliente"
                value={clientModalSearch}
                onChange={(e) => setClientModalSearch(e.target.value)}
                startAdornment={
                  <InputAdornment position="start">
                    <Search size={16} />
                  </InputAdornment>
                }
                autoFocus
              />
            </Box>

            <TableCrud<Client>
              fillHeight
              columns={[
                { id: "id", label: "ID", type: "id", size: "xs" },
                {
                  id: "status",
                  label: "Estatus",
                  type: "chip",
                  size: "sm",
                  chipLabelMap: {
                    active: "Activo",
                    blocked: "Bloqueado",
                    cesado: "Cesado",
                    cancelado: "Cancelado",
                  },
                  chipVariantMap: {
                    active: "success",
                    blocked: "error",
                    cesado: "warning",
                    cancelado: "default",
                  },
                },
                {
                  id: "fullName",
                  label: "Nombre",
                  type: "text",
                  size: "lg",
                  truncate: true,
                },
                {
                  id: "phoneNumber",
                  label: "Teléfono",
                  type: "text",
                  size: "md",
                },
                {
                  id: "creditStatus",
                  label: "Crédito",
                  type: "text",
                  size: "sm",
                  format: (value) => {
                    const status = value as Client["creditStatus"];
                    const label =
                      status === "MOROSO"
                        ? "Moroso"
                        : status === "ACTIVE"
                          ? "Con crédito"
                          : "Sin crédito";
                    const color =
                      status === "MOROSO"
                        ? theme.palette.error.main
                        : status === "ACTIVE"
                          ? theme.palette.success.main
                          : theme.palette.text.secondary;
                    return (
                      <Box
                        component="span"
                        sx={{ color, fontWeight: 600, fontSize: "0.8rem" }}
                      >
                        {label}
                      </Box>
                    );
                  },
                },
                {
                  id: "email",
                  label: "Correo",
                  type: "text",
                  size: "lg",
                  truncate: true,
                  format: (value) => (
                    <span>{(value as string | null) || "—"}</span>
                  ),
                },
              ]}
              rows={clientSearchData?.rows ?? []}
              loading={clientSearchLoading}
              emptyMessage="No se encontraron clientes"
              rowKey="id"
              page={clientModalPage}
              rowsPerPage={clientModalLimit}
              totalRows={clientSearchData?.total ?? 0}
              onPageChange={setClientModalPage}
              onRowsPerPageChange={setClientModalLimit}
              onRowClick={(row) => {
                setSelectedClient(row);
                setClientSearch(row.fullName);
                setClientModalOpen(false);
                if (row.creditStatus === "MOROSO") {
                  setPaymentType("CASH");
                } else if (row.biometricsPending && paymentType === "CREDIT") {
                  biometricPromptClientIdRef.current = row.id;
                  setBiometricRequiredModalOpen(true);
                }
              }}
            />
          </SideModal>

          <CreateCashClientModal
            open={createClientModalOpen}
            onClose={() => setCreateClientModalOpen(false)}
            requirePhoneVerification={paymentType !== "CASH"}
            onSuccess={(client) => {
              setSelectedClient(client);
              setClientSearch(client.fullName);
              showSuccess(`Cliente ${client.fullName} creado exitosamente`);

              // Si el cliente fue creado con datos de facturación, prellenarlos
              if (client.rfc && client.businessName) {
                setWantsInvoice(true);
                setUseClientBillingData(false);
                billing.setValues((prev) => ({
                  ...prev,
                  requiresInvoice: true,
                  rfc: client.rfc ?? "",
                  businessName: client.businessName ?? "",
                  taxRegimeId:
                    client.taxRegimeId != null
                      ? String(client.taxRegimeId)
                      : "",
                  cfdiUseId:
                    client.cfdiUseId != null ? String(client.cfdiUseId) : "",
                  fiscalPostalCode: client.billingPostalCode ?? "",
                  fiscalStreet: client.billingStreet ?? "",
                  sendInvoiceByEmail: client.sendInvoiceByEmail ?? false,
                  invoiceEmail: client.invoiceEmail ?? "",
                  invoiceWhatsappNumber: client.invoiceWhatsappNumber ?? "",
                }));
                setBillingConfirmed(true);
              }
            }}
          />

          <CreditApplicationIntakeModal
            open={creditIntakeModalOpen}
            onClose={() => setCreditIntakeModalOpen(false)}
            onFinalize={handleCreditIntakeFinalize}
          />

          <ProductCodeScannerDialog
            open={productScannerOpen}
            onClose={() => setProductScannerOpen(false)}
            onCodeScanned={handleProductCodeScanned}
          />

          {resumeSaleId !== null && (
            <DiscountRequestModal
              open={discountRequestModalOpen}
              onClose={() => setDiscountRequestModalOpen(false)}
              saleId={resumeSaleId}
              lines={cart.flatMap((item) =>
                item.saleItemId == null
                  ? []
                  : [
                      {
                        saleItemId: item.saleItemId,
                        name: item.productName,
                        quantity: item.quantity,
                        total: lineTotal(item),
                      },
                    ],
              )}
              existingRequest={
                resumeSaleData?.discountRequest?.status === "INVALIDATED"
                  ? null
                  : (resumeSaleData?.discountRequest ?? null)
              }
              onSuccess={() => {
                showSuccess("Solicitud de descuento enviada.");
                void queryClient.invalidateQueries({
                  queryKey: ["resume-sale-draft", resumeSaleId],
                });
              }}
            />
          )}
        </StickySidebar>
      </MainGrid>
      {discountInvalidateModal}
      {economicRevisionModal}
    </PageShell>
  );
}
