import {
  del,
  get,
  patch,
  post,
  type ApiResult,
  type PaginatedRowsResponse,
} from "@/lib/axios";
import { buildListUrl } from "@/lib/apiHelpers";
import type {
  CreateDeliveryCapacityRulePayload,
  CreateDeliveryHolidayPayload,
  DeliveryCalendarZoneCatalogItem,
  DeliveryCapacityRule,
  DeliveryHoliday,
  GetDeliveryCapacityRulesParams,
  GetDeliveryHolidaysParams,
  UpdateDeliveryCapacityRulePayload,
  UpdateDeliveryHolidayPayload,
} from "@/types/delivery-calendar.types";

const BASE = "/delivery-calendar";

export async function getDeliveryCalendarShippingZones(): Promise<
  ApiResult<DeliveryCalendarZoneCatalogItem[]>
> {
  return get<DeliveryCalendarZoneCatalogItem[]>(`${BASE}/shipping-zones`);
}

export async function getDeliveryCapacityRules(
  params: GetDeliveryCapacityRulesParams,
): Promise<ApiResult<PaginatedRowsResponse<DeliveryCapacityRule>>> {
  return get<PaginatedRowsResponse<DeliveryCapacityRule>>(
    buildListUrl(`${BASE}/capacity-rules`, params),
  );
}

export async function createDeliveryCapacityRule(
  payload: CreateDeliveryCapacityRulePayload,
): Promise<ApiResult<DeliveryCapacityRule>> {
  return post<DeliveryCapacityRule>(`${BASE}/capacity-rules`, payload);
}

export async function updateDeliveryCapacityRule(
  id: number,
  payload: UpdateDeliveryCapacityRulePayload,
): Promise<ApiResult<DeliveryCapacityRule>> {
  return patch<DeliveryCapacityRule>(`${BASE}/capacity-rules/${id}`, payload);
}

export async function deleteDeliveryCapacityRule(
  id: number,
): Promise<ApiResult<DeliveryCapacityRule>> {
  return del<DeliveryCapacityRule>(`${BASE}/capacity-rules/${id}`);
}

export async function getDeliveryHolidays(
  params: GetDeliveryHolidaysParams,
): Promise<ApiResult<PaginatedRowsResponse<DeliveryHoliday>>> {
  return get<PaginatedRowsResponse<DeliveryHoliday>>(
    buildListUrl(`${BASE}/holidays`, params),
  );
}

export async function createDeliveryHoliday(
  payload: CreateDeliveryHolidayPayload,
): Promise<ApiResult<DeliveryHoliday>> {
  return post<DeliveryHoliday>(`${BASE}/holidays`, payload);
}

export async function updateDeliveryHoliday(
  id: number,
  payload: UpdateDeliveryHolidayPayload,
): Promise<ApiResult<DeliveryHoliday>> {
  return patch<DeliveryHoliday>(`${BASE}/holidays/${id}`, payload);
}

export async function deleteDeliveryHoliday(
  id: number,
): Promise<ApiResult<DeliveryHoliday>> {
  return del<DeliveryHoliday>(`${BASE}/holidays/${id}`);
}
