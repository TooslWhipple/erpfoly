import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/router";
import Image from "next/image";
import { Button, IconButton, Stack, Typography, useTheme } from "@mui/material";
import { LogOut, PanelLeft } from "lucide-react";
import { Plus } from "@/components/Icons";
import { InstallAppControl } from "@/components/InstallAppControl";
import { useAppNav } from "@/components/Layout";
import {
  StyledDrawer,
  SidebarHeader,
  NavigationContainer,
  UserProfileContainer,
  UserAvatar,
  UserInfoContainer,
  UserRole,
} from "./styles";
import { CreditApplicationIntakeModal } from "@/components/CreditApplicationIntakeModal";
import { CreditApplicationOriginBranchModal } from "@/components/CreditApplicationOriginBranchModal";
import { SupplierSelectionModal } from "@/components/SupplierSelectionModal";
import {
  CREDIT_APPLICATIONS_CREATE,
} from "@/lib/permissions";
import { hasAccessRequirement } from "@/lib/routeAccess";
import { useSnackbarStore } from "@/store/useSnackbarStore";
import { useAuthStore } from "@/store/useAuthStore";
import { logoutToLogin } from "@/lib/authSession";
import NotificationInbox from "@/components/NotificationInbox/NotificationInbox";
import { CashInDrawerWidget } from "@/components/CashRegister";
import { createCreditApplicationFromIntake } from "@/services/creditApplications.service";
import { getBranchesCatalog } from "@/services/branches.service";
import type { CreditApplicationBiometricsData } from "@/types/credit-application-form.types";
import type { Supplier } from "@/types/pedidos.types";
import { NAV_ITEMS } from "./sidebarNav.config";
import { SidebarNavList } from "./SidebarNavList";
import { filterNavItemsByAccess, getInitialOpenMenus, getInitials } from "./sidebar.utils";

