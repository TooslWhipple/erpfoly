import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/router";
import { Stack, Typography } from "@mui/material";
import {
  BranchDashboard,
  BranchTitleSwitcher,
  Breadcrumbs,
  StatusChip,
  TabFilters,
} from "@/components";
import type { BreadcrumbItem } from "@/components/Breadcrumbs";
import {
  SalesTab,
  GoalsTab,
  PromotionsTab,
  SettingsTab,
  PaymentTerminalsTab,
} from "@/components/BranchDetailTabs";
import { getBranch } from "@/services/branchDetail.service";
import type { Branch } from "@/types/sucursales.types";
const TAB_ANALISIS = "analisis";
const TAB_VENTAS = "ventas";
const TAB_METAS = "metas";
const TAB_PROMOCIONES = "promociones";
const TAB_TERMINALES = "terminales";
const TAB_CONFIGURACIONES = "configuraciones";
const TABS = [
  {
    value: TAB_ANALISIS,
    label: "Análisis",
  },
  {
    value: TAB_VENTAS,
    label: "Ventas",
  },
  {
    value: TAB_METAS,
    label: "Metas",
  },
  {
    value: TAB_PROMOCIONES,
    label: "Promociones",
  },
  {
    value: TAB_TERMINALES,
    label: "Terminales de pago",
  },
  {
    value: TAB_CONFIGURACIONES,
    label: "Configuraciones",
  },
];
export default function BranchDetailPage() {
  const router = useRouter();
  const { id } = router.query;
  const branchId = Number(id);
  const [branch, setBranch] = useState<Branch | null>(null);
  const [activeTab, setActiveTab] = useState(TAB_ANALISIS);
  const loadBranch = useCallback(async () => {
    if (!branchId || isNaN(branchId)) return;
    const data = await getBranch(branchId);
    setBranch(data);
  }, [branchId]);
  useEffect(() => {
    loadBranch();
  }, [loadBranch]);
  const breadcrumbItems: BreadcrumbItem[] = [
    {
      label: "Sucursales",
      href: "/catalogos/sucursales",
    },
    {
      label: branch?.name ?? branch?.city ?? "Cargando...",
    },
  ];
  const renderTabContent = () => {
    if (!branchId || isNaN(branchId)) {
      return (
        <Stack alignItems="center" justifyContent="center" minHeight={200}>
          <Typography variant="body2" color="text.secondary">
            Cargando...
          </Typography>
        </Stack>
      );
    }
    switch (activeTab) {
      case TAB_ANALISIS:
        return <BranchDashboard branchId={branchId} />;
      case TAB_VENTAS:
        return <SalesTab branchId={branchId} />;
      case TAB_METAS:
        return <GoalsTab branchId={branchId} />;
      case TAB_PROMOCIONES:
        return <PromotionsTab branchId={branchId} />;
      case TAB_TERMINALES:
        return <PaymentTerminalsTab branchId={branchId} />;
      case TAB_CONFIGURACIONES:
        return <SettingsTab branchId={branchId} onSaved={loadBranch} />;
      default:
        return null;
    }
  };
  return (
    <Stack spacing={3}>
      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <Breadcrumbs items={breadcrumbItems} showBackButton />
        {branch && (
          <StatusChip
            variant={branch.status === "active" ? "success" : "pending"}
            label={branch.status === "active" ? "Activo" : "Inactivo"}
          />
        )}
      </Stack>

      <BranchTitleSwitcher
        branchId={branchId}
        name={branch?.name ?? branch?.city ?? "Sucursal"}
        onSelect={(nextId) => router.push(`/catalogos/sucursales/${nextId}`)}
      />

      <TabFilters
        tabs={TABS}
        activeTab={activeTab}
        onTabChange={setActiveTab}
      />

      {renderTabContent()}
    </Stack>
  );
}
