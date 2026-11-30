import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getExecutiveDashboard } from "@/services/executive-dashboard.service";
import type { ExecutiveDashboardQueryParams } from "@/types/executive-dashboard.types";

export const EXECUTIVE_DASHBOARD_QUERY_KEY = "executive-dashboard";

export function useExecutiveDashboard(params?: ExecutiveDashboardQueryParams) {
  return useQuery({
    queryKey: [EXECUTIVE_DASHBOARD_QUERY_KEY, params?.year ?? null, params?.month ?? null],
    queryFn: () => getExecutiveDashboard(params),
    placeholderData: keepPreviousData,
  });
}
