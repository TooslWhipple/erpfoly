import { del, get, patch, post, unwrapOrThrow, type ApiResult, type PaginatedRowsResponse } from "@/lib/axios";
import { buildListUrl } from "@/lib/apiHelpers";
import {
    normalizeSavePromotionPayload,
    type SavePromotionPayload,
} from "@/services/promociones.service";
import type {
    CreateProductImagePayload,
    CreateProductPackageItemPayload,
    CreateProductRequest,
    CreateProductResponse,
    GeneralDataFormState,
    PriceFormState,
    ProductBasePrice,
    ProductPromotionDraft,
    ProductSupplier,
    ProductBranch,
    ProductGalleryImage,
    ProductPackage,
    ProductPackageItemApiType,
    ProductNestedPromotionPayload,
    CostBasisForCalculation,
    ProductPreviewCodeResponse,
    ProductPricePreviewResponse,
    ExchangeRateResponse,
    CostHistoryEntry,
} from "@/types/productos.types";
import { DEFAULT_PRODUCT_BASE_PRICES } from "@/data/productos.mockData";

const PRODUCTS_BASE = "/products";

function mapProductPackagesToPackageItems(
    packages: ProductPackage[]
): CreateProductPackageItemPayload[] {
    return packages.map((pkg) => {
        if (pkg.type === "article") {
            const productId = Number(pkg.articleId);
            return {
                type: "PRODUCT",
                productId: Number.isFinite(productId) ? productId : null,
                serviceName: null,
                packagePrice: pkg.packagePrice,
                branchIds: [...pkg.branches],
            };
        }
        return {
            type: "SERVICE",
            productId: null,
            serviceName: (pkg.serviceName ?? "").trim() || null,
            packagePrice: pkg.packagePrice,
            branchIds: [...pkg.branches],
        };
    });
}

/** Storage path or legacy absolute URL to persist on create/update (not blob: or signed preview). */
function resolvePersistableImageUrl(item: ProductGalleryImage): string | null {
    const storagePath = (item.imageUrl || "").trim();
    if (storagePath.length > 0 && !storagePath.startsWith("blob:")) {
        return storagePath;
    }
    const preview = (item.previewUrl || "").trim();
    if (
        preview.length > 0 &&
        /^https?:\/\//i.test(preview) &&
        !preview.startsWith("blob:")
    ) {
        return preview;
    }
    return null;
}

export function buildProductImagesPayloadFromGallery(
    galleryImages: ProductGalleryImage[]
): CreateProductImagePayload[] {
    let sortOrder = 0;

    const images: CreateProductImagePayload[] = [];
    for (const item of galleryImages) {
        if (item.file != null) {
            continue;
        }
        const imageUrl = resolvePersistableImageUrl(item);
        if (imageUrl == null) {
            continue;
        }
        images.push({
            imageUrl,
            sortOrder,
            ...(item.isPrimary ? { isPrimary: true } : {}),
        });
        sortOrder += 1;
    }
    return images;
}

export function collectNewGalleryFiles(galleryImages: ProductGalleryImage[]): File[] {
    return galleryImages.map((g) => g.file).filter((f): f is File => f !== null);
}

export function buildProductMultipartFormData(
    payload: CreateProductRequest,
    galleryFiles: File[]
): FormData {
    const formData = new FormData();
    formData.append("data", JSON.stringify(payload));
    for (const file of galleryFiles) {
        formData.append("gallery", file);
    }
    return formData;
}

/** Existing API promotion id from a hydrated draft (`promo-123`). New drafts use `promo-<timestamp>-…`. */
function parseProductPromotionDraftId(draft: ProductPromotionDraft): number | undefined {
    const match = /^promo-(\d+)$/.exec(draft.id);
    if (!match) {
        return undefined;
    }
    const promotionId = Number(match[1]);
    return Number.isFinite(promotionId) && promotionId >= 1 ? promotionId : undefined;
}

