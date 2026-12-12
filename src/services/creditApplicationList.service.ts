import { get, post } from "@/lib/axios";
import type { ApiResult, PaginatedRowsResponse } from "@/lib/axios";
import { buildListUrl } from "@/lib/apiHelpers";

export type CreditApplicationStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "IN_REVIEW"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED";

export type CreditApplicationListStatusTab =
  | "all"
  | "draft"
  | "in_review"
  | "approved"
  | "rejected";

export type CreditApplicationSortField =
  | "id"
  | "requestedAt"
  | "fullName"
  | "status";

export type CreditApplicationSortOrder = "asc" | "desc";

export type CreditApplicationTypeCode = "NEW" | "LINE_INCREASE";

export interface CreditApplicationStatusTabCounts {
  all: number;
  draft: number;
  in_review: number;
  approved: number;
  rejected: number;
  [key: string]: number;
}

export interface CreditApplicationListItem {
  id: number;
  folio: string;
  status: CreditApplicationStatus;
  fullName: string;
  phone: string | null;
  requestedAt: string;
  formattedAddress: string | null;
  applicationTypeCode: string | null;
  applicationTypeName: string | null;
  approvedCreditLineAmount: number | null;
}

export interface GetCreditApplicationsParams {
  page: number;
  limit: number;
  search?: string;
  statusTab?: CreditApplicationListStatusTab;
  sortField?: CreditApplicationSortField;
  sortOrder?: CreditApplicationSortOrder;
  applicationTypeCode?: CreditApplicationTypeCode;
  dateFrom?: string;
  dateTo?: string;
}

export type GetCreditApplicationsResponse =
  PaginatedRowsResponse<CreditApplicationListItem> & {
    statusTabCounts?: CreditApplicationStatusTabCounts;
  };

export interface BulkDeleteCreditApplicationsResponse {
  deletedCount: number;
  skippedIds: number[];
}

const BASE = "/credit-applications";

export async function getCreditApplications(
  params: GetCreditApplicationsParams,
): Promise<ApiResult<GetCreditApplicationsResponse>> {
  return get<GetCreditApplicationsResponse>(buildListUrl(BASE, params));
}

export async function bulkDeleteCreditApplications(
  ids: number[],
): Promise<ApiResult<BulkDeleteCreditApplicationsResponse>> {
  return post<BulkDeleteCreditApplicationsResponse>(`${BASE}/bulk-delete`, {
    ids,
  });
}
