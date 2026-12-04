import { get, post, patch, type ApiResult, type PaginatedRowsResponse } from "@/lib/axios";
import { buildListUrl } from "@/lib/apiHelpers";

const DAMAGED_PRODUCTS_BASE = "/damaged-products";
const PRODUCTS_BASE = "/products";

export interface DamagedProductBranchDto {
    id: number;
    name: string;
}

// ---------------------------------------------------------------------------
// Catalog (GET /damaged-products/catalog)
// ---------------------------------------------------------------------------

/**
 * Catalog row from GET /damaged-products/catalog (branches, damageOrigins, damageTypes, etc.).
 * `code` is optional.
 */
export interface DamagedProductCatalogItem {
    id: string | number;
    label: string;
    code?: string;
}

export interface DamagedProductsCatalogData {
    branches: DamagedProductCatalogItem[];
    damageOrigins: DamagedProductCatalogItem[];
    damageTypes: DamagedProductCatalogItem[];
    damageActions: DamagedProductCatalogItem[];
    dispositions: DamagedProductCatalogItem[];
    repairSuppliers: DamagedProductCatalogItem[];
    repairResponsibles?: DamagedProductCatalogItem[];
    solutions?: DamagedProductCatalogItem[];
}

/**
 * Row shape returned by GET /damaged-products (list).
 */
export interface DamagedProductListApiRow {
    id: number;
    productCode: string;
    branch: DamagedProductBranchDto;
    /** ISO 8601 string (from created_at). */
    registrationDate: string;
    productName: string;
    registeredByUser: string;
    damageType: string;
    damageDescription?: string;
    status: string;
    /** Disposition code of the folio (e.g. "RETURN_TO_SUPPLIER"). */
    dispositionCode: string;
    /**
     * Human-readable elapsed time in Spanish from the API (e.g. "menos de un minuto", "2 días").
     * The list UI formats from `registrationDate` instead (compact cell + detail tooltip).
     */
    elapsedSinceRegistration: string;
    /**
     * Eje financiero derivado: "discounted" si existe un `SupplierDamagedGoods`
     * en `scheduled` para el folio; si no, "pending". No depende del estado físico.
     */
    discountStatus: DamagedProductDiscountStatus;
    /**
     * Eje físico derivado de `status` del folio: "collected" si está
     * `completed`, "cancelled" si está `cancelled`, "pending" en otro caso.
     */
    pickupStatus: DamagedProductPickupStatus;
    invoiceNumber: string | null;
    serviceOrderFolio: string | null;
    /** Folio de la orden de servicio y factura de origen, cuando existen. */
    referenceLabel: string;
    /** ISO 8601 when the repair cycle was closed with an end date; otherwise null. */
    repairEndDate: string | null;
    /** True cuando el artículo es propiedad del cliente (OS). */
    isClientProperty?: boolean;
    /** Procedencia del daño (catálogo DamageOrigin). */
    damageOriginName?: string;
    damageOriginCode?: string;
    /** Reparación de cliente o devolución por cancelación (flujo; no usar en columna Origen). */
    sourceLabel?: string | null;
    /** Proveedor de reparación o técnico asignado. */
    repairAssigneeLabel?: string;
    /** Días de SLA de recolección (audience supplier_return). */
    slaDays?: number;
    /** True si el plazo de recolección aún no vence. */
    isSlaActive?: boolean;
    /** Fecha límite YYYY-MM-DD del SLA. */
    slaDueDate?: string | null;
    returnSupplierName?: string | null;
}

export type DamagedProductAudience = "foly" | "supplier_return";

export type DamagedProductSupplierLifecycle =
    | "pending_charge_sla"
    | "sla_expired_pending_charge"
    | "charged_pending_exit"
    | "history";

export type DamagedPhysicalExitReason =
    | "supplier_pickup"
    | "destruction_abandonment"
    | "transfer_to_liquidation";

/** Ver `discountStatus` en `DamagedProductListApiRow`. */
export type DamagedProductDiscountStatus = "pending" | "discounted";

/** Ver `pickupStatus` en `DamagedProductListApiRow`. */
export type DamagedProductPickupStatus = "pending" | "collected" | "cancelled";

