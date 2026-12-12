"use client";

import { useMemo, useRef, useState } from "react";
import {
  Checkbox,
  Dialog,
  Button,
  ListItemText,
  MenuItem,
  OutlinedInput,
  Select,
  type SelectChangeEvent,
} from "@mui/material";
import { Close as CloseIcon } from "@mui/icons-material";
import { ListFilter } from "lucide-react";
import type { Dayjs } from "dayjs";
import { FormSelect } from "@/components/Form";
import {
  DateRangeFilterPopover,
  OPCIONES_FECHA_PRESET,
  PRESET_PERIODO,
  computePresetRange,
  formatRangeForApi,
  inferPresetFromDates,
  type PresetFechaId,
} from "@/components/DateRangePopover";
import {
  CloseButton,
  DialogContent,
  FieldControl,
  FieldLabel,
  FieldRow,
  FieldsBody,
  IconBadge,
  ModalActions,
  ModalDescription,
  ModalHeader,
  ModalHeaderContent,
  ModalTextBlock,
  ModalTitle,
} from "./FilterModal.styles";
import {
  getMultiSelectEmptyValues,
  isMultiSelectEmpty,
  mergeFieldsWithValues,
} from "./buildActiveFilterChips";
import type {
  ListFilterDateRangeValue,
  ListFilterField,
  ListFilterMultiSelectField,
  ListFilterValues,
} from "./types";

const ICON_SIZE = 22;

export interface FilterModalProps {
  open: boolean;
  onClose: () => void;
  /** Schema + metadata; current values come from `draftValues`. */
  fields: ListFilterField[];
  draftValues: ListFilterValues;
  onDraftChange: (values: ListFilterValues) => void;
  /** Persist draft and close (caller usually closes via hook). */
  onApply: () => void;
  /** Reset draft to empty values (does not close). */
  onClearDraft: () => void;
  title?: string;
  description?: string;
}

function isDateRangeValue(
  value: ListFilterValues[string] | undefined,
): value is ListFilterDateRangeValue {
  return Boolean(
    value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      "dateFrom" in value,
  );
}

function MultiSelectDraftControl({
  field,
  value,
  onChange,
}: {
  field: ListFilterMultiSelectField;
  value: string[];
  onChange: (next: string[]) => void;
}) {
  const allOptionValue = field.allOptionValue;
  const optionValues = field.options.map((opt) => String(opt.value));
  const selectedWithoutAll = value.filter(
    (id) => allOptionValue == null || String(id) !== String(allOptionValue),
  );
  const allSelected =
    optionValues.length > 0 &&
    optionValues.every((id) => selectedWithoutAll.includes(id));

  const handleChange = (event: SelectChangeEvent<string[]>) => {
    const raw = event.target.value;
    const next = typeof raw === "string" ? raw.split(",") : raw.map(String);

    if (allOptionValue != null && next.includes(String(allOptionValue))) {
      const wasAllSelected = value.includes(String(allOptionValue)) || allSelected;
      if (wasAllSelected && next.includes(String(allOptionValue))) {
        // Toggled off "all" by picking a concrete option, or re-selected all.
        const withoutAll = next.filter((id) => id !== String(allOptionValue));
        if (withoutAll.length === 0 || withoutAll.length === optionValues.length) {
          onChange(getMultiSelectEmptyValues(field));
          return;
        }
        onChange(withoutAll);
        return;
      }
      onChange(getMultiSelectEmptyValues(field));
      return;
    }

    if (
      allOptionValue != null &&
      next.length === optionValues.length &&
      optionValues.every((id) => next.includes(id))
    ) {
      onChange(getMultiSelectEmptyValues(field));
      return;
    }

    onChange(next);
  };

  const displaySelected = isMultiSelectEmpty(value, field)
    ? allOptionValue != null
      ? [String(allOptionValue)]
      : []
    : selectedWithoutAll;

  const selectOptions =
    allOptionValue != null
      ? [
          {
            value: String(allOptionValue),
            label: field.allOptionLabel ?? "Todos",
          },
          ...field.options,
        ]
      : field.options;

  return (
    <Select
      multiple
      fullWidth
      size="small"
      displayEmpty
      value={displaySelected}
      onChange={handleChange}
      input={<OutlinedInput />}
      renderValue={(selected) => {
        const ids = selected as string[];
        if (
          ids.length === 0 ||
          (allOptionValue != null &&
            ids.length === 1 &&
            ids[0] === String(allOptionValue)) ||
          allSelected
        ) {
          return field.allOptionLabel ?? field.label;
        }
        if (ids.length === 1) {
          const option = selectOptions.find(
            (opt) => String(opt.value) === String(ids[0]),
          );
          return option?.label ?? ids[0];
        }
        return `${ids.length} seleccionadas`;
      }}
      inputProps={{ "aria-label": field.label }}
      MenuProps={{ PaperProps: { sx: { maxHeight: 320 } } }}
    >
      {selectOptions.map((option) => {
        const optionId = String(option.value);
        const checked =
          allOptionValue != null && optionId === String(allOptionValue)
            ? allSelected || value.includes(String(allOptionValue))
            : selectedWithoutAll.includes(optionId) || allSelected;
        return (
          <MenuItem key={optionId} value={optionId}>
            <Checkbox checked={checked} size="small" />
            <ListItemText primary={option.label} />
          </MenuItem>
        );
      })}
    </Select>
  );
}

