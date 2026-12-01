// ============================================================================
// TYPES - Low rotation strategy (Liquidaciones)
// ============================================================================

export interface LowRotationSummaryStats {
  slowMovement: number;
  inLiquidation: number;
  totalInventory: number;
}

export interface DepartmentLowRotation {
  id: string;
  name: string;
  description: string;
  slowMovement: number;
  inLiquidation: number;
  totalInventory: number;
}

export interface PriceSuggestionOption {
  price: number;
  changePercent: number;
  direction: "up" | "down";
}

export interface PriceSuggestionItem {
  id: string;
  productName: string;
  sku: string;
  imageUrl?: string | null;
  suggestedPrice: number;
  changePercent: number;
  direction: "up" | "down";
  alternativePrices: PriceSuggestionOption[];
}

export interface LiquidatedProductItem {
  id: string;
  sku: string;
  productName: string;
  imageUrl?: string | null;
  originalPrice: number;
  liquidationPrice: number;
  discountPercent: number;
  stock: number;
  /** null for products discontinued before the history existed. */
  origin: LiquidationOrigin | null;
}

export interface LiquidationOrigin {
  automatic: boolean;
  date: string;
  /** Rule that sent it, e.g. "Menos de 2 ventas en 30 días". */
  rule: string | null;
  /** Low rotation discount it had before. */
  promotionPercent: number | null;
}

export interface PaginatedLiquidatedProducts {
  data: LiquidatedProductItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface LowRotationStrategyResponse {
  summary: LowRotationSummaryStats;
  departments: DepartmentLowRotation[];
}

export interface PaginatedPriceSuggestions {
  data: PriceSuggestionItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// ============================================================================
// DEPARTMENT DETAIL (liquidaciones/departamento/[id])
// ============================================================================

export type LiquidationRuleOperator = "less" | "greater";
export type LiquidationRulePeriod = "30" | "60" | "90";

export interface LiquidationRule {
  id: string;
  order: number;
  operator: LiquidationRuleOperator;
  value: number;
  periodDays: LiquidationRulePeriod;
  promotionPercent: number;
  autoDiscontinue: boolean;
}

export interface DepartmentDetail {
  id: string;
  name: string;
  rules: LiquidationRule[];
}

// ============================================================================
// RULE ACTIVITY (automation price change log)
// ============================================================================

export interface LiquidationRuleActivityEntry {
  id: string;
  date: string;
  productId: string;
  productName: string;
  sku: string;
  imageUrl?: string;
  previousPrice: number;
  newPrice: number;
}

export interface LiquidationRuleActivityResponse {
  ruleId: string;
  totalModified: number;
  entries: LiquidationRuleActivityEntry[];
}
