export interface BranchDashboardPeriod {
  from: string;
  to: string;
}

export interface BranchDashboardResponse {
  branch: { id: number; name: string };
  period: BranchDashboardPeriod;
  previousPeriod: BranchDashboardPeriod;
  sales: {
    total: number;
    previousTotal: number;
    /** null when the previous period had no sales. */
    changePercent: number | null;
    tickets: number;
  };
  /** Estimated with each product's current cost. */
  grossMargin: { percent: number; profit: number };
  inventory: { value: number; units: number; products: number };
  portfolio: { balance: number; overdue: number };
  topLines: Array<{ lineId: number; name: string; amount: number }>;
  dailySales: Array<{ date: string; amount: number }>;
  topSellers: Array<{
    userId: number;
    name: string;
    amount: number;
    tickets: number;
    /** Pending definition (FOLY-250): null for now. */
    conversionPercent: number | null;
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
