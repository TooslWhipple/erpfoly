import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Alert, Stack, TextField, Typography } from "@mui/material";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import {
  Title,
  TableCrud,
  TabFilters,
  ConfirmModal,
  ModalFormZod,
  FormDatePicker,
} from "@/components";
import type { Column, RowAction, StatusChipVariant } from "@/components/TableCrud";
import { FormField } from "@/forms";
import {
  defineFormFields,
  messages,
  schemas,
  type SchemaInputFromFields,
  type SchemaOutputFromFields,
} from "@/forms";
import type { AutocompleteItem } from "@/forms";
import { usePaginatedList } from "@/hooks/usePaginatedList";
import { useDebouncedInput } from "@/hooks/useDebouncedValue";
import { useSnackbarStore } from "@/store/useSnackbarStore";
import {
  createDeliveryCapacityRule,
  createDeliveryHoliday,
  deleteDeliveryCapacityRule,
  deleteDeliveryHoliday,
  getDeliveryCalendarShippingZones,
  getDeliveryCapacityRules,
  getDeliveryHolidays,
  updateDeliveryCapacityRule,
  updateDeliveryHoliday,
} from "@/services/delivery-calendar.service";
import type {
  DeliveryCapacityRule,
  DeliveryCapacityWeekdayOverride,
  DeliveryHoliday,
} from "@/types/delivery-calendar.types";
import {
  CATALOG_DELIVERY_CALENDAR_CREATE,
  CATALOG_DELIVERY_CALENDAR_DELETE,
  CATALOG_DELIVERY_CALENDAR_UPDATE,
} from "@/lib/permissions";

const SEARCH_DEBOUNCE_MS = 300;

const WEEKDAY_LABELS = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
] as const;

type CalendarTab = "capacity" | "holidays";

const MAIN_TABS: { value: CalendarTab; label: string }[] = [
  { value: "capacity", label: "Capacidad por zonas" },
  { value: "holidays", label: "Días festivos" },
];

const ESTATUS_CHIP_LABELS: Record<string, string> = {
  ACTIVE: "Activo",
  INACTIVE: "Inactivo",
};

const ESTATUS_CHIP_VARIANTS: Record<string, StatusChipVariant> = {
  ACTIVE: "success",
  INACTIVE: "error",
};

type RuleFormShape = {
  name: string;
  shippingZoneIds: (string | number)[];
};

function buildRuleFields(zoneItems: AutocompleteItem[]) {
  return defineFormFields<RuleFormShape>()([
    {
      name: "name",
      schema: schemas
        .requiredString(2, "El nombre es requerido")
        .max(128, messages.string.max(128)),
      label: "Nombre",
      type: "text",
      placeholder: "Ej. Ruta norte",
    },
    {
      name: "shippingZoneIds",
      schema: z
        .array(z.union([z.string(), z.number()]))
        .min(1, "Selecciona al menos una zona de envío"),
      label: "Zonas de envío",
      type: "autocomplete",
      placeholder: "Buscar zonas...",
      items: zoneItems,
    },
  ] as const);
}

type HolidayFormShape = {
  holidayDate: string;
  name: string;
};

const holidayFormFields = defineFormFields<HolidayFormShape>()([
  {
    name: "holidayDate",
    schema: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "La fecha es requerida"),
    label: "Fecha",
    type: "text",
    placeholder: "AAAA-MM-DD",
  },
  {
    name: "name",
    schema: schemas
      .requiredString(2, "El nombre es requerido")
      .max(128, messages.string.max(128)),
    label: "Nombre / motivo",
    type: "text",
    placeholder: "Ej. Año Nuevo",
  },
] as const);

function emptyWeekdayValues(): string[] {
  return Array.from({ length: 7 }, () => "");
}

function weekdayValuesFromRule(rule: DeliveryCapacityRule | undefined): string[] {
  const values = emptyWeekdayValues();
  if (!rule) return values;
  for (const item of rule.weekdayOverrides) {
    if (item.dayOfWeek >= 0 && item.dayOfWeek <= 6) {
      values[item.dayOfWeek] = String(item.maxPerDay);
    }
  }
  return values;
}