export function buildCreateProductRequest(
    input: {
        generalData: GeneralDataFormState;
        priceData: PriceFormState;
        suppliers: ProductSupplier[];
        branches: ProductBranch[];
        galleryImages: ProductGalleryImage[];
        packages: ProductPackage[];
        promotions?: ProductPromotionDraft[];
        refreshExchangeRate?: boolean;
    },
    mode: "create" | "update"
): CreateProductRequest {
    const { generalData, priceData, suppliers, branches, galleryImages, packages, promotions, refreshExchangeRate } =
        input;

    const departmentId = Number(generalData.departmentId);
    const lineId = Number(generalData.lineId);
    const pieceCount = parseInt(generalData.piecesCount, 10);

    const baseFields = {
        departmentId,
        lineId,
        shortName: generalData.shortName.trim(),
        description: generalData.description.trim(),
        pieceCount: Number.isFinite(pieceCount) ? pieceCount : 1,
        satProductServiceKey: generalData.satProductServiceKey.trim(),
        satUnitOfMeasureKey: generalData.satUnitOfMeasureKey.trim(),
        listCost: Number(priceData.listCost),
        currency: priceData.currency,
        exchangeRate: Number(priceData.exchangeRate),
        iva: Number(priceData.iva),
        isDiscontinued: priceData.discontinued,
        costBasisForCalculation: priceData.costBasisForCalculation,
        suppliers: suppliers.map((s) => ({
            supplierId: s.supplierId,
            supplierProductCode: (s.supplierProductCode ?? "").trim(),
            isPrimary: s.isDefault,
        })),
        images: buildProductImagesPayloadFromGallery(galleryImages),
        branches: branches.map((b) => ({
            branchId: b.branchId,
            minStock: b.minInventory,
            maxStock: b.maxInventory,
            isAvailable: b.enabled,
        })),
    };

    const packageItems = mapProductPackagesToPackageItems(packages);

    const promotionPayloads: ProductNestedPromotionPayload[] | undefined =
        promotions
            ?.map((d) => {
                const rest: SavePromotionPayload = normalizeSavePromotionPayload({
                    ...d.payload,
                });
                delete rest.creditTermOptionLabels;
                delete rest.layawayTermOptionLabels;
                const promotionId = parseProductPromotionDraftId(d);
                return promotionId != null ? { ...rest, promotionId } : rest;
            })
            .filter((p) => p.name?.trim()) ?? undefined;

    const base: Omit<
        CreateProductRequest,
        "warrantyType" | "warrantyMonths" | "warrantyPolicy"
    > =
        mode === "update"
            ? {
                ...baseFields,
                code: generalData.code.trim(),
                packageItems,
                promotions: promotionPayloads ?? [],
                refreshExchangeRate,
            }
            : {
                ...baseFields,
                packageItems,
                ...(promotionPayloads?.length ? { promotions: promotionPayloads } : {}),
            };

    if (generalData.warrantyType === "policy") {
        return {
            ...base,
            warrantyType: "ANNEX_POLICY",
            warrantyPolicy: generalData.warrantyPolicy.trim(),
        };
    }

    return {
        ...base,
        warrantyType: "MONTHS",
        warrantyMonths: Math.max(0, Number(generalData.warrantyMonths) || 0),
    };
}

const MULTIPART_UPLOAD_TIMEOUT_MS = 120_000;

export async function createProduct(
    payload: CreateProductRequest,
    options?: { galleryFiles?: File[] }
): Promise<ApiResult<CreateProductResponse>> {
    const galleryFiles = options?.galleryFiles ?? [];
    if (galleryFiles.length > 0) {
        const formData = buildProductMultipartFormData(payload, galleryFiles);
        return post<CreateProductResponse>(PRODUCTS_BASE, formData, {
            headers: { "Content-Type": "multipart/form-data" },
            timeout: MULTIPART_UPLOAD_TIMEOUT_MS,
        });
    }
    return post<CreateProductResponse>(PRODUCTS_BASE, payload);
}

export async function getProductPreviewCode(
    lineId: number
): Promise<ApiResult<ProductPreviewCodeResponse>> {
    return get<ProductPreviewCodeResponse>(`${PRODUCTS_BASE}/preview-code`, {
        params: { lineId },
    });
}

export async function getProductPricePreview(
    costo: number,
    margenPercent: number,
    iva?: number,
): Promise<ApiResult<ProductPricePreviewResponse>> {
    return get<ProductPricePreviewResponse>(`${PRODUCTS_BASE}/price-preview`, {
        params: {
            costo,
            margenPercent,
            ...(iva != null && Number.isFinite(iva) ? { iva } : {}),
        },
    });
}

export async function deleteProduct(id: number): Promise<ApiResult<{ message: string }>> {
    return del<{ message: string }>(`${PRODUCTS_BASE}/${id}`);
}

