import {
  useCallback,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import {
  clearFieldValue,
  getEmptyValuesFromFields,
  getValuesFromFields,
} from "./buildActiveFilterChips";
import type { ListFilterField, ListFilterValues } from "./types";

export interface UseListFilterModalOptions {
  /** Field definitions with currently applied values. */
  fields: ListFilterField[];
  /**
   * Called when the user applies the draft or clears filters from chips.
   * The page should update its filter state from `values`.
   */
  onApply: (values: ListFilterValues) => void;
}

export interface UseListFilterModalResult {
  open: boolean;
  draft: ListFilterValues;
  setDraft: Dispatch<SetStateAction<ListFilterValues>>;
  openModal: () => void;
  closeModal: () => void;
  /** Reset draft only (inside the open modal). */
  resetDraft: () => void;
  /** Persist draft via `onApply` and close. */
  applyDraft: () => void;
  /** Clear one applied filter immediately (chip X). */
  removeField: (fieldId: string) => void;
  /** Clear all applied filters immediately. */
  clearAll: () => void;
}

/**
 * Manages filter-modal draft state: clone applied values on open,
 * apply only when confirmed. Chip remove / clear-all update applied immediately.
 */
export function useListFilterModal({
  fields,
  onApply,
}: UseListFilterModalOptions): UseListFilterModalResult {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<ListFilterValues>(() =>
    getValuesFromFields(fields),
  );

  const openModal = useCallback(() => {
    setDraft(structuredClone(getValuesFromFields(fields)));
    setOpen(true);
  }, [fields]);

  const closeModal = useCallback(() => {
    setOpen(false);
  }, []);

  const resetDraft = useCallback(() => {
    setDraft(getEmptyValuesFromFields(fields));
  }, [fields]);

  const applyDraft = useCallback(() => {
    onApply(draft);
    setOpen(false);
  }, [draft, onApply]);

  const removeField = useCallback(
    (fieldId: string) => {
      const current = getValuesFromFields(fields);
      onApply(clearFieldValue(fields, current, fieldId));
    },
    [fields, onApply],
  );

  const clearAll = useCallback(() => {
    onApply(getEmptyValuesFromFields(fields));
  }, [fields, onApply]);

  return {
    open,
    draft,
    setDraft,
    openModal,
    closeModal,
    resetDraft,
    applyDraft,
    removeField,
    clearAll,
  };
}
