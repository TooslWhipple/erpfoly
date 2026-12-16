import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { InputAdornment, Button, Stack, Grid } from "@mui/material";
import { Add as AddIcon } from "@mui/icons-material";
import { theme } from "@/styles/theme";
import { usePermissions } from "@/hooks/usePermissions";
import {
  TabsWrapper,
  TabsFadeEdge,
  StyledTabs,
  StyledTab,
  FiltersRow,
  TabsSlot,
  ToolbarSlot,
} from "./styles";
import { FormTextField } from "../Form";
import { FormSelect } from "../Form/FormSelect";
import { FieldLabel, FieldWrapper } from "../Form/FormSelect.styles";
import { DateRangeFilter } from "../DateRangePopover";
import type { DateRangeValue } from "../DateRangePopover";
import {
  ActiveFilterChipsRow,
  FilterModal,
  buildActiveFilterChips,
  countActiveFilters,
  useListFilterModal,
} from "../ListFilters";
import type { ListFilterField, ListFilterValues } from "../ListFilters";
import { Search, ChevronLeft, ChevronRight } from "lucide-react";

export interface TabOption {
  label: ReactNode;
  value: string;
  count?: number;
  textColor?: string;
}

export interface SelectFilterOption {
  label: string;
  value: string;
}

export interface ActionButtonConfig {
  label: string;
  onClick: () => void;
  variant?: "text" | "outlined" | "contained" | "option" | "white";
  color?:
    | "primary"
    | "secondary"
    | "error"
    | "warning"
    | "info"
    | "success"
    | "inherit";
  showIcon?: boolean;
  disabled?: boolean;
  permission?: string;
}

type TabFiltersLayout = "default" | "contained" | "fullWidth";

export type FilterLayoutMode = "inline" | "modal";

export interface SelectFilterConfig {
  options: SelectFilterOption[];
  value: string;
  onChange: (value: string) => void;
  label?: string;
  minWidth?: number;
}

interface TabFiltersProps {
  tabs: TabOption[];
  activeTab: string;
  onTabChange: (value: string) => void;
  /** contained: fills parent width; fullWidth: equal-width tabs. */
  layout?: TabFiltersLayout;
  disabled?: boolean;
  showSearch?: boolean;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  /** @deprecated Prefer selectFilters for multiple selects */
  selectFilter?: SelectFilterConfig;
  selectFilters?: SelectFilterConfig[];
  dateRangeFilter?: {
    dateFrom: string;
    dateTo: string;
    onChange: (range: DateRangeValue) => void;
    label?: string;
  };
  actions?: ActionButtonConfig[];
  /**
   * `inline` (default): selects/date range in the toolbar.
   * `modal`: Filtros button + chips + FilterModal (opt-in; no page changes unless used).
   */
  filterLayout?: FilterLayoutMode;
  /** Required when `filterLayout="modal"`. Declarative filter fields with applied values. */
  listFilterFields?: ListFilterField[];
  /** Persist values from the modal / chip clear actions. */
  onListFiltersApply?: (values: ListFilterValues) => void;
  /**
   * When using modal layout with tabs: hide the tab row so status lives in the modal.
   * Defaults to `true` when there are 2+ list filter fields.
   */
  hideTabsWhenModal?: boolean;
}

function formatTabLabel(tab: TabOption): ReactNode {
  return tab.count !== undefined ? `${tab.label} (${tab.count})` : tab.label;
}

function formatTabLabelText(tab: TabOption): string {
  const base = typeof tab.label === "string" ? tab.label : String(tab.label);
  return tab.count !== undefined ? `${base} (${tab.count})` : base;
}

function useTabsScrollFade(
  wrapperRef: RefObject<HTMLDivElement | null>,
  enabled: boolean,
  activeTab: string,
  tabsLength: number,
) {
  const [fadeLeft, setFadeLeft] = useState(false);
  const [fadeRight, setFadeRight] = useState(false);

  const updateFade = useCallback(() => {
    if (!enabled) {
      setFadeLeft(false);
      setFadeRight(false);
      return;
    }
    const scroller = wrapperRef.current?.querySelector(
      ".MuiTabs-scroller",
    ) as HTMLElement | null;
    if (!scroller) {
      setFadeLeft(false);
      setFadeRight(false);
      return;
    }
    const { scrollLeft, scrollWidth, clientWidth } = scroller;
    const maxScroll = scrollWidth - clientWidth;
    setFadeLeft(scrollLeft > 2);
    setFadeRight(maxScroll > 2 && scrollLeft < maxScroll - 2);
  }, [enabled, wrapperRef]);

  useLayoutEffect(() => {
    updateFade();
  }, [updateFade, activeTab, tabsLength]);

  useEffect(() => {
    if (!enabled) return;
    const wrapper = wrapperRef.current;
    const scroller = wrapper?.querySelector(
      ".MuiTabs-scroller",
    ) as HTMLElement | null;
    if (!scroller) return;

    updateFade();
    scroller.addEventListener("scroll", updateFade, { passive: true });

    const resizeObserver = new ResizeObserver(() => updateFade());
    resizeObserver.observe(scroller);
    if (wrapper) resizeObserver.observe(wrapper);

    return () => {
      scroller.removeEventListener("scroll", updateFade);
      resizeObserver.disconnect();
    };
  }, [enabled, updateFade, wrapperRef, activeTab, tabsLength]);

  return { fadeLeft, fadeRight };
}