export async function restoreProduct(id: number): Promise<ApiResult<{ message: string }>> {
    return patch<{ message: string }>(`${PRODUCTS_BASE}/${id}/restore`);
}

export async function setProductEndOfLife(
    id: number,
    discontinued: boolean,
): Promise<ApiResult<{ message: string }>> {
    return patch<{ message: string }>(`${PRODUCTS_BASE}/${id}/end-of-life`, {
        discontinued,
    });
}

export async function getCurrentExchangeRate(): Promise<ApiResult<ExchangeRateResponse>> {
    return get<ExchangeRateResponse>(`${PRODUCTS_BASE}/exchange-rate`);
}

export interface ProductDetailSupplierDto {
    supplierId: number;
    supplierProductCode?: string | null;
    isPrimary: boolean;
    supplierName?: string | null;
}

export interface ProductDetailBranchDto {
    branchId: number;
    branchName?: string | null;
    minStock: number;
    maxStock: number;
    isAvailable: boolean;
}

export interface ProductDetailPriceDto {
    listCost: number;
    currency: string;
    exchangeRate: number;
    iva: number;
    averageCost: number;
    lastCost: number;
    liquidation: boolean;
    discontinued?: boolean;
    costBasisForCalculation?: CostBasisForCalculation | null;
    lastEditedBy?: string | null;
    lastEditedDate?: string | null;
    basePrices?: Array<{
        id?: string;
        name: string;
        marginPercent: number;
        lastEditedBy?: string | null;
    }> | null;
}

/** Promotion row returned by GET/PATCH /products/:id (aligned with nested PATCH `promotions`). */
export interface ProductDetailPromotionDto {
    promotionId: number;
    isLiquidation: boolean;
    purchaseTypeCode: string;
    payload: SavePromotionPayload;
}

export interface ProductDetailPackageItemDto {
    id: number;
    type: ProductPackageItemApiType;
    productId: number | null;
    productCode?: string | null;
    productName?: string | null;
    packagePrice: number | string | null;
    serviceName?: string | null;
    branchIds: number[];
}

export type ProductDetailDto = {
    id: number;
    departmentId: number;
    lineId: number;
    line?: { id: number; name: string; code: string | null } | null;
    code: string;
    shortName: string;
    description: string;
    pieceCount: number;
    satProductServiceKey?: string | null;
    satUnitOfMeasureKey?: string | null;
    suppliers: ProductDetailSupplierDto[];
    images: ProductGalleryImage[];
    branches: ProductDetailBranchDto[];
    packageItems?: ProductDetailPackageItemDto[] | null;
    price?: ProductDetailPriceDto | null;
    promotions?: ProductDetailPromotionDto[] | null;
} & (
        | { warrantyType: "MONTHS"; warrantyMonths: number }
        | { warrantyType: "ANNEX_POLICY"; warrantyPolicy: string }
    );

export interface LoadedProductFormSnapshot {
    generalData: GeneralDataFormState;
    suppliers: ProductSupplier[];
    priceData: PriceFormState;
    basePrices: ProductBasePrice[];
    galleryImages: ProductGalleryImage[];
    packages: ProductPackage[];
    promotionDrafts: ProductPromotionDraft[];
}

const COST_BASIS_VALUES: CostBasisForCalculation[] = [
    "last_cost",
    "list_cost",
    "average_cost",
];

function normalizeCostBasis(value: string | null | undefined): CostBasisForCalculation {
    if (value && COST_BASIS_VALUES.includes(value as CostBasisForCalculation)) {
        return value as CostBasisForCalculation;
    }
    return "last_cost";
}

function parsePackageItemPrice(value: number | string | null | undefined): number {
    if (value == null) {
        return 0;
    }
    const parsed = typeof value === "number" ? value : Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
}

export function mapDetailPackageItemsToProductPackages(
    rows: ProductDetailPackageItemDto[] | null | undefined
): ProductPackage[] {
    if (!rows?.length) {
        return [];
    }

    return rows.map((row, index) => {
        const packagePrice = parsePackageItemPrice(row.packagePrice);
        const branches = Array.isArray(row.branchIds) ? [...row.branchIds] : [];

        if (row.type === "SERVICE") {
            return {
                id: `pkg-${row.id ?? index}`,
                type: "service",
                serviceName: (row.serviceName ?? "").trim(),
                quantity: 1,
                packagePrice,
                branches,
            };
        }

        const productLabel = (row.productName ?? row.productCode ?? "").trim();
        return {
            id: `pkg-${row.id ?? index}`,
            type: "article",
            articleId: row.productId != null ? String(row.productId) : undefined,
            articleName: productLabel || undefined,
            quantity: 1,
            packagePrice,
            branches,
        };
    });
}