// Upper bound of the PostgreSQL INTEGER column that stores the capacity.
const MAX_WEEKDAY_CAPACITY = 2147483647;

function getWeekdayError(raw: string, dayOfWeek: number): string | null {
  const label = WEEKDAY_LABELS[dayOfWeek];
  const trimmed = raw.trim();
  if (!trimmed) return `El cupo de ${label} es requerido`;
  const maxPerDay = Number(trimmed);
  if (!/^\d+$/.test(trimmed)) {
    return `El cupo de ${label} debe ser un entero mayor o igual a 0`;
  }
  if (maxPerDay > MAX_WEEKDAY_CAPACITY) {
    return `El cupo de ${label} excede el máximo permitido`;
  }
  return null;
}

function parseWeekdayOverrides(values: string[]): DeliveryCapacityWeekdayOverride[] {
  return WEEKDAY_LABELS.map((_label, dayOfWeek) => {
    const raw = values[dayOfWeek] ?? "";
    const error = getWeekdayError(raw, dayOfWeek);
    if (error) throw new Error(error);
    return { dayOfWeek, maxPerDay: Number(raw.trim()) };
  });
}

function formatWeekdayOverrides(overrides: DeliveryCapacityWeekdayOverride[]): string {
  if (overrides.length === 0) return "—";
  return [...overrides]
    .sort((a, b) => a.dayOfWeek - b.dayOfWeek)
    .map(
      (item) =>
        `${WEEKDAY_LABELS[item.dayOfWeek]?.slice(0, 3) ?? item.dayOfWeek}: ${item.maxPerDay}`,
    )
    .join(" · ");
}

function parseZoneIds(ids: (string | number)[]): number[] {
  return ids
    .map((id) => (typeof id === "string" ? parseInt(id, 10) : id))
    .filter((id) => !Number.isNaN(id));
}

