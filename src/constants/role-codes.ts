export const ROLE_CODES = {
  CHOFER: "CHOFER",
  AYUDANTE_CHOFER: "AYUDANTE_CHOFER",
  CAJERO: "CAJERO",
  ADMINISTRADOR: "ADMINISTRADOR",
  GERENTE: "GERENTE",
  AUDITOR: "AUDITOR",
  ANALISTA_DE_CREDITO: "ANALISTA_DE_CREDITO",
  COBRANZA_EXTERNA: "COBRANZA_EXTERNA",
} as const;

export type RoleCode = (typeof ROLE_CODES)[keyof typeof ROLE_CODES];

// Crédito y Gerencia: manejan a los clientes de crédito de nómina (distintivo,
// mora manual y reporte manual a Buró). Debe mantenerse en sync con
// `PAYROLL_CREDIT_MANAGER_ROLE_CODES` en
// `Apifoly/src/modules/role/constants/role-codes.ts`, que es quien lo hace cumplir.
export const PAYROLL_CREDIT_MANAGER_ROLE_CODES: string[] = [
  ROLE_CODES.ADMINISTRADOR,
  ROLE_CODES.GERENTE,
  ROLE_CODES.ANALISTA_DE_CREDITO,
];

// Roles a los que se les puede asignar una caja de cobro. Debe mantenerse en
// sync con `CASH_REGISTER_ASSIGNEE_ROLE_CODES` en
// `Apifoly/src/modules/role/constants/role-codes.ts`.
export const CASH_REGISTER_ASSIGNEE_ROLE_CODES: string[] = [
  ROLE_CODES.CAJERO,
  ROLE_CODES.GERENTE,
];

export function isCashRegisterAssigneeRoleCode(code: string | null | undefined): boolean {
  return code != null && CASH_REGISTER_ASSIGNEE_ROLE_CODES.includes(code);
}

export function isDriverRoleCode(code: string | undefined): boolean {
  return code === ROLE_CODES.CHOFER || code === ROLE_CODES.AYUDANTE_CHOFER;
}

export function isCollectorRoleCode(code: string | undefined): boolean {
  return code === ROLE_CODES.COBRANZA_EXTERNA;
}

// Roles "altos" (gerencia/administración): sugeridos con OTP activado por
// default al crear el usuario. Debe mantenerse en sync con
// `isHighPrivilegeRoleCode` en
// `Apifoly/src/modules/role/constants/role-codes.ts`.
export function isHighPrivilegeRoleCode(code: string | undefined): boolean {
  return code === ROLE_CODES.ADMINISTRADOR || code === ROLE_CODES.GERENTE;
}