function mapDetailPromotionsToDrafts(
    detail: ProductDetailDto,
    rows: ProductDetailPromotionDto[] | null | undefined
): ProductPromotionDraft[] {
    if (!rows?.length) {
        return [];
    }
    const productId = detail.id;
    const out: ProductPromotionDraft[] = [];
    for (const row of rows) {
        const promotionId = Number(row.promotionId);
        if (!Number.isFinite(promotionId)) {
            continue;
        }
        const basePayload = row.payload ?? ({} as SavePromotionPayload);
        const productIds = Array.from(
            new Set([...(basePayload.productIds ?? []), productId].filter((n) => Number.isFinite(n)))
        );
        out.push({
            id: `promo-${promotionId}`,
            isLiquidation: Boolean(row.isLiquidation),
            purchaseTypeCode: String(row.purchaseTypeCode ?? "").trim(),
            payload: normalizeSavePromotionPayload({
                ...basePayload,
                productIds,
            }),
        });
    }
    return out;
}

export function productDetailDtoToFormSnapshot(detail: ProductDetailDto): LoadedProductFormSnapshot {
    const warrantyIsAnnex = detail.warrantyType === "ANNEX_POLICY";

    const generalData: GeneralDataFormState = {
        departmentId: String(detail.departmentId),
        lineId: String(detail.lineId),
        code: detail.code ?? "",
        description: detail.description ?? "",
        shortName: detail.shortName ?? "",
        piecesCount: String(
            Number.isFinite(detail.pieceCount) && detail.pieceCount >= 1 ? detail.pieceCount : 1
        ),
        satProductServiceKey: detail.satProductServiceKey ?? "",
        satUnitOfMeasureKey: detail.satUnitOfMeasureKey ?? "",
        warrantyType: warrantyIsAnnex ? "policy" : "months",
        warrantyMonths: warrantyIsAnnex
            ? "0"
            : String(
                detail.warrantyType === "MONTHS" && Number.isFinite(detail.warrantyMonths)
                    ? detail.warrantyMonths
                    : 0
            ),
        warrantyPolicy:
            detail.warrantyType === "ANNEX_POLICY" ? (detail.warrantyPolicy ?? "") : "",
    };

    let suppliers: ProductSupplier[] = (detail.suppliers ?? []).map((s, index) => ({
        id: `supplier-${detail.id}-${s.supplierId}-${index}`,
        supplierId: s.supplierId,
        supplierName: (s.supplierName ?? "").trim() || `Supplier ${s.supplierId}`,
        isDefault: Boolean(s.isPrimary),
        supplierProductCode: s.supplierProductCode ?? undefined,
    }));
    if (suppliers.length > 0 && !suppliers.some((s) => s.isDefault)) {
        suppliers = suppliers.map((s, i) => ({ ...s, isDefault: i === 0 }));
    }

    const price = detail.price;
    const listCostInPesos = price?.listCost ?? 0;
    const listCostForInput =
        price?.currency === "USD" && price.exchangeRate > 0
            ? listCostInPesos / price.exchangeRate
            : listCostInPesos;
    const priceData: PriceFormState = {
        listCost: listCostForInput.toFixed(2),
        currency: price?.currency ?? "MXN",
        exchangeRate: (price?.exchangeRate ?? 1).toFixed(2),
        iva: String(price?.iva ?? 16),
        liquidation: Boolean(price?.liquidation),
        discontinued: Boolean(price?.discontinued),
        costBasisForCalculation: normalizeCostBasis(price?.costBasisForCalculation ?? undefined),
        lastCost: (price?.lastCost ?? 0).toFixed(2),
        averageCost: (price?.averageCost ?? 0).toFixed(2),
        lastEditedBy: (price?.lastEditedBy ?? "").trim(),
        lastEditedDate: (price?.lastEditedDate ?? "").trim(),
    };

    const basePrices: ProductBasePrice[] =
        price?.basePrices && price.basePrices.length > 0
            ? price.basePrices.map((bp, i) => ({
                id: bp.id ?? `bp-${detail.id}-${i}`,
                name: bp.name,
                marginPercent: bp.marginPercent,
                lastEditedBy: bp.lastEditedBy ?? undefined,
            }))
            : [...DEFAULT_PRODUCT_BASE_PRICES];

    return {
        generalData,
        suppliers,
        priceData,
        basePrices,
        galleryImages: (detail.images ?? []).map((img, index) => ({
            id: String(img.id ?? `img-${index}`),
            isPrimary: Boolean(img.isPrimary),
            imageUrl: img.imageUrl ?? "",
            previewUrl: img.previewUrl ?? "",
            sortOrder: img.sortOrder ?? index,
            file: null,
        })),
        packages: mapDetailPackageItemsToProductPackages(detail.packageItems),
        promotionDrafts: mapDetailPromotionsToDrafts(detail, detail.promotions),
    };
}