function DateRangeDraftControl({
  fieldId,
  label,
  dateFrom,
  dateTo,
  options = OPCIONES_FECHA_PRESET,
  timeZone,
  onChange,
}: {
  fieldId: string;
  label: string;
  dateFrom: string;
  dateTo: string;
  options?: typeof OPCIONES_FECHA_PRESET;
  timeZone?: string;
  onChange: (range: ListFilterDateRangeValue) => void;
}) {
  const selectRef = useRef<HTMLDivElement>(null);
  const [popoverOpen, setPopoverOpen] = useState(false);

  const hasRange = Boolean(dateFrom || dateTo);
  const inferred = useMemo(
    () => inferPresetFromDates(dateFrom, dateTo, options, timeZone),
    [dateFrom, dateTo, options, timeZone],
  );

  const selectValue = hasRange ? (inferred?.value ?? PRESET_PERIODO) : "";

  const handleSelectChange = (raw: string) => {
    if (!raw) {
      onChange({ dateFrom: "", dateTo: "" });
      return;
    }
    if (raw === PRESET_PERIODO) {
      setPopoverOpen(true);
      return;
    }
    const range = computePresetRange(
      raw as Exclude<PresetFechaId, typeof PRESET_PERIODO>,
      timeZone,
    );
    const formatted = formatRangeForApi(range.startDate, range.endDate);
    onChange({ dateFrom: formatted.startDate, dateTo: formatted.endDate });
  };

  const handlePopoverConfirm = (range: {
    startDate: Dayjs;
    endDate: Dayjs;
  }) => {
    const formatted = formatRangeForApi(range.startDate, range.endDate);
    onChange({ dateFrom: formatted.startDate, dateTo: formatted.endDate });
    setPopoverOpen(false);
  };

  const handlePopoverClear = () => {
    onChange({ dateFrom: "", dateTo: "" });
    setPopoverOpen(false);
  };

  return (
    <>
      <FormSelect
        ref={selectRef}
        size="small"
        fullWidth
        displayEmpty
        placeholder={label}
        options={options.map((opt) => ({
          value: opt.value,
          label: opt.label,
        }))}
        value={selectValue}
        onChange={(event) => handleSelectChange(String(event.target.value))}
        renderValue={(selected) => {
          const value = String(selected ?? "");
          if (!value) {
            return label;
          }
          if (inferred) return inferred.label;
          const option = options.find((opt) => opt.value === value);
          return option?.label ?? value;
        }}
        inputProps={{ "aria-label": label, id: `filter-date-${fieldId}` }}
      />
      <DateRangeFilterPopover
        open={popoverOpen}
        anchorEl={selectRef.current}
        onClose={() => setPopoverOpen(false)}
        onConfirm={handlePopoverConfirm}
        onClear={handlePopoverClear}
        initialRange={{
          startDate: dateFrom || null,
          endDate: dateTo || null,
        }}
        title="Seleccionar periodo"
        description="Elige la fecha de inicio y fin del rango."
      />
    </>
  );
}

