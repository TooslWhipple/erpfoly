import dayjs from "@/lib/dayjs";
import {
  inferPresetFromDates,
  labelPeriodoPersonalizado,
  OPCIONES_FECHA_PRESET,
} from "@/components/DateRangePopover";
import type {
  ListFilterChip,
  ListFilterDateRangeValue,
  ListFilterField,
  ListFilterMultiSelectField,
  ListFilterValues,
} from "./types";

function formatDateRangeDisplay(
  dateFrom: string,
  dateTo: string,
  options = OPCIONES_FECHA_PRESET,
  timeZone?: string,
): string {
  const inferred = inferPresetFromDates(dateFrom, dateTo, options, timeZone);
  if (inferred) return inferred.label;

  const start = dateFrom ? dayjs(dateFrom) : null;
  const end = dateTo ? dayjs(dateTo) : null;
  if (start?.isValid() && end?.isValid()) {
    return labelPeriodoPersonalizado(start, end);
  }
  if (start?.isValid()) return start.format("DD/MM/YYYY");
  if (end?.isValid()) return end.format("DD/MM/YYYY");
  return [dateFrom, dateTo].filter(Boolean).join(" – ");
}

function normalizeIdList(values: string[]): string[] {
  return [...new Set(values.map(String))].sort();
}

function isSameIdSet(a: string[], b: string[]): boolean {
  const left = normalizeIdList(a);
  const right = normalizeIdList(b);
  if (left.length !== right.length) return false;
  return left.every((value, index) => value === right[index]);
}

export function getMultiSelectEmptyValues(
  field: Pick<ListFilterMultiSelectField, "emptyValues" | "allOptionValue">,
): string[] {
  if (field.emptyValues) return field.emptyValues;
  if (field.allOptionValue != null) return [String(field.allOptionValue)];
  return [];
}

export function isMultiSelectEmpty(
  value: string[],
  field: Pick<ListFilterMultiSelectField, "emptyValues" | "allOptionValue">,
): boolean {
  const emptyValues = getMultiSelectEmptyValues(field);
  if (value.length === 0) return emptyValues.length === 0;
  if (isSameIdSet(value, emptyValues)) return true;
  if (
    field.allOptionValue != null &&
    value.length === 1 &&
    String(value[0]) === String(field.allOptionValue)
  ) {
    return true;
  }
  return false;
}

function formatMultiSelectDisplay(
  field: ListFilterMultiSelectField,
): string | null {
  if (isMultiSelectEmpty(field.value, field)) return null;

  const selected = field.value.filter(
    (id) =>
      field.allOptionValue == null ||
      String(id) !== String(field.allOptionValue),
  );
  if (selected.length === 0) return null;
  if (selected.length === 1) {
    const option = field.options.find(
      (opt) => String(opt.value) === String(selected[0]),
    );
    return option?.label ?? String(selected[0]);
  }
  return `${selected.length} seleccionadas`;
}

/**
 * Builds removable chips for filters that are currently active
 * (select ≠ emptyValue, multiSelect with real selections, dateRange with bounds).
 */
export function buildActiveFilterChips(
  fields: ListFilterField[],
): ListFilterChip[] {
  const chips: ListFilterChip[] = [];

  for (const field of fields) {
    if (field.type === "select") {
      const emptyValue = field.emptyValue ?? "";
      if (field.value === emptyValue || field.value == null) continue;
      const option = field.options.find((opt) => opt.value === field.value);
      chips.push({
        fieldId: field.id,
        label: field.label,
        displayValue: option?.label ?? String(field.value),
      });
      continue;
    }

    if (field.type === "multiSelect") {
      const displayValue = formatMultiSelectDisplay(field);
      if (!displayValue) continue;
      chips.push({
        fieldId: field.id,
        label: field.label,
        displayValue,
      });
      continue;
    }

    if (!field.dateFrom && !field.dateTo) continue;
    chips.push({
      fieldId: field.id,
      label: field.label,
      displayValue: formatDateRangeDisplay(
        field.dateFrom,
        field.dateTo,
        field.options ?? OPCIONES_FECHA_PRESET,
        field.timeZone,
      ),
    });
  }

  return chips;
}

export function countActiveFilters(chips: ListFilterChip[]): number {
  return chips.length;
}

/** Snapshot of current field values for draft / apply payloads. */
export function getValuesFromFields(
  fields: ListFilterField[],
): ListFilterValues {
  const values: ListFilterValues = {};
  for (const field of fields) {
    if (field.type === "select") {
      values[field.id] = field.value;
    } else if (field.type === "multiSelect") {
      values[field.id] = [...field.value];
    } else {
      values[field.id] = {
        dateFrom: field.dateFrom,
        dateTo: field.dateTo,
      };
    }
  }
  return values;
}

/** Empty (cleared) values for every field — used by «Limpiar todo». */
export function getEmptyValuesFromFields(
  fields: ListFilterField[],
): ListFilterValues {
  const values: ListFilterValues = {};
  for (const field of fields) {
    if (field.type === "select") {
      values[field.id] = field.emptyValue ?? "";
    } else if (field.type === "multiSelect") {
      values[field.id] = [...getMultiSelectEmptyValues(field)];
    } else {
      values[field.id] = { dateFrom: "", dateTo: "" };
    }
  }
  return values;
}

/** Overlay draft/applied values onto field definitions for chips / modal. */
export function mergeFieldsWithValues(
  fields: ListFilterField[],
  values: ListFilterValues,
): ListFilterField[] {
  return fields.map((field) => {
    const next = values[field.id];
    if (field.type === "select") {
      if (typeof next === "string") {
        return { ...field, value: next };
      }
      return field;
    }
    if (field.type === "multiSelect") {
      if (Array.isArray(next)) {
        return { ...field, value: next.map(String) };
      }
      return field;
    }
    if (next && typeof next === "object" && "dateFrom" in next) {
      const range = next as ListFilterDateRangeValue;
      return {
        ...field,
        dateFrom: range.dateFrom,
        dateTo: range.dateTo,
      };
    }
    return field;
  });
}

/** Clear a single field to its empty value. */
export function clearFieldValue(
  fields: ListFilterField[],
  values: ListFilterValues,
  fieldId: string,
): ListFilterValues {
  const field = fields.find((f) => f.id === fieldId);
  if (!field) return values;
  if (field.type === "select") {
    return { ...values, [fieldId]: field.emptyValue ?? "" };
  }
  if (field.type === "multiSelect") {
    return { ...values, [fieldId]: [...getMultiSelectEmptyValues(field)] };
  }
  return { ...values, [fieldId]: { dateFrom: "", dateTo: "" } };
}
