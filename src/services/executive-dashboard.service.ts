import { get, unwrapOrThrow } from "@/lib/axios";
import type {
  ExecutiveDashboardQueryParams,
  ExecutiveDashboardResponse,
} from "@/types/executive-dashboard.types";

export async function getExecutiveDashboard(
  params?: ExecutiveDashboardQueryParams,
): Promise<ExecutiveDashboardResponse> {
  const query = new URLSearchParams();
  if (params?.year) query.set("year", String(params.year));
  if (params?.month) query.set("month", String(params.month));
  const qs = query.toString();

  return unwrapOrThrow(
    await get<ExecutiveDashboardResponse>(
      `/analytics/executive-dashboard${qs ? `?${qs}` : ""}`,
    ),
  );
}
