import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  getBranchDashboard,
  getDashboardBranches,
} from "@/services/branchDashboard.service";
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
    // A 403 (branch not assigned) will not change by retrying.
    retry: 1,
  });
}

/** Branches the user may analyze; loaded only when the switcher opens. */
export function useDashboardBranches(enabled: boolean) {
  return useQuery({
    queryKey: [BRANCH_DASHBOARD_QUERY_KEY, "branches"],
    queryFn: getDashboardBranches,
    enabled,
    staleTime: 5 * 60_000,
  });
}