function HorizontalTabs({
  tabs,
  activeTab,
  onTabChange,
  disabled,
  layout,
}: {
  tabs: TabOption[];
  activeTab: string;
  onTabChange: (value: string) => void;
  disabled: boolean;
  layout: TabFiltersLayout;
}) {
  const isFullWidthLayout = layout === "fullWidth";
  const isContainedLayout = layout === "contained";
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { fadeLeft, fadeRight } = useTabsScrollFade(
    wrapperRef,
    !isFullWidthLayout,
    activeTab,
    tabs.length,
  );

  return (
    <TabsWrapper
      ref={wrapperRef}
      contained={isContainedLayout}
      fullWidth={isFullWidthLayout}
    >
      {fadeLeft ? (
        <TabsFadeEdge side="left">
          <ChevronLeft size={14} strokeWidth={2} aria-hidden />
        </TabsFadeEdge>
      ) : null}
      {fadeRight ? (
        <TabsFadeEdge side="right">
          <ChevronRight size={14} strokeWidth={2} aria-hidden />
        </TabsFadeEdge>
      ) : null}
      <StyledTabs
        value={activeTab}
        onChange={(_, newValue) => {
          if (disabled) return;
          onTabChange(newValue);
        }}
        variant={isFullWidthLayout ? "fullWidth" : "scrollable"}
        scrollButtons={false}
        allowScrollButtonsMobile={false}
        fullWidth={isFullWidthLayout}
        sx={disabled ? { pointerEvents: "none", opacity: 0.6 } : undefined}
      >
        {tabs.map((tab) => (
          <StyledTab
            key={tab.value}
            dense={isContainedLayout}
            equalWidth={isFullWidthLayout}
            label={formatTabLabel(tab)}
            value={tab.value}
            title={formatTabLabelText(tab)}
            sx={
              tab.textColor
                ? {
                    color: tab.textColor,
                    "&.Mui-selected": { color: tab.textColor },
                  }
                : undefined
            }
          />
        ))}
      </StyledTabs>
    </TabsWrapper>
  );
}

