import {
  CreditCard,
  Users,
  ClipboardList,
  Package,
  LayoutList,
  Monitor,
  Route,
  Van,
  HeartHandshake,
  ShoppingCart,
} from "@/components/Icons";
import { BanknoteArrowDown, BarChart3, Calculator, LifeBuoy, PackageCheck, Receipt } from "lucide-react";
import {
  QUOTATIONS_READ,
  REPORTS_READ,
  SALES_READ,
  TRASPASOS_READ,
  TRASPASOS_INCIDENTS_READ,
  CASH_REGISTERS_READ,
  DELIVERY_HANDOVER_READ,
  DELIVERY_HOLD_READ,
  CATALOG_BRANCHES_READ,
  CATALOG_CASH_REGISTERS_READ,
  CATALOG_DEPARTMENTS_READ,
  CATALOG_GOALS_READ,
  CATALOG_MESSAGES_READ,
  CATALOG_MORATORY_RATE_READ,
  CATALOG_TRANSACTION_TYPES_READ,
  CATALOG_SYSTEM_POLICIES_READ,
  CATALOG_GENERATED_POLICIES_READ,
  CATALOG_POINTS_READ,
  CATALOG_PRODUCTS_READ,
  CATALOG_PROMOTIONS_READ,
  CATALOG_REPAIR_SUPPLIERS_READ,
  CATALOG_ROLES_READ,
  CATALOG_SELLERS_READ,
  CATALOG_SHIPPING_COSTS_READ,
  CATALOG_DELIVERY_CALENDAR_READ,
  CATALOG_SUPPLIERS_READ,
  CATALOG_USERS_READ,
  CATALOG_VEHICLES_READ,
  CREDIT_APPLICATIONS_READ,
  CUSTOMER_COLLECTION_READ,
  CUSTOMER_DELINQUENCY_READ,
  CUSTOMER_DELINQUENCY_LISTS_READ,
  CUSTOMER_SUPPORT_READ,
  CUSTOMERS_READ,
  DAMAGED_INVENTORY_READ,
  DISCOUNT_REQUESTS_READ,
  INVENTORY_LIQUIDATIONS_READ,
  INVENTORY_READ,
  RECOVERY_SHEETS_READ,
  PHYSICAL_INVENTORY_READ,
  MERCHANDISE_RECEPTION_READ,
  COSTEOS_READ,
  PAYABLE_INVOICES_READ,
  INVOICE_REQUESTS_READ,
  GENERAL_EXPENSES_READ,
  INTERNAL_PAYABLE_CATEGORIES_READ,
  DIVERSE_DEBTORS_READ,
  EXPENSE_REQUESTS_READ,
  PETTY_CASH_READ,
  EXPENSE_CONFIGS_READ,
  SUPPLIER_PAYABLES_READ,
  MERCHANDISE_RECEPTION_DISCREPANCIES_READ,
  NEW_ORDER_READ,
  ORDERS_CREATE,
  ORDERS_READ,
  ROUTES_READ,
  CATALOG_ZONES_READ,
  CATALOG_BRANCH_GROUPINGS_READ,
  CATALOG_APPORTIONMENTS_READ,
} from "@/lib/permissions";
import type { AccessRequirement } from "@/lib/routeAccess";
import { ROLE_CODES } from "@/constants/role-codes";

export interface NavSubItem {
  label: string;
  path: string;
  requirement: AccessRequirement;
}

export interface NavItem {
  label: string;
  path: string;
  icon: React.ReactNode;
  requirement?: AccessRequirement;
  subItems?: NavSubItem[];
}

const ICON_SIZE = 16;

