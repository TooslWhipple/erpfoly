export type DeliveryCalendarZoneCatalogItem = {
  id: number;
  name: string;
  color: string;
  municipalityId: number;
  municipalityName: string;
};

export type DeliveryCapacityRuleZone = {
  id: number;
  name: string;
  municipalityName: string;
};

export type DeliveryCapacityWeekdayOverride = {
  dayOfWeek: number;
  maxPerDay: number;
};

export type DeliveryCapacityRule = {
  id: number;
  name: string;
  defaultMaxPerDay: number;
  status: "ACTIVE" | "INACTIVE";
  shippingZoneIds: number[];
  zones: DeliveryCapacityRuleZone[];
  weekdayOverrides: DeliveryCapacityWeekdayOverride[];
  createdAt: string;
  updatedAt: string | null;
};

export type CreateDeliveryCapacityRulePayload = {
  name: string;
  shippingZoneIds: number[];
  /** One entry per weekday (0 = Sunday … 6 = Saturday). */
  weekdayOverrides: DeliveryCapacityWeekdayOverride[];
};

export type UpdateDeliveryCapacityRulePayload = Partial<CreateDeliveryCapacityRulePayload> & {
  status?: "ACTIVE" | "INACTIVE";
};

export type DeliveryHoliday = {
  id: number;
  holidayDate: string;
  name: string;
  createdAt: string;
  updatedAt: string | null;
};

export type CreateDeliveryHolidayPayload = {
  holidayDate: string;
  name: string;
};

export type UpdateDeliveryHolidayPayload = Partial<CreateDeliveryHolidayPayload>;

export type GetDeliveryCapacityRulesParams = {
  page: number;
  limit: number;
  search?: string;
  status?: "ACTIVE" | "INACTIVE";
};

export type GetDeliveryHolidaysParams = {
  page: number;
  limit: number;
  search?: string;
  year?: number;
};