export default function CalendarioRepartoPage() {
  const showSuccess = useSnackbarStore((s) => s.showSuccess);
  const showError = useSnackbarStore((s) => s.showError);

  const [activeTab, setActiveTab] = useState<CalendarTab>("capacity");

  const zonesQuery = useQuery({
    queryKey: ["delivery-calendar-shipping-zones"],
    queryFn: async () => {
      const result = await getDeliveryCalendarShippingZones();
      if (result.error) throw new Error(result.error.message);
      return result.data ?? [];
    },
  });

  const zoneItems: AutocompleteItem[] = useMemo(
    () =>
      (zonesQuery.data ?? []).map((zone) => ({
        id: zone.id,
        label: `${zone.name} · ${zone.municipalityName}`,
      })),
    [zonesQuery.data],
  );
  const hasShippingZones = zoneItems.length > 0;
  const refetchShippingZones = zonesQuery.refetch;

  const ruleFields = useMemo(() => buildRuleFields(zoneItems), [zoneItems]);

  const rulesList = usePaginatedList<DeliveryCapacityRule>({
    queryKey: ["delivery-capacity-rules"],
    queryFn: getDeliveryCapacityRules,
    initialPage: 0,
    initialRowsPerPage: 10,
    initialSearch: "",
  });

  const holidaysList = usePaginatedList<DeliveryHoliday>({
    queryKey: ["delivery-holidays"],
    queryFn: getDeliveryHolidays,
    initialPage: 0,
    initialRowsPerPage: 10,
    initialSearch: "",
  });

  const [ruleSearchInput, setRuleSearchInput, debouncedRuleSearch] =
    useDebouncedInput(rulesList.search, SEARCH_DEBOUNCE_MS);
  const [holidaySearchInput, setHolidaySearchInput, debouncedHolidaySearch] =
    useDebouncedInput(holidaysList.search, SEARCH_DEBOUNCE_MS);

  const setRulesSearch = rulesList.setSearch;
  const setHolidaysSearch = holidaysList.setSearch;

  useEffect(() => {
    setRulesSearch(debouncedRuleSearch);
  }, [debouncedRuleSearch, setRulesSearch]);

  useEffect(() => {
    setHolidaysSearch(debouncedHolidaySearch);
  }, [debouncedHolidaySearch, setHolidaysSearch]);

  const [ruleModal, setRuleModal] = useState<
    { open: false } | { open: true; rule?: DeliveryCapacityRule }
  >({ open: false });
  const [holidayModal, setHolidayModal] = useState<
    { open: false } | { open: true; holiday?: DeliveryHoliday }
  >({ open: false });
  const [weekdayValues, setWeekdayValues] = useState<string[]>(emptyWeekdayValues());
  const [touchedWeekdays, setTouchedWeekdays] = useState<boolean[]>([]);
  const weekdayErrors = useMemo(
    () => WEEKDAY_LABELS.map((_label, index) => getWeekdayError(weekdayValues[index] ?? "", index)),
    [weekdayValues],
  );
  const weekdaysValid = useMemo(
    () => weekdayErrors.every((error) => error === null),
    [weekdayErrors],
  );
  const [saving, setSaving] = useState(false);

  const [confirmState, setConfirmState] = useState<
    | { open: false }
    | { open: true; kind: "rule"; rule: DeliveryCapacityRule }
    | { open: true; kind: "holiday"; holiday: DeliveryHoliday }
    | {
        open: true;
        kind: "rule-status";
        rule: DeliveryCapacityRule;
        target: "ACTIVE" | "INACTIVE";
      }
  >({ open: false });
  const [confirmLoading, setConfirmLoading] = useState(false);

  const openCreateRule = () => {
    setWeekdayValues(emptyWeekdayValues());
    setTouchedWeekdays([]);
    void refetchShippingZones();
    setRuleModal({ open: true });
  };

  const openEditRule = (rule: DeliveryCapacityRule) => {
    setWeekdayValues(weekdayValuesFromRule(rule));
    setTouchedWeekdays([]);
    void refetchShippingZones();
    setRuleModal({ open: true, rule });
  };

  const handleSaveRule = async (
    value: SchemaOutputFromFields<ReturnType<typeof buildRuleFields>>,
  ) => {
    let weekdayOverrides: DeliveryCapacityWeekdayOverride[];
    try {
      weekdayOverrides = parseWeekdayOverrides(weekdayValues);
    } catch (error) {
      showError(error instanceof Error ? error.message : "Cupo por día inválido");
      return;
    }

    setSaving(true);
    const payload = {
      name: value.name.trim(),
      shippingZoneIds: parseZoneIds(value.shippingZoneIds),
      weekdayOverrides,
    };
    const editing = ruleModal.open ? ruleModal.rule : undefined;
    const result = editing
      ? await updateDeliveryCapacityRule(editing.id, payload)
      : await createDeliveryCapacityRule(payload);
    setSaving(false);

    if (result.error) {
      showError(result.error.message);
      return;
    }

    setRuleModal({ open: false });
    showSuccess(
      editing
        ? "Regla de capacidad actualizada correctamente"
        : "Regla de capacidad creada correctamente",
    );
    rulesList.refetch();
  };

  const handleSaveHoliday = async (
    value: SchemaOutputFromFields<typeof holidayFormFields>,
  ) => {
    setSaving(true);
    const payload = {
      holidayDate: value.holidayDate,
      name: value.name.trim(),
    };
    const editing = holidayModal.open ? holidayModal.holiday : undefined;
    const result = editing
      ? await updateDeliveryHoliday(editing.id, payload)
      : await createDeliveryHoliday(payload);
    setSaving(false);

    if (result.error) {
      showError(result.error.message);
      return;
    }

    setHolidayModal({ open: false });
    showSuccess(
      editing
        ? "Día festivo actualizado correctamente"
        : "Día festivo registrado correctamente",
    );
    holidaysList.refetch();
  };

  const handleConfirmAction = async () => {
    if (!confirmState.open) return;
    setConfirmLoading(true);

    if (confirmState.kind === "rule") {
      const result = await deleteDeliveryCapacityRule(confirmState.rule.id);
      setConfirmLoading(false);
      if (result.error) {
        showError(result.error.message);
        return;
      }
      showSuccess("Regla de capacidad eliminada correctamente");
      rulesList.refetch();
    } else if (confirmState.kind === "holiday") {
      const result = await deleteDeliveryHoliday(confirmState.holiday.id);
      setConfirmLoading(false);
      if (result.error) {
        showError(result.error.message);
        return;
      }
      showSuccess("Día festivo eliminado correctamente");
      holidaysList.refetch();
    } else {
      const result = await updateDeliveryCapacityRule(confirmState.rule.id, {
        status: confirmState.target,
        shippingZoneIds: confirmState.rule.shippingZoneIds,
      });
      setConfirmLoading(false);
      if (result.error) {
        showError(result.error.message);
        return;
      }
      showSuccess(
        confirmState.target === "ACTIVE"
          ? "Regla activada correctamente"
          : "Regla desactivada correctamente",
      );
      rulesList.refetch();
    }

    setConfirmState({ open: false });
  };

  const ruleColumns: Column<DeliveryCapacityRule>[] = [
    { id: "id", label: "ID", type: "id", size: "xs", idPadding: 2 },
    { id: "name", label: "Nombre", size: "md" },
    {
      id: "zones",
      label: "Zonas",
      size: "lg",
      format: (_value, row) =>
        row.zones.map((zone) => `${zone.name} (${zone.municipalityName})`).join(", ") ||
        "—",
    },
    {
      id: "weekdayOverrides",
      label: "Por día de semana",
      size: "xl",
      format: (_value, row) => formatWeekdayOverrides(row.weekdayOverrides),
    },
    {
      id: "status",
      label: "Estatus",
      size: "sm",
      type: "chip",
      chipLabelMap: ESTATUS_CHIP_LABELS,
      chipVariantMap: ESTATUS_CHIP_VARIANTS,
    },
  ];

  const ruleActions: RowAction<DeliveryCapacityRule>[] = [
    {
      id: "edit",
      label: "Editar",
      onClick: openEditRule,
      permission: CATALOG_DELIVERY_CALENDAR_UPDATE,
    },
    {
      id: "toggle-status",
      label: (row) => (row.status === "ACTIVE" ? "Desactivar" : "Activar"),
      onClick: (rule) =>
        setConfirmState({
          open: true,
          kind: "rule-status",
          rule,
          target: rule.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
        }),
      color: (row) => (row.status === "ACTIVE" ? "error" : "primary"),
      permission: CATALOG_DELIVERY_CALENDAR_UPDATE,
    },
    {
      id: "delete",
      label: "Eliminar",
      onClick: (rule) => setConfirmState({ open: true, kind: "rule", rule }),
      color: "error",
      permission: CATALOG_DELIVERY_CALENDAR_DELETE,
    },
  ];

  const holidayColumns: Column<DeliveryHoliday>[] = [
    { id: "id", label: "ID", type: "id", size: "xs", idPadding: 2 },
    {
      id: "holidayDate",
      label: "Fecha",
      size: "sm",
      type: "date",
    },
    { id: "name", label: "Motivo", size: "lg" },
  ];

  const holidayActions: RowAction<DeliveryHoliday>[] = [
    {
      id: "edit",
      label: "Editar",
      onClick: (holiday) => setHolidayModal({ open: true, holiday }),
      permission: CATALOG_DELIVERY_CALENDAR_UPDATE,
    },
    {
      id: "delete",
      label: "Eliminar",
      onClick: (holiday) =>
        setConfirmState({ open: true, kind: "holiday", holiday }),
      color: "error",
      permission: CATALOG_DELIVERY_CALENDAR_DELETE,
    },
  ];

  const editingRule = ruleModal.open ? ruleModal.rule : undefined;
  const editingHoliday = holidayModal.open ? holidayModal.holiday : undefined;

  const ruleDefaultValues: SchemaInputFromFields<typeof ruleFields> = editingRule
    ? {
        name: editingRule.name,
        shippingZoneIds: editingRule.shippingZoneIds,
      }
    : {
        name: "",
        shippingZoneIds: [],
      };

  const holidayDefaultValues: SchemaInputFromFields<typeof holidayFormFields> =
    editingHoliday
      ? {
          holidayDate: editingHoliday.holidayDate,
          name: editingHoliday.name,
        }
      : {
          holidayDate: "",
          name: "",
        };

  return (
    <>
      <Stack direction="column" spacing={3}>
        <Title
          title="Calendario de reparto"
          description="Configura el cupo de entregas por día de la semana para cada zona de envío y los días festivos."
        />

        <TabFilters
          tabs={MAIN_TABS}
          activeTab={activeTab}
          onTabChange={(value) => setActiveTab(value as CalendarTab)}
          showSearch
          searchValue={
            activeTab === "capacity" ? ruleSearchInput : holidaySearchInput
          }
          onSearchChange={
            activeTab === "capacity" ? setRuleSearchInput : setHolidaySearchInput
          }
          actions={[
            {
              label: activeTab === "capacity" ? "Nueva regla" : "Nuevo festivo",
              onClick:
                activeTab === "capacity"
                  ? openCreateRule
                  : () => setHolidayModal({ open: true }),
              variant: "contained",
              permission: CATALOG_DELIVERY_CALENDAR_CREATE,
            },
          ]}
        />

        {activeTab === "capacity" && zonesQuery.isFetched && !hasShippingZones ? (
          <Alert severity="warning">
            No hay zonas de costo de envío activas. Dibuja los polígonos en{" "}
            <Link href="/catalogos/costos-envio">Costo de envío</Link> para
            poder asignar cupo. El catálogo Zonas guarda las plazas de las
            sucursales.
          </Alert>
        ) : null}

        {activeTab === "capacity" ? (
          <TableCrud
            columns={ruleColumns}
            rows={rulesList.data}
            actions={ruleActions}
            loading={rulesList.isLoading}
            rowKey="id"
            page={rulesList.page}
            rowsPerPage={rulesList.rowsPerPage}
            totalRows={rulesList.total}
            onPageChange={rulesList.setPage}
            onRowsPerPageChange={rulesList.setRowsPerPage}
            emptyMessage="No hay reglas de capacidad registradas"
          />
        ) : (
          <TableCrud
            columns={holidayColumns}
            rows={holidaysList.data}
            actions={holidayActions}
            loading={holidaysList.isLoading}
            rowKey="id"
            page={holidaysList.page}
            rowsPerPage={holidaysList.rowsPerPage}
            totalRows={holidaysList.total}
            onPageChange={holidaysList.setPage}
            onRowsPerPageChange={holidaysList.setRowsPerPage}
            emptyMessage="No hay días festivos registrados"
          />
        )}
      </Stack>

      <ModalFormZod
        key={
          ruleModal.open
            ? editingRule
              ? `rule-edit-${editingRule.id}`
              : "rule-new"
            : "rule-closed"
        }
        open={ruleModal.open}
        onClose={() => {
          if (!saving) setRuleModal({ open: false });
        }}
        title={editingRule ? "Editar regla de capacidad" : "Nueva regla de capacidad"}
        fields={ruleFields}
        defaultValues={ruleDefaultValues}
        onSubmit={handleSaveRule}
        loading={saving}
        confirmLabel={editingRule ? "Guardar" : "Crear"}
        confirmDisabled={!weekdaysValid}
        maxWidth="sm"
        fullWidth
        validateOn="submit"
        customFieldLayout
      >
        {({ form }) => (
          <Stack spacing={2} sx={{ pt: 1 }}>
            <FormField form={form} name="name" label="Nombre" type="text" />
            <FormField
              form={form}
              name="shippingZoneIds"
              label="Zonas de envío"
              type="autocomplete"
              items={zoneItems}
              placeholder="Buscar zonas de costo de envío"
            />
            {zonesQuery.isFetched && !hasShippingZones ? (
              <Typography variant="caption" color="text.secondary">
                Crea las zonas de costo de envío en{" "}
                <Link href="/catalogos/costos-envio">Costo de envío</Link>.
              </Typography>
            ) : null}
            <Stack
              component="section"
              aria-labelledby="weekday-capacity-title"
              spacing={1.5}
              sx={{ p: 2, border: "1px solid", borderColor: "divider", borderRadius: 1 }}
            >
              <Stack spacing={0.5}>
                <Typography id="weekday-capacity-title" variant="body2" fontWeight={600}>
                  Cupo por día de la semana
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Define el máximo de entregas para cada día. Usa 0 para cerrar ese día.
                </Typography>
              </Stack>
              {WEEKDAY_LABELS.map((label, index) => {
                const error = weekdayErrors[index];
                // Empty fields only show an error after the user leaves them.
                const hasVisibleError =
                  error !== null &&
                  (touchedWeekdays[index] || weekdayValues[index].trim() !== "");
                return (
                  <TextField
                    key={label}
                    size="small"
                    type="number"
                    label={label}
                    required
                    disabled={saving}
                    value={weekdayValues[index]}
                    onChange={(event) => {
                      const next = [...weekdayValues];
                      next[index] = event.target.value;
                      setWeekdayValues(next);
                    }}
                    onBlur={() =>
                      setTouchedWeekdays((prev) => {
                        const next = [...prev];
                        next[index] = true;
                        return next;
                      })
                    }
                    error={hasVisibleError}
                    helperText={hasVisibleError ? error : undefined}
                    slotProps={{ htmlInput: { min: 0, step: 1 } }}
                  />
                );
              })}
            </Stack>
          </Stack>
        )}
      </ModalFormZod>

      <ModalFormZod
        key={
          holidayModal.open
            ? editingHoliday
              ? `holiday-edit-${editingHoliday.id}`
              : "holiday-new"
            : "holiday-closed"
        }
        open={holidayModal.open}
        onClose={() => {
          if (!saving) setHolidayModal({ open: false });
        }}
        title={editingHoliday ? "Editar día festivo" : "Nuevo día festivo"}
        fields={holidayFormFields}
        defaultValues={holidayDefaultValues}
        onSubmit={handleSaveHoliday}
        loading={saving}
        confirmLabel={editingHoliday ? "Guardar" : "Crear"}
        maxWidth="xs"
        fullWidth
        validateOn="submit"
        allowInvalidSubmit
        customFieldLayout
      >
        {({ form }) => (
          <Stack spacing={2} sx={{ pt: 1 }}>
            <form.Field name="holidayDate">
              {(field) => (
                <FormDatePicker
                  label="Fecha"
                  required
                  value={typeof field.state.value === "string" ? field.state.value : ""}
                  onChange={(nextValue) => field.handleChange(nextValue)}
                  error={!field.state.meta.isValid}
                  helperText={
                    Array.isArray(field.state.meta.errors)
                      ? (field.state.meta.errors as string[]).join(", ")
                      : undefined
                  }
                  disabled={saving}
                />
              )}
            </form.Field>
            <FormField
              form={form}
              name="name"
              label="Nombre / motivo"
              type="text"
              placeholder="Ej. Día de la Independencia"
            />
          </Stack>
        )}
      </ModalFormZod>

      <ConfirmModal
        open={confirmState.open}
        onClose={() => {
          if (!confirmLoading) setConfirmState({ open: false });
        }}
        onConfirm={handleConfirmAction}
        title={
          !confirmState.open
            ? ""
            : confirmState.kind === "holiday"
              ? "Eliminar día festivo"
              : confirmState.kind === "rule"
                ? "Eliminar regla de capacidad"
                : confirmState.target === "ACTIVE"
                  ? "Activar regla"
                  : "Desactivar regla"
        }
        description={
          !confirmState.open ? null : confirmState.kind === "holiday" ? (
            <>
              ¿Eliminar el día festivo <strong>{confirmState.holiday.name}</strong>?
            </>
          ) : confirmState.kind === "rule" ? (
            <>
              ¿Eliminar la regla <strong>{confirmState.rule.name}</strong>? Las zonas
              quedarán sin cupo hasta asignarlas a otra regla.
            </>
          ) : (
            <>
              ¿Estás seguro de{" "}
              {confirmState.target === "ACTIVE" ? "activar" : "desactivar"} la regla{" "}
              <strong>{confirmState.rule.name}</strong>?
            </>
          )
        }
        confirmLabel={
          !confirmState.open
            ? "Confirmar"
            : confirmState.kind === "rule-status" && confirmState.target === "ACTIVE"
              ? "Activar"
              : confirmState.kind === "rule-status"
                ? "Desactivar"
                : "Eliminar"
        }
        confirmColor={
          !confirmState.open
            ? "error"
            : confirmState.kind === "rule-status" && confirmState.target === "ACTIVE"
              ? "success"
              : "error"
        }
        loading={confirmLoading}
      />
    </>
  );
}
