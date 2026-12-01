import { get, unwrapOrThrow } from "@/lib/axios";
import type {
  BranchDashboardPeriod,
  BranchDashboardResponse,
} from "@/types/branchDashboard.types";

export async function getBranchDashboard(
  branchId: number,
  period: BranchDashboardPeriod,
): Promise<BranchDashboardResponse> {
  const query = new URLSearchParams({ from: period.from, to: period.to });
  return unwrapOrThrow(
    await get<BranchDashboardResponse>(
      `/analytics/branches/${branchId}/dashboard?${query.toString()}`,
    ),
  );
}