export function TabFilters({
  tabs,
  activeTab,
  onTabChange,
  layout = "default",
  disabled = false,
  showSearch = false,
  searchValue = "",
  onSearchChange,
  searchPlaceholder = "Buscar",
  selectFilter,
  selectFilters,
  dateRangeFilter,
  actions,
  filterLayout = "inline",
  listFilterFields,
  onListFiltersApply,
  hideTabsWhenModal,
}: TabFiltersProps) {
  const { hasPermission } = usePermissions();

  const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    onSearchChange?.(event.target.value);
  };

  const visibleActions = actions?.filter(
    (action) => !action.permission || hasPermission(action.permission),
  );
  const hasActions = Boolean(visibleActions && visibleActions.length > 0);
  const singleAction = hasActions && visibleActions!.length === 1;
  const isContainedLayout = layout === "contained";
  const resolvedSelectFilters = [
    ...(selectFilters ?? []),
    ...(selectFilter ? [selectFilter] : []),
  ];
  const isModalLayout =
    filterLayout === "modal" &&
    Boolean(listFilterFields && listFilterFields.length > 0 && onListFiltersApply);

  const modalFields = listFilterFields ?? [];
  const handleModalApply = onListFiltersApply ?? (() => undefined);

  const {
    open: filterModalOpen,
    draft: filterDraft,
    setDraft: setFilterDraft,
    openModal: openFilterModal,
    closeModal: closeFilterModal,
    resetDraft: resetFilterDraft,
    applyDraft: applyFilterDraft,
    removeField: removeFilterField,
    clearAll: clearAllFilters,
  } = useListFilterModal({
    fields: modalFields,
    onApply: handleModalApply,
  });

  const activeFilterChips = useMemo(
    () => (isModalLayout ? buildActiveFilterChips(modalFields) : []),
    [isModalLayout, modalFields],
  );
  const activeFilterCount = countActiveFilters(activeFilterChips);

  const shouldHideTabs =
    isModalLayout &&
    (hideTabsWhenModal ?? modalFields.length >= 2);

  const hasSelectFilters = !isModalLayout && resolvedSelectFilters.length > 0;
  const hasDateRangeFilter = !isModalLayout && Boolean(dateRangeFilter);
  const hasInlineFilters = hasSelectFilters || hasDateRangeFilter;
  const hasModalFilters = isModalLayout;
  const hasTools = showSearch || hasActions;
  const hasToolbar = hasInlineFilters || hasModalFilters || hasTools;
  const showTabs = tabs.length > 0 && !shouldHideTabs;

  if (showTabs && !hasToolbar) {
    return (
      <Stack
        sx={{
          width: "100%",
          maxWidth: "100%",
          minWidth: 0,
          alignItems: {
            xs: isContainedLayout ? "stretch" : "flex-start",
            sm: "flex-start",
          },
        }}
      >
        <HorizontalTabs
          tabs={tabs}
          activeTab={activeTab}
          onTabChange={onTabChange}
          disabled={disabled}
          layout={isContainedLayout ? "contained" : layout}
        />
      </Stack>
    );
  }

  return (
    <FiltersRow>
      {showTabs ? (
        <TabsSlot
          fullRow={layout === "fullWidth"}
          fullRowOnMobile={isContainedLayout}
        >
          <HorizontalTabs
            tabs={tabs}
            activeTab={activeTab}
            onTabChange={onTabChange}
            disabled={disabled}
            layout={layout}
          />
        </TabsSlot>
      ) : null}

      {hasToolbar ? (
        <ToolbarSlot>
          <Grid
            container
            spacing={1.5}
            alignItems="flex-end"
            sx={{ width: "100%", minWidth: 0 }}
          >
            {isModalLayout ? (
              <Grid size={{ xs: 12, sm: "grow" }} sx={{ minWidth: 0, maxWidth: "100%" }}>
                <ActiveFilterChipsRow
                  chips={activeFilterChips}
                  activeCount={activeFilterCount}
                  onOpenFilters={openFilterModal}
                  onClearAll={clearAllFilters}
                  onRemoveChip={removeFilterField}
                  disabled={disabled}
                />
                <FilterModal
                  open={filterModalOpen}
                  onClose={closeFilterModal}
                  fields={modalFields}
                  draftValues={filterDraft}
                  onDraftChange={setFilterDraft}
                  onClearDraft={resetFilterDraft}
                  onApply={applyFilterDraft}
                />
              </Grid>
            ) : null}

            {!isModalLayout
              ? resolvedSelectFilters.map((filter, index) => (
                  <Grid
                    key={`${filter.label ?? "filter"}-${index}`}
                    size={{ xs: 6, sm: "auto" }}
                    sx={{
                      minWidth: { sm: filter.minWidth ?? 160 },
                      maxWidth: "100%",
                    }}
                  >
                    <FormSelect
                      label={filter.label}
                      options={filter.options}
                      value={filter.value}
                      onChange={(event) =>
                        filter.onChange(String(event.target.value))
                      }
                      size="small"
                      fullWidth
                    />
                  </Grid>
                ))
              : null}

            {!isModalLayout && dateRangeFilter ? (
              <Grid
                size={{ xs: 6, sm: "auto" }}
                sx={{ minWidth: { sm: 180 }, maxWidth: "100%" }}
              >
                <FieldWrapper>
                  {dateRangeFilter.label ? (
                    <FieldLabel>{dateRangeFilter.label}</FieldLabel>
                  ) : null}
                  <DateRangeFilter
                    compact
                    dateFrom={dateRangeFilter.dateFrom}
                    dateTo={dateRangeFilter.dateTo}
                    onChange={dateRangeFilter.onChange}
                    label={
                      dateRangeFilter.dateFrom || dateRangeFilter.dateTo
                        ? undefined
                        : "Seleccionar"
                    }
                  />
                </FieldWrapper>
              </Grid>
            ) : null}

            {hasTools ? (
              <Grid
                size={{ xs: 12, sm: "auto" }}
                sx={{
                  ml: { sm: "auto" },
                  minWidth: 0,
                  maxWidth: "100%",
                }}
              >
                <Grid
                  container
                  spacing={1}
                  alignItems="flex-end"
                  justifyContent={{ xs: "flex-start", sm: "flex-end" }}
                  sx={{ width: "100%", minWidth: 0 }}
                >
                  {showSearch ? (
                    <Grid
                      size={{ xs: 6, sm: "auto" }}
                      sx={{
                        minWidth: { sm: singleAction ? 220 : 240 },
                        maxWidth: { sm: 320 },
                        flex: { sm: 1 },
                      }}
                    >
                      <FormTextField
                        placeholder={searchPlaceholder}
                        value={searchValue}
                        onChange={handleSearchChange}
                        fullWidth
                        size="small"
                        InputProps={{
                          startAdornment: (
                            <InputAdornment position="start">
                              <Search
                                size={18}
                                color={theme.palette.text.secondary}
                              />
                            </InputAdornment>
                          ),
                        }}
                      />
                    </Grid>
                  ) : null}
                  {hasActions
                    ? visibleActions!.map((action, index) => (
                        <Grid
                          key={`${action.label}-${index}`}
                          size={{ xs: 6, sm: "auto" }}
                          sx={{ minWidth: 0, maxWidth: "100%", flexShrink: 0 }}
                        >
                          <Button
                            fullWidth
                            variant={action.variant ?? "contained"}
                            color={action.color ?? "primary"}
                            onClick={action.onClick}
                            disabled={action.disabled}
                            startIcon={
                              action.showIcon ? <AddIcon /> : undefined
                            }
                            sx={{ whiteSpace: "nowrap" }}
                          >
                            {action.label}
                          </Button>
                        </Grid>
                      ))
                    : null}
                </Grid>
              </Grid>
            ) : null}
          </Grid>
        </ToolbarSlot>
      ) : null}
    </FiltersRow>
  );
}
