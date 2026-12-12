"use client";

import { Button } from "@mui/material";
import { ListFilter, X } from "lucide-react";
import {
  ChipsRow,
  FilterChip,
  FilterCountBadge,
} from "./FilterModal.styles";
import type { ListFilterChip } from "./types";

export interface ActiveFilterChipsRowProps {
  chips: ListFilterChip[];
  /** Shown in the Filtros badge; typically `chips.length`. */
  activeCount: number;
  onOpenFilters: () => void;
  onClearAll: () => void;
  onRemoveChip: (fieldId: string) => void;
  disabled?: boolean;
  /** Button label. Defaults to «Filtros». */
  buttonLabel?: string;
}

/**
 * Toolbar row: «Filtros» button with active-count badge, applied chips,
 * and «Limpiar todo». Pair with {@link FilterModal}.
 */
export function ActiveFilterChipsRow({
  chips,
  activeCount,
  onOpenFilters,
  onClearAll,
  onRemoveChip,
  disabled = false,
  buttonLabel = "Filtros",
}: ActiveFilterChipsRowProps) {
  const hasChips = chips.length > 0;

  return (
    <ChipsRow>
      <Button
        type="button"
        variant="option"
        color="inherit"
        disabled={disabled}
        startIcon={<ListFilter size={16} />}
        onClick={onOpenFilters}
        sx={{ flexShrink: 0 }}
      >
        {buttonLabel}
        {activeCount > 0 ? (
          <FilterCountBadge aria-label={`${activeCount} filtros activos`}>
            {activeCount}
          </FilterCountBadge>
        ) : null}
      </Button>

      {chips.map((chip) => (
        <FilterChip
          key={chip.fieldId}
          label={`${chip.label}: ${chip.displayValue}`}
          onDelete={disabled ? undefined : () => onRemoveChip(chip.fieldId)}
          deleteIcon={<X size={14} aria-hidden />}
          disabled={disabled}
        />
      ))}

      {hasChips ? (
        <Button
          type="button"
          variant="text"
          color="primary"
          size="small"
          disabled={disabled}
          onClick={onClearAll}
          sx={{ textTransform: "none", fontWeight: 600, flexShrink: 0 }}
        >
          Limpiar todo
        </Button>
      ) : null}
    </ChipsRow>
  );
}