export async function getProductById(
    id: number
): Promise<ApiResult<ProductDetailDto>> {
    return get<ProductDetailDto>(`${PRODUCTS_BASE}/${id}`);
}

interface ProductCostHistoryApiEntry {
    id: string;
    date: string;
    price: number;
    changePercentage: number;
    orderId?: string;
    branchName?: string;
    notes?: string;
}

function mapProductCostHistoryEntry(
    row: ProductCostHistoryApiEntry
): CostHistoryEntry {
    const changePercentage = Number(row.changePercentage) || 0;
    return {
        id: String(row.id),
        date: row.date,
        price: Number(row.price) || 0,
        changePercentage: Math.abs(changePercentage),
        changeType: changePercentage >= 0 ? "increase" : "decrease",
        orderId: row.orderId,
        branchName: row.branchName,
        notes: row.notes,
    };
}

export async function getProductCostHistory(
    productId: number
): Promise<ApiResult<CostHistoryEntry[]>> {
    const result = await get<ProductCostHistoryApiEntry[]>(
        `${PRODUCTS_BASE}/${productId}/cost-history`
    );
    if (result.error) {
        return { data: null, error: result.error };
    }
    return {
        data: (result.data ?? []).map(mapProductCostHistoryEntry),
        error: null,
    };
}

export async function updateProduct(
    id: number,
    payload: CreateProductRequest,
    options?: { galleryFiles?: File[] }
): Promise<ApiResult<ProductDetailDto>> {
    const galleryFiles = options?.galleryFiles ?? [];
    if (galleryFiles.length > 0) {
        const formData = buildProductMultipartFormData(payload, galleryFiles);
        return patch<ProductDetailDto>(`${PRODUCTS_BASE}/${id}`, formData, {
            headers: { "Content-Type": "multipart/form-data" },
            timeout: MULTIPART_UPLOAD_TIMEOUT_MS,
        });
    }
    return patch<ProductDetailDto>(`${PRODUCTS_BASE}/${id}`, payload);
}

export interface ProductBranchAvailabilityItem {
    branchId: number;
    isAvailable: boolean;
}

export interface ProductBranchAvailabilityRow {
    id: number;
    branchId: number;
    minStock: number;
    maxStock: number | null;
    isAvailable: boolean;
}

export async function updateProductBranchesAvailability(
    productId: number,
    branches: ProductBranchAvailabilityItem[],
): Promise<ApiResult<ProductBranchAvailabilityRow[]>> {
    return patch<ProductBranchAvailabilityRow[]>(
        `${PRODUCTS_BASE}/${productId}/branches`,
        { branches },
    );
}

export interface ProductListItem {
    id: number;
    code: string;
    status: string;
    name: string;
    department: string;
    line: string;
    supplier: string | null;
    isDiscontinued?: boolean;
}
export interface GetProductsQueryParams {
    page: number;
    limit: number;
    search?: string;
    status?: string;
    [key: string]: unknown;
}

export async function getProducts(
    params: GetProductsQueryParams
): Promise<ApiResult<PaginatedRowsResponse<ProductListItem>>> {
    return get<PaginatedRowsResponse<ProductListItem>>(
        buildListUrl(PRODUCTS_BASE, params)
    );
}

export const PRODUCT_SEARCH_DEFAULT_LIMIT = 100;