export type DamagedProductListItem = DamagedProductListApiRow & {
    /** Stable key for TableCrud when `id` is not provided by the API. */
    rowKey: string;
    /**
     * Chip key for the status column: open repairs without end date show
     * `external_repair` / `internal_repair` instead of raw `pending`.
     */
    statusDisplay: string;
};

export const DAMAGED_PRODUCT_SORT_FIELDS = [
    "productName",
    "productCode",
    "registrationDate",
    "elapsedSinceRegistration",
    "slaDueDate",
    "branch",
    "repairAssigneeLabel",
] as const;

export type DamagedProductSortField =
    (typeof DAMAGED_PRODUCT_SORT_FIELDS)[number];

export type DamagedProductSortOrder = "asc" | "desc";

export interface GetDamagedProductsQueryParams {
    page: number;
    limit: number;
    search?: string;
    status?: string;
    audience?: DamagedProductAudience;
    supplierLifecycle?: DamagedProductSupplierLifecycle;
    branchId?: number;
    dateFrom?: string;
    dateTo?: string;
    repairAssigneeKey?: string;
    sortField?: DamagedProductSortField;
    sortOrder?: DamagedProductSortOrder;
    [key: string]: unknown;
}

function buildDamagedProductRowKey(row: DamagedProductListApiRow): string {
    if (row.id != null && Number.isFinite(row.id)) {
        return String(row.id);
    }
    return `${row.branch.id}-${row.registrationDate}-${row.productCode}`;
}

/** Chip key for open repairs still without a completion date. */
export function resolveDamagedProductStatusDisplay(
    row: Pick<DamagedProductListApiRow, "status" | "dispositionCode" | "repairEndDate">,
): string {
    const status = row.status.toLowerCase();
    if (status === "pending" && !row.repairEndDate) {
        if (row.dispositionCode === "REPAIR_WITH_SUPPLIER") {
            return "external_repair";
        }
        if (row.dispositionCode === "INTERNAL_MAINTENANCE") {
            return "internal_repair";
        }
    }
    return status;
}

function normalizeDamagedProductRows(
    rows: DamagedProductListApiRow[]
): DamagedProductListItem[] {
    return rows.map((row) => ({
        ...row,
        repairEndDate: row.repairEndDate ?? null,
        rowKey: buildDamagedProductRowKey(row),
        statusDisplay: resolveDamagedProductStatusDisplay({
            ...row,
            repairEndDate: row.repairEndDate ?? null,
        }),
    }));
}

export async function getDamagedProducts(
    params: GetDamagedProductsQueryParams
): Promise<ApiResult<PaginatedRowsResponse<DamagedProductListItem>>> {
    const result = await get<PaginatedRowsResponse<DamagedProductListApiRow>>(
        buildListUrl(DAMAGED_PRODUCTS_BASE, params)
    );

    if (result.error || result.data === null) {
        return result as ApiResult<PaginatedRowsResponse<DamagedProductListItem>>;
    }

    const { rows, ...rest } = result.data;
    return {
        data: {
            ...rest,
            rows: normalizeDamagedProductRows(rows),
        },
        error: null,
    };
}

/**
 * GET /damaged-products/catalog — branches, damage origins/types/actions, dispositions, repair suppliers.
 */
export async function getDamagedProductsCatalog(): Promise<
    ApiResult<DamagedProductsCatalogData>
> {
    return get<DamagedProductsCatalogData>(`${DAMAGED_PRODUCTS_BASE}/catalog`);
}

export interface DamagedProductBranchOption {
    id: number;
    label: string;
}

/**
 * GET /damaged-products/branches-with-stock?productId=
 * Active branches where the product has existence > 0.
 */
export async function getDamagedProductBranchesWithStock(
    productId: number,
): Promise<ApiResult<DamagedProductBranchOption[]>> {
    return get<DamagedProductBranchOption[]>(
        `${DAMAGED_PRODUCTS_BASE}/branches-with-stock`,
        { params: { productId } },
    );
}

export interface DamagedProductSupplierOption {
    id: number;
    label: string;
    isPrimary: boolean;
}

export interface DamagedProductSupplierOptions {
    kind: "commercial" | "repair" | "none";
    options: DamagedProductSupplierOption[];
}

