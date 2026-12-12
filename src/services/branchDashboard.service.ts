import { api, get, unwrapOrThrow, type AxiosConfigWithSkipToast } from "@/lib/axios";
import { downloadBlob } from "@/lib/printing";
import type {
  BranchDashboardExportFormat,
  BranchDashboardPeriod,
  BranchDashboardResponse,
  BranchOption,
} from "@/types/branchDashboard.types";

const BASE = "/analytics/branches";

export async function getBranchDashboard(
  branchId: number,
  period: BranchDashboardPeriod,
): Promise<BranchDashboardResponse> {
  const query = new URLSearchParams({ from: period.from, to: period.to });
  return unwrapOrThrow(
    await get<BranchDashboardResponse>(
      `${BASE}/${branchId}/dashboard?${query.toString()}`,
    ),
  );
}

/** Branches whose dashboard the user may open (admins: all of them). */
export async function getDashboardBranches(): Promise<BranchOption[]> {
  return unwrapOrThrow(await get<BranchOption[]>(BASE));
}

/** Reads the API error message out of a blob error response. */
async function messageFromBlob(data: unknown, fallback: string): Promise<string> {
  if (!(data instanceof Blob)) return fallback;
  try {
    const json = JSON.parse(await data.text()) as {
      message?: string;
      error?: { message?: string };
    };
    return json.error?.message ?? json.message ?? fallback;
  } catch {
    return fallback;
  }
}

/** Downloads the dashboard as Excel or PDF, with the same figures as the screen. */
export async function downloadBranchDashboard(
  branchId: number,
  period: BranchDashboardPeriod,
  format: BranchDashboardExportFormat,
): Promise<void> {
  const fallback = "No se pudo descargar el análisis de la sucursal.";
  try {
    const response = await api.get(`${BASE}/${branchId}/dashboard/export`, {
      params: { ...period, format },
      responseType: "blob",
      skipGlobalErrorToast: true,
    } as AxiosConfigWithSkipToast);
    const disposition = response.headers["content-disposition"] as string | undefined;
    const filename =
      disposition?.match(/filename="?([^";]+)"?/)?.[1] ?? `analisis-sucursal.${format}`;
    downloadBlob(response.data as Blob, filename);
  } catch (error) {
    const data = (error as { response?: { data?: unknown } }).response?.data;
    throw new Error(await messageFromBlob(data, fallback));
  }
}