export const NAV_ITEMS: NavItem[] = [
  {
    label: "Solicitudes de crédito",
    path: "/solicitudes-credito",
    icon: <CreditCard size={ICON_SIZE} />,
    requirement: { permission: CREDIT_APPLICATIONS_READ },
  },
  {
    label: "Órdenes de venta",
    path: "/ventas",
    icon: <ShoppingCart size={ICON_SIZE} />,
    requirement: { permission: SALES_READ },
    subItems: [
      { label: "Todas las órdenes", path: "/ventas", requirement: { permission: SALES_READ } },
      { label: "Ventas en rojo", path: "/ventas/en-rojo", requirement: { roles: [ROLE_CODES.ADMINISTRADOR] } },
    ],
  },
  {
    label: "Cotizaciones guardadas",
    path: "/cotizaciones-guardadas",
    icon: <ClipboardList size={ICON_SIZE} />,
    requirement: { permission: QUOTATIONS_READ },
  },
  {
    label: "Entregas",
    path: "/entregas",
    icon: <PackageCheck size={ICON_SIZE} />,
    requirement: { anyPermissions: [DELIVERY_HANDOVER_READ, DELIVERY_HOLD_READ] },
    subItems: [
      { label: "Entregas", path: "/entregas", requirement: { permission: DELIVERY_HANDOVER_READ } },
      { label: "Resguardos", path: "/entregas/resguardos", requirement: { permission: DELIVERY_HOLD_READ } },
    ],
  },
  { label: "Cajas", path: "/cajas", icon: <Monitor size={ICON_SIZE} />, requirement: { permission: CASH_REGISTERS_READ } },
  {
    label: "Clientes",
    path: "/clientes",
    icon: <Users size={ICON_SIZE} />,
    requirement: { permission: CUSTOMERS_READ },
    subItems: [
      { label: "Clientes", path: "/clientes", requirement: { permission: CUSTOMERS_READ } },
      { label: "Clientes con morosidad", path: "/clientes/morosidad", requirement: { anyPermissions: [CUSTOMER_DELINQUENCY_READ, CUSTOMER_DELINQUENCY_LISTS_READ] } },
      { label: "Cobranza automática", path: "/clientes/cobranza", requirement: { permission: CUSTOMER_COLLECTION_READ } },
    ],
  },
  {
    label: "Pedidos",
    path: "/pedidos",
    icon: <Van size={ICON_SIZE} />,
    requirement: { permission: ORDERS_READ },
    subItems: [
      { label: "Todos los pedidos", path: "/pedidos", requirement: { permission: ORDERS_READ } },
      {
        label: "Nuevo pedido",
        path: "/pedidos/nuevo",
        requirement: { anyPermissions: [ORDERS_CREATE, NEW_ORDER_READ] },
      },
    ],
  },
  {
    label: "Traspasos",
    path: "/traspasos",
    icon: <ClipboardList size={ICON_SIZE} />,
    requirement: { anyPermissions: [TRASPASOS_READ, TRASPASOS_INCIDENTS_READ] },
    subItems: [
      { label: "Traspasos", path: "/traspasos", requirement: { permission: TRASPASOS_READ } },
      {
        label: "Incidencias",
        path: "/traspasos/incidencias",
        requirement: { permission: TRASPASOS_INCIDENTS_READ },
      },
    ],
  },
  {
    label: "Solicitudes de descuento",
    path: "/solicitudes-descuento",
    icon: <BanknoteArrowDown size={ICON_SIZE} />,
    requirement: { permission: DISCOUNT_REQUESTS_READ },
  },
  {
    label: "Inventario",
    path: "/inventario",
    icon: <Package size={ICON_SIZE} />,
    requirement: { permission: INVENTORY_READ },
    subItems: [
      { label: "Inventario", path: "/inventario", requirement: { permission: INVENTORY_READ } },
      { label: "Mercancía dañada", path: "/inventario/mercancia-danada", requirement: { permission: DAMAGED_INVENTORY_READ } },
      { label: "Devoluciones a proveedor", path: "/inventario/devoluciones-proveedor", requirement: { permission: DAMAGED_INVENTORY_READ } },
      { label: "Hojas de recuperación", path: "/inventario/hojas-recuperacion", requirement: { permission: RECOVERY_SHEETS_READ } },
      { label: "Inventario físico", path: "/inventario-fisico", requirement: { permission: PHYSICAL_INVENTORY_READ } },
      { label: "Liquidaciones", path: "/inventario/liquidaciones", requirement: { permission: INVENTORY_LIQUIDATIONS_READ } },
      { label: "Recepción de mercancía", path: "/recepcion-mercancias", requirement: { permission: MERCHANDISE_RECEPTION_READ } },
      { label: "Costeos", path: "/costeos", requirement: { permission: COSTEOS_READ } },
    ],
  },
  {
    label: "Atención a cliente",
    path: "/atencion-cliente",
    icon: <HeartHandshake size={ICON_SIZE} />,
    requirement: { permission: CUSTOMER_SUPPORT_READ },
  },
  {
    label: "Facturas",
    path: "/facturas",
    icon: <Receipt size={ICON_SIZE} />,
    requirement: {
      anyPermissions: [
        PAYABLE_INVOICES_READ,
        INVOICE_REQUESTS_READ,
        GENERAL_EXPENSES_READ,
        INTERNAL_PAYABLE_CATEGORIES_READ,
        DIVERSE_DEBTORS_READ,
        EXPENSE_REQUESTS_READ,
        PETTY_CASH_READ,
        EXPENSE_CONFIGS_READ,
  PETTY_CASH_READ,
        SUPPLIER_PAYABLES_READ,
        MERCHANDISE_RECEPTION_DISCREPANCIES_READ,
      ],
    },
    subItems: [
      {
        label: "Facturas",
        path: "/facturas",
        requirement: { permission: PAYABLE_INVOICES_READ },
      },
      {
        label: "Solicitudes",
        path: "/facturas/solicitudes",
        requirement: { permission: INVOICE_REQUESTS_READ },
      },
      {
        label: "Cuentas por pagar",
        path: "/facturas/gastos-generales",
        requirement: { permission: GENERAL_EXPENSES_READ },
      },
      {
        label: "Categorías de gastos",
        path: "/facturas/categorias-gastos",
        requirement: { permission: INTERNAL_PAYABLE_CATEGORIES_READ },
      },
      {
        label: "Deudores diversos",
        path: "/facturas/deudores-diversos",
        requirement: { permission: DIVERSE_DEBTORS_READ },
      },
      {
        label: "Gastos Deudores Diversos",
        path: "/facturas/gastos-deudores-diversos",
        requirement: { permission: DIVERSE_DEBTORS_READ },
      },
      {
        label: "Solicitud de gastos",
        path: "/facturas/solicitudes-gastos",
        requirement: { permission: EXPENSE_REQUESTS_READ },
      },
      {
        label: "Cajas chicas",
        path: "/facturas/cajas-chicas",
        requirement: { permission: PETTY_CASH_READ },
      },
      {
        label: "Configuración de gastos",
        path: "/facturas/configuraciones-gastos",
        requirement: { permission: EXPENSE_CONFIGS_READ },
      },
      {
        label: "Programación de pagos",
        path: "/facturas/programacion-pagos",
        requirement: { permission: GENERAL_EXPENSES_READ },
      },
      {
        label: "Proveedores",
        path: "/facturas/proveedores",
        requirement: { permission: SUPPLIER_PAYABLES_READ },
      },
      {
        label: "Discrepancias",
        path: "/facturas/discrepancias",
        requirement: { permission: MERCHANDISE_RECEPTION_DISCREPANCIES_READ },
      },
    ],
  },
  { label: "Rutas", path: "/rutas", icon: <Route size={ICON_SIZE} />, requirement: { permission: ROUTES_READ } },
  {
    label: "Opciones contables",
    path: "/catalogos/opciones-contables",
    icon: <Calculator size={ICON_SIZE} />,
    subItems: [
      { label: "Agrupamiento de sucursales", path: "/catalogos/agrupamientos-sucursales", requirement: { permission: CATALOG_BRANCH_GROUPINGS_READ } },
      { label: "Prorrateos", path: "/catalogos/prorrateos", requirement: { permission: CATALOG_APPORTIONMENTS_READ } },
      { label: "Tipos de Transacción", path: "/catalogos/tipos-transaccion", requirement: { permission: CATALOG_TRANSACTION_TYPES_READ } },
      { label: "Pólizas Sistema", path: "/catalogos/polizas-sistema", requirement: { permission: CATALOG_SYSTEM_POLICIES_READ } },
      { label: "Pólizas Generadas", path: "/catalogos/polizas", requirement: { permission: CATALOG_GENERATED_POLICIES_READ } },
    ],
  },
  {
    label: "Catálogos",
    path: "/catalogos",
    icon: <LayoutList size={ICON_SIZE} />,
    subItems: [
      { label: "Artículos", path: "/catalogos/productos", requirement: { permission: CATALOG_PRODUCTS_READ } },
      { label: "Departamentos", path: "/catalogos/departamentos", requirement: { permission: CATALOG_DEPARTMENTS_READ } },
      { label: "Promociones", path: "/catalogos/promociones", requirement: { permission: CATALOG_PROMOTIONS_READ } },
      { label: "Proveedores de reparaciones", path: "/catalogos/proveedores-reparaciones", requirement: { permission: CATALOG_REPAIR_SUPPLIERS_READ } },
      { label: "Zonas", path: "/catalogos/zonas", requirement: { permission: CATALOG_ZONES_READ } },
      { label: "Sucursales", path: "/catalogos/sucursales", requirement: { permission: CATALOG_BRANCHES_READ } },
      { label: "Vehículos", path: "/catalogos/vehiculos", requirement: { permission: CATALOG_VEHICLES_READ } },
      { label: "Cajas", path: "/catalogos/cajas", requirement: { permission: CATALOG_CASH_REGISTERS_READ } },
      { label: "Proveedores", path: "/catalogos/proveedores", requirement: { permission: CATALOG_SUPPLIERS_READ } },
      { label: "Mensajes", path: "/catalogos/mensajes", requirement: { permission: CATALOG_MESSAGES_READ } },
      { label: "Metas", path: "/catalogos/metas", requirement: { permission: CATALOG_GOALS_READ } },
      { label: "Costo de envío", path: "/catalogos/costos-envio", requirement: { permission: CATALOG_SHIPPING_COSTS_READ } },
      { label: "Calendario de reparto", path: "/catalogos/calendario-reparto", requirement: { permission: CATALOG_DELIVERY_CALENDAR_READ } },
      { label: "Folypuntos", path: "/catalogos/folypuntos", requirement: { permission: CATALOG_POINTS_READ } },
      { label: "Tasa de mora", path: "/catalogos/tasa-mora", requirement: { permission: CATALOG_MORATORY_RATE_READ } },
      { label: "Roles", path: "/catalogos/roles", requirement: { permission: CATALOG_ROLES_READ } },
      { label: "Usuarios", path: "/catalogos/usuarios", requirement: { permission: CATALOG_USERS_READ } },
      { label: "Vendedores", path: "/catalogos/vendedores", requirement: { permission: CATALOG_SELLERS_READ } },
    ],
  },
  {
    label: "Reportería",
    path: "/reporteria",
    icon: <BarChart3 size={ICON_SIZE} />,
    subItems: [
      {
        label: "Dashboard Ejecutivo",
        path: "/reporteria/dashboard-ejecutivo",
        requirement: { permission: REPORTS_READ },
      },
    ],
  },
  {
    label: "Soporte técnico",
    path: "https://docs.google.com/forms/d/e/1FAIpQLSdXU7YMTEM_upfKetX4Gpl8N127UtDld1YYxvG9pSArhz4Sfg/viewform",
    icon: <LifeBuoy size={ICON_SIZE} />,
    requirement: { allowAuthenticated: true },
  },
];