/**
 * GET /damaged-products/supplier-options
 * Commercial suppliers of the SKU for a return, workshops for an external repair.
 */
export async function getDamagedProductSupplierOptions(
    productId: number,
    dispositionCode: string,
): Promise<ApiResult<DamagedProductSupplierOptions>> {
    return get<DamagedProductSupplierOptions>(
        `${DAMAGED_PRODUCTS_BASE}/supplier-options`,
        { params: { productId, dispositionCode } },
    );
}

export const PRODUCT_SEARCH_DEFAULT_LIMIT = 100;

export interface ProductSearchItem {
    id: number;
    code: string;
    shortName: string;
    description: string;
    listCost: string;
    score: number;
}

export interface ProductSearchParams {
    q: string;
    limit?: number;
}

function normalizeProductSearchResponse(data: unknown): ProductSearchItem[] {
    if (Array.isArray(data)) {
        return data as ProductSearchItem[];
    }
    if (data != null && typeof data === "object" && "rows" in data && Array.isArray((data as { rows: unknown }).rows)) {
        return (data as { rows: ProductSearchItem[] }).rows;
    }
    return [];
}

export async function searchProducts(params: ProductSearchParams): Promise<ApiResult<ProductSearchItem[]>> {
    if (params.q.length < 2) {
        return { data: [], error: null };
    }

    const limit = params.limit ?? PRODUCT_SEARCH_DEFAULT_LIMIT;
    const result = await get<unknown>(`${PRODUCTS_BASE}/search`, {
        params: { q: params.q, limit },
    });

    if (result.error != null) {
        return { data: null, error: result.error };
    }

    return {
        data: normalizeProductSearchResponse(result.data),
        error: null
    };
}

export type RepairCostAssignee = "supplier" | "foly";

export interface CreateDamagedProductPayload {
    productId: number;
    branchId: number;
    damageOriginId: number;
    damageTypeId: number;
    dispositionCode: string;
    damageDescription: string;
    serialNumber?: string;
    observations?: string;
    invoiceNumber?: string;
    status?: string;
    detectedDate?: string;
    quantity?: number;
    repairCost?: number;
    repairCostAssignedTo?: RepairCostAssignee;
    repairSupplierId?: number;
    /** Commercial supplier that receives a RETURN_TO_SUPPLIER folio. */
    returnSupplierId?: number;
    /**
     * Proveedor al que se le carga el costo de reparación. Solo aplica con
     * `dispositionCode` de reparación interna y `repairCostAssignedTo`
     * `"supplier"`; debe ser uno de los proveedores reales del producto
     * (`ProductSupplier`).
     */
    chargedSupplierId?: number;
    assignedToId?: number;
    responsibleId?: number;
    /** Free-text technical report / solution for repair dispositions. */
    solutionText?: string;
    endDate?: string;
    acceptanceLetterUrl?: string;
    auctionPrice?: number;
    listCost?: number;
    lastCost?: number;
}

export async function createDamagedProduct(
    payload: CreateDamagedProductPayload | FormData
): Promise<ApiResult<{ id: number; folio: string }>> {
    if (payload instanceof FormData) {
        return post<{ id: number; folio: string }>(DAMAGED_PRODUCTS_BASE, payload, {
            headers: { "Content-Type": "multipart/form-data" },
            skipGlobalErrorToast: true,
        });
    }
    return post<{ id: number; folio: string }>(DAMAGED_PRODUCTS_BASE, payload, {
        skipGlobalErrorToast: true,
    });
}

export interface DamagedProductProductDto {
    id: number;
    code: string;
    name: string;
}

/**
 * Full folio detail returned by GET /damaged-products/:id and
 * PATCH /damaged-products/:id.
 *
 * `assignedToId` is the technician (internal) or workshop (supplier repair)
 * shown in «Trabajo asignado a». `responsibleId`, `solutionId`, `listCost`
 * and `lastCost` still have no usable column (`null`).
 * `solutionText` and `endDate` are persisted for repair dispositions.
 */
