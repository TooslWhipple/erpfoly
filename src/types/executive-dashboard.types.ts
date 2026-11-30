export type ExecutiveKpiFormat = "currency" | "percent" | "multiplier";

export interface ExecutiveDashboardPeriod {
  year: number;
  month: number;
  startDate: string;
  endDate: string;
}

export interface ExecutiveKpiCardData {
  id: string;
  label: string;
  value: number;
  format: ExecutiveKpiFormat;
  changePercent?: number | null;
  changeLabel?: string;
  subtitle?: string;
  isWarning?: boolean;
  attentionPercent?: number;
}

export interface ProjectedCashFlowPoint {
  week: string;
  inflows: number;
  outflows: number;
}

export interface PurchaseVsSalesData {
  efficiencyPercent: number;
  totalPurchases: number;
  realSales: number;
  insight: string;
}

export interface BranchKpiRankingRow {
  rank: number;
  branchId: number;
  branchName: string;
  sales: number;
  marginPercent: number;
  collectionPercent: number;
}

export interface TopProductItem {
  productId: number;
  sku: string;
  name: string;
  department: string;
  imageUrl: string | null;
  quantity: number;
  amount: number;
}

export interface SlowMoverItem {
  productId: number;
  sku: string;
  name: string;
  department: string;
  branchName: string;
  stock: number;
  daysInInventory: number;
}

export interface ExecutiveDashboardResponse {
  period: ExecutiveDashboardPeriod;
  kpis: ExecutiveKpiCardData[];
  projectedCashFlow: ProjectedCashFlowPoint[];
  purchaseVsSales: PurchaseVsSalesData;
  branchRankings: BranchKpiRankingRow[];
  topProducts: TopProductItem[];
  slowMovers: SlowMoverItem[];
}

export interface ExecutiveDashboardQueryParams {
  year?: number;
  month?: number;
}
