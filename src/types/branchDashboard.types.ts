export interface BranchDashboardPeriod {
  from: string;
  to: string;
}

export interface BranchOption {
  id: number;
  name: string;
}

/** Same days of the previous month, or the period of equal length before. */
export type ComparisonKind = "previous_month" | "previous_period";
export type MarginStatusLevel = "optimal" | "in_range" | "below";
export type PerformanceLevel = "outstanding" | "good" | "regular" | "low" | "no_goal";
export type BranchDashboardExportFormat = "xlsx" | "pdf";

export interface BranchDashboardResponse {
  branch: { id: number; name: string };
  period: BranchDashboardPeriod;
  previousPeriod: BranchDashboardPeriod;
  comparison: ComparisonKind;
  sales: {
    total: number;
    previousTotal: number;
    /** null when the previous period had no sales. */
    changePercent: number | null;
    tickets: number;
  };
  /** Estimated with each product's current cost. */
  grossMargin: {
    percent: number;
    profit: number;
    /** Margin of the branch's zone, or of the whole company without zone. */
    benchmark: { scope: "zone" | "company"; name: string; percent: number };
    status: { level: MarginStatusLevel; label: string };
  };
  inventory: { value: number; units: number; products: number };
  portfolio: { balance: number; overdue: number };
  topLines: Array<{ lineId: number; name: string; amount: number }>;
  dailySales: Array<{ date: string; amount: number }>;
  topSellers: Array<{
    userId: number;
    name: string;
    amount: number;
    tickets: number;
    /** Converted quotations / quotations of the seller in the period. */
    conversionPercent: number | null;
    /** Monthly goals prorated to the period; null without a goal. */
    goal: number | null;
    attainmentPercent: number | null;
    performance: { level: PerformanceLevel; label: string };
  }>;
  topProducts: Array<{
    productId: number;
    sku: string;
    name: string;
    imageUrl: string | null;
    quantity: number;
    amount: number;
  }>;
  slowProducts: Array<{
    productId: number;
    sku: string;
    name: string;
    stock: number;
    /** null when it was never sold in this branch. */
    daysWithoutSale: number | null;
  }>;
}