export interface DamagedProductDetail {
    id: number;
    folio: string;
    productId: number;
    product: DamagedProductProductDto;
    branchId: number;
    branch: DamagedProductBranchDto;
    damageOriginId: number;
    damageTypeId: number;
    dispositionCode: string;
    damageDescription: string;
    serialNumber: string | null;
    observations: string | null;
    invoiceNumber: string | null;
    quantity: number;
    status: string;
    detectedDate: string | null;
    repairCost: number | null;
    repairCostAssignedTo: RepairCostAssignee | null;
    repairSupplierId: number | null;
    /** Commercial supplier that receives the returned goods. Null on legacy folios. */
    returnSupplierId: number | null;
    /**
     * Ruta cruda del objeto en GCS. Es **estable entre lecturas**: úsala como
     * identidad del adjunto (memos, keys, comparaciones), nunca la URL.
     */
    acceptanceLetterPath: string | null;
    /**
     * URL firmada con 30 minutos de vigencia, **distinta en cada lectura**.
     * Se sirve con `Content-Disposition: attachment`, así que descarga el
     * archivo a disco: para mostrarlo embebido usa `acceptanceLetterPreviewUrl`.
     * No vale como identidad ni como valor a devolver en el `PATCH`.
     */
    acceptanceLetterUrl: string | null;
    /**
     * La misma carta firmada **sin** `Content-Disposition`, para previsualizarla
     * dentro del ERP (un PDF servido como `attachment` se descargaría en vez de
     * mostrarse). Mismas advertencias que la anterior: caduca y cambia en cada
     * lectura.
     */
    acceptanceLetterPreviewUrl: string | null;
    auctionPrice: number | null;
    endDate: string | null;
    /**
     * Internal technician user id or external repair-supplier id, matching
     * the disposition — same control as the create form's «Trabajo asignado a».
     */
    assignedToId: number | null;
    responsibleId: null;
    solutionId: null;
    solutionText: string | null;
    listCost: null;
    lastCost: null;
    /** Folio de la OS vinculada, si existe (p. ej. OS-13). */
    serviceOrderFolio: string | null;
    /** True cuando el artículo es propiedad del cliente (OS). */
    isClientProperty: boolean;
}

/**
 * GET /damaged-products/:id — full folio detail for the edit modal.
 */
export async function getDamagedProduct(
    id: number
): Promise<ApiResult<DamagedProductDetail>> {
    return get<DamagedProductDetail>(`${DAMAGED_PRODUCTS_BASE}/${id}`, {
        skipGlobalErrorToast: true,
    });
}

/**
 * Body accepted by PATCH /damaged-products/:id. The backend uses
 * `forbidNonWhitelisted`: any field outside this list answers 400.
 * `productId`, `branchId`, `quantity` and `status` are not editable.
 *
 * `acceptanceLetterUrl` is deliberately absent: the letter is replaced by
 * uploading the file itself (`acceptanceLetter`, multipart, same as on create)
 * and the column stores the GCS object path. Sending the signed URL back would
 * overwrite that path with a link that expires in 30 minutes.
 */
export interface UpdateDamagedProductPayload {
    dispositionCode?: string;
    damageOriginId?: number;
    damageTypeId?: number;
    damageDescription?: string;
    serialNumber?: string;
    observations?: string;
    invoiceNumber?: string;
    detectedDate?: string;
    repairCost?: number;
    repairCostAssignedTo?: RepairCostAssignee;
    repairSupplierId?: number;
    /** Internal technician; only for INTERNAL_MAINTENANCE. */
    assignedToId?: number;
    /** Commercial supplier that receives a RETURN_TO_SUPPLIER folio. */
    returnSupplierId?: number;
    auctionPrice?: number;
    /** Free-text technical report; together with endDate closes the repair. */
    solutionText?: string;
    endDate?: string;
}

/**
 * PATCH /damaged-products/:id — updates an existing folio.
 *
 * Pass a `FormData` (with an `acceptanceLetter` file part) to replace the
 * acceptance letter; the endpoint accepts multipart just like the create one.
 */
export async function updateDamagedProduct(
    id: number,
    payload: UpdateDamagedProductPayload | FormData
): Promise<ApiResult<DamagedProductDetail>> {
    if (payload instanceof FormData) {
        return patch<DamagedProductDetail>(`${DAMAGED_PRODUCTS_BASE}/${id}`, payload, {
            headers: { "Content-Type": "multipart/form-data" },
            skipGlobalErrorToast: true,
        });
    }
    return patch<DamagedProductDetail>(`${DAMAGED_PRODUCTS_BASE}/${id}`, payload, {
        skipGlobalErrorToast: true,
    });
}

