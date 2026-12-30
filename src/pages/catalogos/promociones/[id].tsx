import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Box, CircularProgress, Stack } from "@mui/material";
import { Breadcrumbs, Title, TabFilters } from "@/components";
import type { BreadcrumbItem } from "@/components/Breadcrumbs";
import type { PromotionFormState, FormErrors, PromotionScopeMode } from "@/types/promociones.types";
import { EMPTY_SUPPLIER_SELECTION } from "@/types/promociones.types";
import {
  getPromotionFormConfiguration,
  getPromotionById,
  createPromotion,
  updatePromotion,
  type PromotionDetail,
  type PromotionFormConfiguration,
  type SavePromotionPayload,
} from "@/services/promociones.service";
import { ConfigurationTab } from "@/components/Promotions/ConfigurationTab";
import { DepartmentsTab } from "@/components/Promotions/DepartmentsTab";
import { BranchesTab } from "@/components/Promotions/BranchesTab";
import { SuppliersScopeTab } from "@/components/Promotions/SuppliersScopeTab";
import {
  buildPromotionScopePayload,
  emptyPromotionScope,
  hasPromotionScopeSelection,
  promotionScopeFromDetail,
  validatePromotionScope,
} from "@/lib/promotionScope";
import { usePromotionDepartmentsCatalog } from "@/hooks/usePromotionDepartmentsCatalog";
import { usePromotionBranchesCatalog } from "@/hooks/usePromotionBranchesCatalog";
import { getApiErrorMessage, unwrapOrThrow } from "@/lib/axios";
import {
  validatePromotionEndDate,
  validatePromotionAdvancePercentage,
  resolvePromotionAdvanceRate,
} from "@/lib/promotionFormValidation";
import {
  promotionPercentageError,
  withSingleDownPayment,
} from "@/lib/promotionDownPayment";
import {
  CATALOG_PROMOTIONS_CREATE,
  CATALOG_PROMOTIONS_UPDATE,
} from "@/lib/permissions";
import { parsePositiveIntParam } from "@/utils/query";
import { toDateOnlyString } from "@/utils/date";
function emptyForm(): PromotionFormState {
  return {
    name: "",
    percentage: "",
    advancePercentage: "",
    purchaseTypeId: null,
    creditTermIds: [],
    layawayTermIds: [],
    customerLevelDownPayments: [],
    startDate: "",
    endDate: null,
    hasEndDate: true,
    ...emptyPromotionScope(),
    selectedBranchIds: [],
    suppliers: [],
    supplierSelection: EMPTY_SUPPLIER_SELECTION,
  };
}
function mergeCustomerLevels(
  catalogLevels: PromotionFormConfiguration["customerLevels"],
  saved: PromotionDetail["customer_level_down_payments"],
): PromotionFormState["customerLevelDownPayments"] {
  const byId = new Map(saved.map((x) => [x.customer_level_id, x.percentage]));
  return catalogLevels.map((cl) => ({
    customer_level_id: cl.id,
    percentage: byId.get(cl.id) ?? 0,
  }));
}
function mapDetailToForm(
  detail: PromotionDetail,
  configuration: PromotionFormConfiguration,
): PromotionFormState {
  return {
    name: detail.name,
    percentage: String(detail.discount_rate),
    advancePercentage: "",
    purchaseTypeId: detail.purchase_type_id,
    creditTermIds: [...detail.credit_term_ids],
    layawayTermIds: [...detail.layaway_term_ids],
    customerLevelDownPayments: mergeCustomerLevels(
      configuration.customerLevels,
      detail.customer_level_down_payments,
    ),
    startDate: toDateOnlyString(detail.start_date),
    endDate: detail.end_date ? toDateOnlyString(detail.end_date) : null,
    hasEndDate: Boolean(detail.end_date),
    ...promotionScopeFromDetail(detail),
    selectedBranchIds: [...detail.branch_ids],
    suppliers: [],
    supplierSelection: EMPTY_SUPPLIER_SELECTION,
  };
}
export default function PromotionFormPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const rawId = router.query.id;
  const isNew = rawId === "nuevo";
  const promotionId =
    typeof rawId === "string" && rawId !== "nuevo" && rawId !== ""
      ? Number(rawId)
      : NaN;
  const [activeTab, setActiveTab] = useState("configuration");
  const [saving, setSaving] = useState(false);
  const [formState, setFormState] = useState<PromotionFormState>(emptyForm);
  const [errors, setErrors] = useState<FormErrors>({});
  const lastHydratedDetailAtRef = useRef<number | null>(null);
  const prefillAppliedRef = useRef(false);
  const configurationQuery = useQuery({
    queryKey: ["promotion-form-configuration"],
    queryFn: () => getPromotionFormConfiguration(),
    staleTime: 10 * 60 * 1000,
    enabled: router.isReady,
  });
  const promotionQuery = useQuery({
    queryKey: ["promotion-detail", promotionId],
    queryFn: () => getPromotionById(promotionId),
    enabled: router.isReady && !isNew && Number.isFinite(promotionId),
    staleTime: 0,
    refetchOnMount: "always",
  });
  const departmentsCatalogQuery = usePromotionDepartmentsCatalog(
    router.isReady,
  );
  const branchesCatalogQuery = usePromotionBranchesCatalog(router.isReady);
  useEffect(() => {
    lastHydratedDetailAtRef.current = null;
  }, [promotionId]);
  useEffect(() => {
    if (!configurationQuery.data || !isNew) return;
    setFormState((prev) => {
      if (prev.customerLevelDownPayments.length > 0) return prev;
      return {
        ...prev,
        customerLevelDownPayments: configurationQuery.data!.customerLevels.map(
          (cl) => ({
            customer_level_id: cl.id,
            percentage: 0,
          }),
        ),
      };
    });
  }, [configurationQuery.data, isNew]);
  useEffect(() => {
    if (!router.isReady || !isNew || prefillAppliedRef.current) return;
    const departmentId = parsePositiveIntParam(router.query.departmentId);
    if (departmentId == null) return;
    prefillAppliedRef.current = true;
    setFormState((prev) => {
      if (prev.selectedDepartmentIds.length > 0) return prev;
      return {
        ...prev,
        selectedDepartmentIds: [departmentId],
      };
    });
    setActiveTab("departments");
  }, [router.isReady, isNew, router.query.departmentId]);
  useEffect(() => {
    if (
      isNew ||
      !promotionQuery.data ||
      !configurationQuery.data ||
      promotionQuery.isFetching
    ) {
      return;
    }
    if (lastHydratedDetailAtRef.current === promotionQuery.dataUpdatedAt) {
      return;
    }
    lastHydratedDetailAtRef.current = promotionQuery.dataUpdatedAt;
    setFormState(mapDetailToForm(promotionQuery.data, configurationQuery.data));
  }, [
    isNew,
    promotionId,
    promotionQuery.data,
    promotionQuery.dataUpdatedAt,
    promotionQuery.isFetching,
    configurationQuery.data,
  ]);
  const configuration = configurationQuery.data;
  const purchaseTypeMeta = configuration?.purchaseTypes.find(
    (p) => p.id === formState.purchaseTypeId,
  );
  const loading =
    !router.isReady ||
    (!isNew &&
      (promotionQuery.isLoading ||
        promotionQuery.isFetching ||
        !promotionQuery.data));
  const runValidation = (): {
    ok: boolean;
    nextErrors: FormErrors;
  } => {
    const newErrors: FormErrors = {};
    if (!formState.name.trim()) {
      newErrors.name = "El nombre es requerido";
    }
    const percentageError = promotionPercentageError(formState.percentage);
    if (percentageError) {
      newErrors.percentage = percentageError;
    }
    const advancePercentageError = validatePromotionAdvancePercentage(
      purchaseTypeMeta?.code,
      formState.advancePercentage,
    );
    if (advancePercentageError) {
      newErrors.advancePercentage = advancePercentageError;
    }
    if (!formState.startDate) {
      newErrors.startDate = "La fecha de inicio es requerida";
    }
    const endDateError = validatePromotionEndDate(formState);
    if (endDateError) {
      newErrors.endDate = endDateError;
    }
    if (formState.purchaseTypeId == null) {
      newErrors.purchaseTypeId = "Selecciona un tipo de aplicación";
    }
    if (
      purchaseTypeMeta?.code === "CREDITO" &&
      formState.creditTermIds.length === 0
    ) {
      newErrors.creditTermIds = "Selecciona al menos una opción de meses";
    }
    if (
      purchaseTypeMeta?.code === "APARTADO" &&
      formState.layawayTermIds.length === 0
    ) {
      newErrors.layawayTermIds = "Selecciona al menos una opción de días";
    }
    if (
      purchaseTypeMeta?.code === "CREDITO" ||
      purchaseTypeMeta?.code === "APARTADO"
    ) {
      const invalidPct = formState.customerLevelDownPayments.some(
        (r) => r.percentage < 0 || r.percentage > 100,
      );
      if (invalidPct) {
        newErrors.customerLevelDownPayments =
          "Los porcentajes por nivel deben estar entre 0 y 100";
      }
    }
    const scopeError = validatePromotionScope(formState);
    if (scopeError) {
      newErrors.scopeSelection = scopeError;
    }
    return {
      ok: Object.keys(newErrors).length === 0,
      nextErrors: newErrors,
    };
  };
  const buildPayload = (): SavePromotionPayload => {
    const code = purchaseTypeMeta?.code;
    return {
      name: formState.name.trim(),
      discountRate: Number(formState.percentage),
      advanceRate: resolvePromotionAdvanceRate(
        purchaseTypeMeta?.code,
        formState.advancePercentage,
      ),
      startDate: formState.startDate,
      endDate:
        formState.hasEndDate &&
        formState.endDate &&
        String(formState.endDate).trim()
          ? formState.endDate
          : null,
      purchaseTypeId: formState.purchaseTypeId,
      creditTermIds: code === "CREDITO" ? formState.creditTermIds : [],
      layawayTermIds: code === "APARTADO" ? formState.layawayTermIds : [],
      customerLevelDownPayments:
        code === "CREDITO" || code === "APARTADO"
          ? withSingleDownPayment(formState.customerLevelDownPayments).map(
              (r) => ({
                customerLevelId: r.customer_level_id,
                percentage: r.percentage,
              }),
            )
          : [],
      ...buildPromotionScopePayload(formState),
    };
  };
  const handleSave = async () => {
    const { ok, nextErrors } = runValidation();
    setErrors(nextErrors);
    if (!ok) {
      const hasConfigurationError = Boolean(
        nextErrors.name ||
        nextErrors.percentage ||
        nextErrors.advancePercentage ||
        nextErrors.startDate ||
        nextErrors.endDate ||
        nextErrors.purchaseTypeId ||
        nextErrors.creditTermIds ||
        nextErrors.layawayTermIds ||
        nextErrors.customerLevelDownPayments,
      );
      if (hasConfigurationError) {
        setActiveTab("configuration");
      } else if (nextErrors.scopeSelection) {
        setActiveTab(scopeTab.value);
      }
      return;
    }
    setSaving(true);
    try {
      const payload = buildPayload();
      if (isNew) {
        await unwrapOrThrow(await createPromotion(payload));
      } else {
        await unwrapOrThrow(await updatePromotion(promotionId, payload));
        await queryClient.invalidateQueries({
          queryKey: ["promotion-detail", promotionId],
        });
      }
      await queryClient.invalidateQueries({
        queryKey: ["promotions", "list"],
      });
      await queryClient.invalidateQueries({
        queryKey: ["promotions", "list", "department"],
      });
      router.push("/catalogos/promociones");
    } catch (err) {
      console.error("[PromotionForm] Error saving:", err);
    } finally {
      setSaving(false);
    }
  };
  const handleDiscard = () => {
    if (window.confirm("¿Estás seguro de descartar los cambios?")) {
      router.push("/catalogos/promociones");
    }
  };
  const handleFieldChange = useCallback(
    (field: keyof PromotionFormState, value: unknown) => {
      const changesScope =
        field === "productSelection" ||
        field === "selectedSupplierIds" ||
        field === "selectedDepartmentIds" ||
        field === "selectedLineIds";
      setFormState((prev) => ({
        ...prev,
        [field]: value,
        ...(changesScope && { preserveLegacyScope: false }),
      }));
      if (changesScope || field === "selectedBranchIds") {
        setErrors((prev) => {
          if (!prev.scopeSelection) return prev;
          const next = {
            ...prev,
          };
          delete next.scopeSelection;
          return next;
        });
      }
    },
    [],
  );
  const handleErrorClear = (field: string) => {
    setErrors((prev) => {
      const next = {
        ...prev,
      };
      delete next[field];
      return next;
    });
  };
  const handleScopeModeChange = (mode: PromotionScopeMode) => {
    if (mode === (formState.productScopeMode ?? "department")) return;
    if (
      hasPromotionScopeSelection(formState) &&
      !window.confirm("Al cambiar el modo se descartará la selección de productos actual. ¿Continuar?")
    ) {
      return;
    }
    setFormState((prev) => ({ ...prev, ...emptyPromotionScope(mode) }));
    handleErrorClear("scopeSelection");
  };
  const scopeTab =
    formState.productScopeMode === "supplier"
      ? { value: "suppliers", label: "Proveedores" }
      : { value: "departments", label: "Departamentos" };
  const breadcrumbItems: BreadcrumbItem[] = [
    {
      label: "Promociones",
      href: "/catalogos/promociones",
    },
    {
      label: isNew ? "Nuevo" : "Editar",
    },
  ];
  const tabs = [
    {
      value: "configuration",
      label: "Configuración",
    },
    scopeTab,
    {
      value: "branches",
      label: "Sucursales",
    },
  ];
  if (loading) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: 400,
        }}
      >
        <CircularProgress />
      </Box>
    );
  }
  return (
    <Stack spacing={2}>
      <Breadcrumbs items={breadcrumbItems} />
      <Title
        title={isNew ? "Nueva promoción" : "Editar promoción"}
        actions={[
          {
            id: "discard",
            label: "Descartar cambios",
            onClick: handleDiscard,
            disabled: saving,
            variant: "outlined",
          },
          {
            id: "save",
            label: "Guardar",
            onClick: handleSave,
            disabled: saving,
            permission: isNew
              ? CATALOG_PROMOTIONS_CREATE
              : CATALOG_PROMOTIONS_UPDATE,
          },
        ]}
      />
      <TabFilters
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={setActiveTab}
      />

      {errors.scopeSelection ? (
        <Alert
          severity="error"
          onClose={() => handleErrorClear("scopeSelection")}
        >
          {errors.scopeSelection}
        </Alert>
      ) : null}

      {activeTab === "configuration" && (
        <ConfigurationTab
          formState={formState}
          errors={errors}
          configuration={configuration}
          configurationLoading={configurationQuery.isPending}
          configurationError={
            configurationQuery.isError
              ? getApiErrorMessage(configurationQuery.error)
              : null
          }
          onFieldChange={handleFieldChange}
          onErrorClear={handleErrorClear}
          onScopeModeChange={handleScopeModeChange}
        />
      )}

      {formState.preserveLegacyScope && activeTab === scopeTab.value && (
        <Alert severity="info">
          {formState.productScopeMode === "supplier"
            ? "Esta promoción aplica a todos los productos de estos proveedores. Si modificas la selección, se guardarán solo los productos marcados."
            : "Esta promoción aplica a todos los proveedores configurados anteriormente. Si seleccionas departamentos, se reemplazará ese alcance."}
        </Alert>
      )}

      {activeTab === "departments" && (
        <>
          <DepartmentsTab
            formState={formState}
            onFieldChange={handleFieldChange}
            departmentCatalog={departmentsCatalogQuery.data ?? []}
            departmentsCatalogLoading={departmentsCatalogQuery.isPending}
            departmentsCatalogError={
              departmentsCatalogQuery.isError
                ? getApiErrorMessage(departmentsCatalogQuery.error)
                : null
            }
          />
        </>
      )}

      {activeTab === "branches" && (
        <BranchesTab
          formState={formState}
          onFieldChange={handleFieldChange}
          branchCatalog={branchesCatalogQuery.data ?? []}
          branchesCatalogLoading={branchesCatalogQuery.isPending}
        />
      )}

      {activeTab === "suppliers" && (
        <SuppliersScopeTab
          formState={formState}
          onFieldChange={handleFieldChange}
        />
      )}
    </Stack>
  );
}