const NEW_ORDER_PATH = "/pedidos/nuevo";

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const router = useRouter();
  const theme = useTheme();
  const { isDrawerNav, isSidebarCollapsed, toggleSidebarCollapse } = useAppNav();
  const user = useAuthStore((state) => state.user);
  const showError = useSnackbarStore((state) => state.showError);
  const visibleNavItems = useMemo(() => filterNavItemsByAccess(NAV_ITEMS, user), [user]);
  const canCreateCreditApplication = hasAccessRequirement(user, { permission: CREDIT_APPLICATIONS_CREATE });
  const [openMenus, setOpenMenus] = useState<Record<string, boolean>>(() =>
    getInitialOpenMenus(router.pathname, visibleNavItems)
  );
  const [intakeModalOpen, setIntakeModalOpen] = useState(false);
  const [originBranchModalOpen, setOriginBranchModalOpen] = useState(false);
  const [originBranchId, setOriginBranchId] = useState<number | null>(null);
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);

  useEffect(() => {
    const newOpenMenus = getInitialOpenMenus(router.pathname, visibleNavItems);
    // Keep menu expansion aligned with the current route and the user's permissions.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpenMenus((prev) => {
      const hasNewMenus = Object.keys(newOpenMenus).some((key) => !prev[key]);
      if (!hasNewMenus) {
        return prev;
      }
      return { ...prev, ...newOpenMenus };
    });
  }, [router.pathname, visibleNavItems]);

  const handleOpenSupplierModal = () => {
    if (isDrawerNav) {
      onClose();
    }
    setSupplierModalOpen(true);
  };

  const handleSupplierSelect = (supplier: Supplier) => {
    setSupplierModalOpen(false);
    void router.push({
      pathname: NEW_ORDER_PATH,
      query: {
        supplierId: supplier.id,
        supplierName: supplier.name,
      },
    });
  };

  const handleNavigation = (path: string) => {
    if (path === NEW_ORDER_PATH) {
      handleOpenSupplierModal();
      return;
    }
    if (path.startsWith("https://")) {
      window.open(path, "_blank", "noopener,noreferrer");
    } else {
      void router.push(path);
    }
    if (isDrawerNav) {
      onClose();
    }
  };

  const handleToggleMenu = (label: string) => {
    setOpenMenus((prev) => ({
      ...prev,
      [label]: !prev[label],
    }));
  };

  const openIntakeWithBranch = (branchId: number) => {
    setOriginBranchId(branchId);
    setOriginBranchModalOpen(false);
    setIntakeModalOpen(true);
  };

  const handleOpenNewCreditApplicationIntake = async () => {
    if (isDrawerNav) {
      onClose();
    }
    try {
      const branches = await getBranchesCatalog();
      if (branches.length === 1) {
        openIntakeWithBranch(branches[0].id);
        return;
      }
      const principal = user?.principalBranchId ?? null;
      if (branches.length === 0 && principal != null) {
        openIntakeWithBranch(principal);
        return;
      }
      setOriginBranchModalOpen(true);
    } catch (err) {
      showError(
        err instanceof Error
          ? err.message
          : "No se pudieron cargar las sucursales.",
      );
    }
  };

  const handleIntakeFinalize = async (payload: CreditApplicationBiometricsData) => {
    try {
      const result = await createCreditApplicationFromIntake(
        payload,
        undefined,
        originBranchId,
      );
      await router.push(`/solicitudes-credito/${result.id}`);
    } catch (err) {
      showError(
        err instanceof Error
          ? err.message
          : "No se pudo crear la solicitud, intenta nuevamente.",
      );
      throw err;
    }
  };

  const handleLogout = async () => {
    await logoutToLogin(router);
  };

  return (
    <>
      <StyledDrawer
        variant={isDrawerNav ? "temporary" : "permanent"}
        open={isDrawerNav ? open : true}
        onClose={onClose}
        isMobile={isDrawerNav}
        collapsed={isSidebarCollapsed}
      >
        <SidebarHeader>
          <Stack
            direction={isSidebarCollapsed ? "column" : "row"}
            alignItems="center"
            justifyContent="space-between"
            spacing={1}
            sx={{ width: "100%" }}
          >
            <Stack
              direction={isSidebarCollapsed ? "column" : "row"}
              alignItems="center"
              spacing={1}
              sx={{ width: isSidebarCollapsed ? "100%" : "auto" }}
            >
              {!isDrawerNav && (
                <IconButton
                  size="small"
                  onClick={toggleSidebarCollapse}
                  aria-label={isSidebarCollapsed ? "Expandir menú" : "Contraer menú"}
                  sx={{
                    border: `1px solid ${theme.palette.app.border}`,
                    borderRadius: 1,
                    width: 32,
                    height: 32,
                    flexShrink: 0,
                  }}
                >
                  <PanelLeft size={16} color={theme.palette.text.primary} />
                </IconButton>
              )}
              <Stack direction="row" alignItems="center" spacing={1}>
                <Image src="/logo/foly.svg" alt="Foly" width={32} height={32} />
                {!isSidebarCollapsed && (
                  <Stack>
                    <Typography variant="subtitle2" lineHeight={1.2}>
                      Folysoft
                    </Typography>
                    <Typography variant="caption" color="text.secondary" lineHeight={1.2}>
                      V.1.0
                    </Typography>
                  </Stack>
                )}
              </Stack>
            </Stack>
            <NotificationInbox />
          </Stack>

          {canCreateCreditApplication && !isSidebarCollapsed && (
            <Button
              variant="option"
              color="primary"
              fullWidth
              startIcon={<Plus size={16} color={theme.palette.primary.light} strokeWidth={3} />}
              onClick={handleOpenNewCreditApplicationIntake}
            >
              Nueva solicitud
            </Button>
          )}

          <CashInDrawerWidget
            collapsed={isSidebarCollapsed}
            onNavigate={handleNavigation}
          />
        </SidebarHeader>

        <NavigationContainer>
          <SidebarNavList
            items={visibleNavItems}
            pathname={router.pathname}
            openMenus={openMenus}
            collapsed={isSidebarCollapsed}
            onNavigate={handleNavigation}
            onToggleMenu={handleToggleMenu}
          />
        </NavigationContainer>

        <UserProfileContainer collapsed={isSidebarCollapsed}>
          {!isSidebarCollapsed && (
            <>
              <UserAvatar alt={user?.name ?? "Usuario"}>{getInitials(user?.name)}</UserAvatar>
              <UserInfoContainer>
                <Typography variant="subtitle2" noWrap lineHeight={1.2}>
                  {user?.name ?? "Usuario"}
                </Typography>
                <UserRole variant="caption" color="text.secondary" noWrap lineHeight={1.2}>
                  {user?.roleName?.trim() || user?.role?.trim() || "Sin rol asignado"}
                </UserRole>
              </UserInfoContainer>
            </>
          )}
          <InstallAppControl />
          <IconButton
            size="small"
            color="inherit"
            onClick={handleLogout}
            aria-label="Cerrar sesión"
            sx={{ width: 28, height: 28, flexShrink: 0 }}
          >
            <LogOut size={16} color={theme.palette.text.secondary} />
          </IconButton>
        </UserProfileContainer>
      </StyledDrawer>

      <CreditApplicationOriginBranchModal
        open={originBranchModalOpen}
        onClose={() => setOriginBranchModalOpen(false)}
        initialBranchId={user?.principalBranchId ?? null}
        onConfirm={(branch) => openIntakeWithBranch(branch.id)}
      />

      <CreditApplicationIntakeModal
        open={intakeModalOpen}
        onClose={() => setIntakeModalOpen(false)}
        onFinalize={handleIntakeFinalize}
      />

      <SupplierSelectionModal
        open={supplierModalOpen}
        onClose={() => setSupplierModalOpen(false)}
        onSelect={handleSupplierSelect}
      />
    </>
  );
}
