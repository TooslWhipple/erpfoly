import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getBranchDashboard } from "@/services/branchDashboard.service";
import type { BranchDashboardPeriod } from "@/types/branchDashboard.types";

export const BRANCH_DASHBOARD_QUERY_KEY = "branch-dashboard";

export function useBranchDashboard(
  branchId: number,
  period: BranchDashboardPeriod,
) {
  return useQuery({
    queryKey: [BRANCH_DASHBOARD_QUERY_KEY, branchId, period.from, period.to],
    queryFn: () => getBranchDashboard(branchId, period),
    enabled: branchId > 0,
    placeholderData: keepPreviousData,
    // The aggregates take ~1 s on big branches: do not refetch on every focus.
    staleTime: 60_000,
  });
}
