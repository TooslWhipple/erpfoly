import type { DateRangeSelectOption } from "@/components/DateRangePopover";

/**
 * Shared list-filter field definitions for the filter modal + chips pattern.
 * Pages declare fields with current applied values; the modal edits a draft
 * until the user clicks «Aplicar filtros».
 */

export interface ListFilterSelectOption {
  label: string;
  value: string;
}

export interface ListFilterSelectField {
  type: "select";
  id: string;
  label: string;
  options: ListFilterSelectOption[];
  value: string;
  /** Value that means "no filter" (no chip). Defaults to `""`. */
  emptyValue?: string;
}

export interface ListFilterMultiSelectField {
  type: "multiSelect";
  id: string;
  label: string;
  options: ListFilterSelectOption[];
  value: string[];
  /**
   * Selected set that means "no filter" (no chip).
   * Defaults to `[]`. Use `["all"]` when an "all" sentinel is present.
   */
  emptyValues?: string[];
  /** Optional "all" option value shown in the control (e.g. `"all"`). */
  allOptionValue?: string;
  allOptionLabel?: string;
}

export interface ListFilterDateRangeField {
  type: "dateRange";
  id: string;
  label: string;
  dateFrom: string;
  dateTo: string;
  options?: DateRangeSelectOption[];
  timeZone?: string;
}

export type ListFilterField =
  | ListFilterSelectField
  | ListFilterMultiSelectField
  | ListFilterDateRangeField;

export interface ListFilterChip {
  fieldId: string;
  label: string;
  displayValue: string;
}

export type ListFilterDateRangeValue = {
  dateFrom: string;
  dateTo: string;
};

/** Applied / draft map keyed by field `id`. */
export type ListFilterValues = Record<
  string,
  string | string[] | ListFilterDateRangeValue
>;