/**
 * Modal to pick list filters. Edits a draft until «Aplicar filtros».
 *
 * @example
 * ```tsx
 * <FilterModal
 *   open={open}
 *   onClose={closeModal}
 *   fields={fields}
 *   draftValues={draft}
 *   onDraftChange={setDraft}
 *   onClearDraft={resetDraft}
 *   onApply={applyDraft}
 * />
 * ```
 */
export function FilterModal({
  open,
  onClose,
  fields,
  draftValues,
  onDraftChange,
  onApply,
  onClearDraft,
  title = "Filtrar",
  description = "Elige los filtros y haz clic en «Aplicar» para filtrar los resultados",
}: FilterModalProps) {
  const draftFields = useMemo(
    () => mergeFieldsWithValues(fields, draftValues),
    [fields, draftValues],
  );

  const updateSelect = (fieldId: string, value: string) => {
    onDraftChange({ ...draftValues, [fieldId]: value });
  };

  const updateMultiSelect = (fieldId: string, value: string[]) => {
    onDraftChange({ ...draftValues, [fieldId]: value });
  };

  const updateDateRange = (fieldId: string, range: ListFilterDateRangeValue) => {
    onDraftChange({ ...draftValues, [fieldId]: range });
  };

  return (
    <Dialog
      open={open}
      onClose={(_event, reason) => {
        if (reason === "backdropClick" || reason === "escapeKeyDown") {
          onClose();
        }
      }}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: 2,
          maxWidth: 520,
          maxHeight: "90vh",
        },
      }}
    >
      <DialogContent>
        <ModalHeader>
          <ModalHeaderContent>
            <IconBadge aria-hidden>
              <ListFilter size={ICON_SIZE} />
            </IconBadge>
            <ModalTextBlock>
              <ModalTitle>{title}</ModalTitle>
              <ModalDescription>{description}</ModalDescription>
            </ModalTextBlock>
          </ModalHeaderContent>
          <CloseButton onClick={onClose} size="small" aria-label="Cerrar">
            <CloseIcon fontSize="small" />
          </CloseButton>
        </ModalHeader>

        <FieldsBody>
          {draftFields.map((field) => {
            if (field.type === "select") {
              return (
                <FieldRow key={field.id}>
                  <FieldLabel>{field.label}</FieldLabel>
                  <FieldControl>
                    <FormSelect
                      id={`filter-select-${field.id}`}
                      size="small"
                      fullWidth
                      displayEmpty
                      placeholder={field.label}
                      options={field.options}
                      value={field.value}
                      onChange={(event) =>
                        updateSelect(field.id, String(event.target.value))
                      }
                      inputProps={{ "aria-label": field.label }}
                    />
                  </FieldControl>
                </FieldRow>
              );
            }

            if (field.type === "multiSelect") {
              const raw = draftValues[field.id];
              const multiValue = Array.isArray(raw)
                ? raw.map(String)
                : field.value;
              return (
                <FieldRow key={field.id}>
                  <FieldLabel>{field.label}</FieldLabel>
                  <FieldControl>
                    <MultiSelectDraftControl
                      field={field}
                      value={multiValue}
                      onChange={(next) => updateMultiSelect(field.id, next)}
                    />
                  </FieldControl>
                </FieldRow>
              );
            }

            const rangeValue = draftValues[field.id];
            const range = isDateRangeValue(rangeValue)
              ? rangeValue
              : { dateFrom: field.dateFrom, dateTo: field.dateTo };

            return (
              <FieldRow key={field.id}>
                <FieldLabel>{field.label}</FieldLabel>
                <FieldControl>
                  <DateRangeDraftControl
                    fieldId={field.id}
                    label={field.label}
                    dateFrom={range.dateFrom}
                    dateTo={range.dateTo}
                    options={field.options}
                    timeZone={field.timeZone}
                    onChange={(next) => updateDateRange(field.id, next)}
                  />
                </FieldControl>
              </FieldRow>
            );
          })}
        </FieldsBody>

        <ModalActions>
          <Button
            type="button"
            variant="outlined"
            color="primary"
            onClick={onClearDraft}
          >
            Limpiar todo
          </Button>
          <Button
            type="button"
            variant="contained"
            color="primary"
            onClick={onApply}
          >
            Aplicar filtros
          </Button>
        </ModalActions>
      </DialogContent>
    </Dialog>
  );
}