/** Statuses the folio can transition to from the ERP list. */
export type DamagedProductTransitionStatus = "pending" | "completed";

export interface UpdateDamagedProductStatusResult {
    id: number;
    folio: string;
    status: string;
}

/**
 * PATCH /damaged-products/:id/status — closes ("completed") or reopens ("pending") a folio.
 * Only `RETURN_TO_SUPPLIER` folios accept the transition; the backend answers 400 otherwise.
 */
export async function updateDamagedProductStatus(
    id: number,
    status: DamagedProductTransitionStatus
): Promise<ApiResult<UpdateDamagedProductStatusResult>> {
    return patch<UpdateDamagedProductStatusResult>(
        `${DAMAGED_PRODUCTS_BASE}/${id}/status`,
        { status }
    );
}

export interface DiscountDamagedProductPayload {
    amount: number;
    vatIncluded: boolean;
    accountStatementId?: number;
}

export interface DiscountDamagedProductResult {
    damagedProductId: number;
    supplierDamagedGoodsId: number;
    supplierChargeId: number;
    discountStatus: DamagedProductDiscountStatus;
}

/**
 * POST /damaged-products/:id/discount — crea el `SupplierDamagedGoods` y el
 * `SupplierCharge` de categoría `damaged_goods` para un folio `RETURN_TO_SUPPLIER`
 * que aún no está descontado. `accountStatementId` es opcional: si no se envía,
 * el backend usa (o crea) el estado de cuenta del periodo actual.
 */
export async function discountDamagedProduct(
    id: number,
    payload: DiscountDamagedProductPayload
): Promise<ApiResult<DiscountDamagedProductResult>> {
    return post<DiscountDamagedProductResult>(
        `${DAMAGED_PRODUCTS_BASE}/${id}/discount`,
        payload
    );
}

export interface DamagedProductStats {
    totalItems: number;
    itemsCost: number;
    itemsValue: number;
    itemsChange: number;
    costChange: number;
    valueChange: number;
    pendingChargeSlaCount?: number | null;
    slaExpiredPendingChargeCount?: number | null;
    chargedPendingExitCount?: number | null;
    historyCount?: number | null;
    intakeCostAtRisk?: number | null;
}

export type DamagedProductStatsParams = {
    audience?: DamagedProductAudience;
    status?: string;
    supplierLifecycle?: DamagedProductSupplierLifecycle;
    search?: string;
    branchId?: number;
    dateFrom?: string;
    dateTo?: string;
    repairAssigneeKey?: string;
};

export async function getDamagedProductStats(
    params?: DamagedProductStatsParams | DamagedProductAudience,
): Promise<ApiResult<DamagedProductStats>> {
    const query: DamagedProductStatsParams =
        typeof params === "string" ? { audience: params } : (params ?? {});
    const cleaned = Object.fromEntries(
        Object.entries(query).filter(
            ([, value]) => value != null && value !== "",
        ),
    );
    return get<DamagedProductStats>(`${DAMAGED_PRODUCTS_BASE}/stats`, {
        params: Object.keys(cleaned).length > 0 ? cleaned : undefined,
    });
}

export interface PhysicalExitDamagedProductPayload {
    closureReason: DamagedPhysicalExitReason;
    notes?: string;
}

export interface PhysicalExitDamagedProductResult {
    id: number;
    folio: string;
    status: string;
    discountApplied: boolean;
    supplierReturnId: number;
}

/**
 * POST /damaged-products/:id/physical-exit — salida física + cobro condicional.
 */
export async function physicalExitDamagedProduct(
    id: number,
    payload: PhysicalExitDamagedProductPayload,
): Promise<ApiResult<PhysicalExitDamagedProductResult>> {
    return post<PhysicalExitDamagedProductResult>(
        `${DAMAGED_PRODUCTS_BASE}/${id}/physical-exit`,
        payload,
        { skipGlobalErrorToast: true },
    );
}