/** Row shape returned by GET /products/search */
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
    if (data != null && typeof data === "object" && "rows" in data && Array.isArray((data as { rows: unknown }).rows) ) {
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

/** Row shape returned by GET /products/search-by-supplier */
export interface ProductBySupplierItem {
    id: number;
    code: string;
    shortName: string;
    previewImage: string | null;
    yearlySales: number;
    previousMonthSales: number;
    currentMonthSales: number;
    underRepair: number;
    inStock: number;
    pendingSupply: number;
    score: number;
    /** Solo con `destinationBranchId` (traspasos): capacidad de la sucursal destino. */
    destinationMinStock?: number;
    /** `null` = sin límite. */
    destinationMaxStock?: number | null;
    destinationStock?: number;
    destinationInTransit?: number;
    /** `null` = sin límite. Calculado por el back. */
    destinationRemaining?: number | null;
}

function normalizeProductsBySupplierResponse(
    data: unknown
): ProductBySupplierItem[] {
    if (Array.isArray(data)) {
        return data as ProductBySupplierItem[];
    }
    if (
        data != null &&
        typeof data === "object" &&
        "rows" in data &&
        Array.isArray((data as { rows: unknown }).rows)
    ) {
        return (data as { rows: ProductBySupplierItem[] }).rows;
    }
    return [];
}

/**
 * Returns the full catalog of products for a given supplier.
 * The endpoint is unfiltered on the server: any search/pagination
 * is expected to happen on the client.
 */
export async function getProductsBySupplier(
    supplierId: number
): Promise<ApiResult<ProductBySupplierItem[]>> {
    if (!Number.isFinite(supplierId) || supplierId <= 0) {
        return { data: [], error: null };
    }

    const result = await get<unknown>(`${PRODUCTS_BASE}/search-by-supplier`, {
        params: { supplierId },
    });

    if (result.error != null) {
        return { data: null, error: result.error };
    }

    return {
        data: normalizeProductsBySupplierResponse(result.data),
        error: null,
    };
}

export async function getProductsByBranch(
    branchId: number,
    destinationBranchId?: number,
    excludeOrderId?: number,
): Promise<ApiResult<ProductBySupplierItem[]>> {
    if (!Number.isFinite(branchId) || branchId <= 0) {
        return { data: [], error: null };
    }

    const result = await get<unknown>(`${PRODUCTS_BASE}/search-by-branch`, {
        params: {
            branchId,
            ...(destinationBranchId != null && destinationBranchId > 0
                ? { destinationBranchId }
                : {}),
            ...(excludeOrderId != null && excludeOrderId > 0
                ? { excludeOrderId }
                : {}),
        },
    });

    if (result.error != null) {
        return { data: null, error: result.error };
    }

    return {
        data: normalizeProductsBySupplierResponse(result.data),
        error: null,
    };
}
export interface ProductWarrantyTypeCatalogOption {
    value: string;
    label: string;
}

export interface CurrencyCatalogOption {
    value: string;
    label: string;
}

export interface ProductsCatalogData {
    warrantyTypes: ProductWarrantyTypeCatalogOption[];
    currencies: CurrencyCatalogOption[];
}

export async function getProductsCatalog(): Promise<
    ApiResult<ProductsCatalogData>
> {
    return get<ProductsCatalogData>(`${PRODUCTS_BASE}/catalog`);
}

export async function getProductsByLineIds(params: {
	page: number;
	limit: number;
	search?: string;
	lineIds?: number[];
	[key: string]: unknown;
}): Promise<ApiResult<PaginatedRowsResponse<ProductListItem> & { scopeTotal: number }>> {
	const lineIds = Array.isArray(params.lineIds) ? params.lineIds : [];
	return post(`${PRODUCTS_BASE}/by-lines`, {
		lineIds,
		page: params.page,
		limit: params.limit,
		search: params.search,
	});
}

export async function getProductsBySupplierIds(params: {
	page: number;
	limit: number;
	search?: string;
	supplierIds?: number[];
	[key: string]: unknown;
}): Promise<ApiResult<PaginatedRowsResponse<ProductListItem> & { scopeTotal: number }>> {
	const supplierIds = Array.isArray(params.supplierIds) ? params.supplierIds : [];
	return post(`${PRODUCTS_BASE}/by-suppliers`, {
		supplierIds,
		page: params.page,
		limit: params.limit,
		search: params.search,
	});
}
