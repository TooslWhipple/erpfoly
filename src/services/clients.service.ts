import axios from "axios";
import { api, get, patch, post } from "@/lib/axios";
import type {
  ApiResult,
  ApiSuccessPayload,
  AxiosConfigWithSkipToast,
  PaginatedRowsResponse,
} from "@/lib/axios";
import { buildListUrl } from "@/lib/apiHelpers";
import type {
  ClientCollectionActivity,
  ClientCollectionActivityType,
  ClientDetailHeader,
  ClientDeactivationReason,
  CreateClientCollectionActivityPayload,
  DeactivateClientPayload,
  ManualLateFeePreview,
} from "@/types/clientes.types";
import type {
  CancelClientPurchasePayload,
  SaleCancelReason,
} from "@/types/cancelPurchase.types";
import type { ClientPurchaseDetailApi } from "@/types/clientPurchase.types";
import { dataUrlToFile } from "@/utils/creditApplicationIntake";
import type { CreditApplicationFormPayload } from "@/types/credit-application-form.types";
import type { DocumentFileReference } from "@/types/document-file.types";
import {
  collectRemovedFileIds,
  getClientDocumentationLists,
  toDocumentFileReferencePayload,
} from "@/utils/credit-application-documents";

export type ClientStatus = "active" | "blocked" | "cesado" | "cancelado";

export type ClientCreditStatus = "ACTIVE" | "MOROSO";

export type ClientType = "CASH" | "CREDIT";

export type ClientInformationSection =
  | "basic"
  | "family"
  | "address"
  | "employment"
  | "references"
  | "documentation";

export interface ClientAddressItem {
  id: number;
  /** Addresses.id — use this for SaleDelivery.address_id */
  addressId: number;
  addressType: string;
  isPrimary: boolean;
  street: string;
  externalNumber: string | null;
  internalNumber: string | null;
  postalCode: string | null;
  neighborhoodFullCode: string;
  neighborhoodName: string;
  latitude?: string | null;
  longitude?: string | null;
}

export interface Client {
  id: number;
  firstName: string;
  lastSurname: string;
  secondSurname: string | null;
  fullName: string;
  phoneNumber: string | null;
  email: string | null;
  status: string | null;
  clientType: ClientType;
  creditStatus: ClientCreditStatus | null;
  creditAvailable?: number | null;
  biometricsPending?: boolean;
  addresses: ClientAddressItem[];
  primaryAddressFormatted: string | null;
  originBranch: { id: number; name: string } | null;
  isPayroll: boolean;
  rfc?: string | null;
  businessName?: string | null;
  taxRegimeId?: number | null;
  cfdiUseId?: number | null;
  billingPostalCode?: string | null;
  billingStreet?: string | null;
  sendInvoiceByEmail?: boolean;
  invoiceEmail?: string | null;
  invoiceWhatsappNumber?: string | null;
}

export type ClientSortField = "fullName" | "id";
export type ClientSortOrder = "asc" | "desc";

/** `0` = clientes sin sucursal de origen asignada. */
export const CLIENT_ORIGIN_BRANCH_UNASSIGNED = 0;

export interface GetClientsParams {
  page: number;
  limit: number;
  search?: string;
  status?: ClientStatus;
  client_id?: number;
  client_type?: ClientType;
  sortField?: ClientSortField;
  sortOrder?: ClientSortOrder;
  origin_branch_id?: number;
  is_payroll?: boolean;
}

export type GetClientsResponse = PaginatedRowsResponse<Client>;

export type ClientInformationSectionResponse = {
  clientId: number;
  creditApplicationId: number | null;
  section: ClientInformationSection;
  data: Record<string, unknown>;
};

type ClientDocumentUploadResponse = {
  success: true;
  message: string;
  documentId: number;
  file: DocumentFileReference;
  documentTypeCode: string;
};

const BASE = "/clients";

export async function getClients(
  params: GetClientsParams
): Promise<ApiResult<GetClientsResponse>> {
  return get<GetClientsResponse>(buildListUrl(BASE, params));
}

export async function getClientDetail(
  clientId: number
): Promise<ApiResult<ClientDetailHeader>> {
  return get<ClientDetailHeader>(`${BASE}/${clientId}/detail`);
}

export async function updateClientOriginBranch(
  clientId: number,
  originBranchId: number,
): Promise<
  ApiResult<{
    success: true;
    message: string;
    originBranch: { id: number; name: string };
  }>
> {
  return patch(`${BASE}/${clientId}/origin-branch`, { originBranchId });
}

export async function setClientPayroll(
  clientId: number,
  active: boolean,
): Promise<
  ApiResult<{
    success: true;
    message: string;
    isPayroll: boolean;
    carriedOverLateFee: number;
  }>
> {
  return patch(`${BASE}/${clientId}/payroll`, { active });
}

export async function getManualLateFeePreview(
  clientId: number,
  days: number,
): Promise<ApiResult<ManualLateFeePreview>> {
  return get<ManualLateFeePreview>(
    buildListUrl(`${BASE}/${clientId}/payroll/late-fees/preview`, { days }),
    { skipGlobalErrorToast: true },
  );
}

export async function applyManualLateFee(
  clientId: number,
  payload: { days: number; reportToBuro: boolean },
): Promise<
  ApiResult<{
    success: true;
    message: string;
    total: number;
    installmentsCount: number;
    buroReportRequested: boolean;
  }>
> {
  return post(`${BASE}/${clientId}/payroll/late-fees`, payload);
}

export async function requestClientBuroStatusReport(
  clientId: number,
): Promise<
  ApiResult<{ success: true; message: string; alreadyPending: boolean }>
> {
  return post(`${BASE}/${clientId}/payroll/buro-reports`, {});
}

export interface EnrollClientBiometricsPayload {
  ineFrontImage: string;
  ineBackImage: string;
  selfieImage: string;
  ineExecutionId?: string | null;
  livenessExecutionId?: string | null;
}

export interface EnrollClientBiometricsResponse {
  success: true;
  message: string;
  ocrStatus: "SUCCESS" | "FAILED";
  faceMatch: {
    status: "SUCCESS";
    score: number;
  };
  biometricsEnrolled: true;
}

const ENROLL_BIOMETRICS_TIMEOUT_MS = 120_000;

export async function enrollClientBiometrics(
  clientId: number,
  payload: EnrollClientBiometricsPayload,
): Promise<EnrollClientBiometricsResponse> {
  const ineFront = payload.ineFrontImage.trim();
  const ineBack = payload.ineBackImage.trim();
  const faceCapture = payload.selfieImage.trim();
  if (!ineFront || !ineBack || !faceCapture) {
    throw new Error(
      "Faltan la INE y la selfie para actualizar la biometría del cliente.",
    );
  }

  const formData = new FormData();
  const ineExecutionId = payload.ineExecutionId?.trim();
  if (ineExecutionId) {
    formData.append("ineExecutionId", ineExecutionId);
  }
  const livenessExecutionId = payload.livenessExecutionId?.trim();
  if (livenessExecutionId) {
    formData.append("livenessExecutionId", livenessExecutionId);
  }
  formData.append("ineFront", dataUrlToFile(ineFront, "ine-front"));
  formData.append("ineBack", dataUrlToFile(ineBack, "ine-back"));
  formData.append("faceCapture", dataUrlToFile(faceCapture, "face-capture"));

  const result = await post<EnrollClientBiometricsResponse>(
    `${BASE}/${clientId}/biometrics/enroll`,
    formData,
    {
      timeout: ENROLL_BIOMETRICS_TIMEOUT_MS,
      headers: { "Content-Type": "multipart/form-data" },
      skipGlobalErrorToast: true,
    },
  );
  if (result.error || !result.data) {
    throw new Error(
      result.error?.message
        ?? "No se pudo actualizar la biometría. Intenta nuevamente.",
    );
  }
  return result.data;
}

export async function getClientInformationSection(
  clientId: number,
  section: ClientInformationSection
): Promise<ApiResult<ClientInformationSectionResponse>> {
  return get<ClientInformationSectionResponse>(
    `${BASE}/${clientId}/information?section=${encodeURIComponent(section)}`
  );
}

export async function updateClientInformationSection(
  clientId: number,
  section: ClientInformationSection,
  payload: Record<string, unknown>
): Promise<ApiResult<ApiSuccessPayload>> {
  return patch<ApiSuccessPayload>(
    `${BASE}/${clientId}/information?section=${encodeURIComponent(section)}`,
    payload,
    { skipGlobalErrorToast: true }
  );
}

export async function uploadClientDocument(
  clientId: number,
  type: string,
  file: File
): Promise<ApiResult<ClientDocumentUploadResponse>> {
  const formData = new FormData();
  formData.append("file", file);
  return post<ClientDocumentUploadResponse>(
    `${BASE}/${clientId}/documents/upload?type=${encodeURIComponent(type)}`,
    formData,
    {
      headers: { "Content-Type": "multipart/form-data" },
      skipGlobalErrorToast: true,
    }
  );
}

export function buildClientSectionPayload(
  section: Exclude<
    keyof Omit<CreditApplicationFormPayload, "id" | "biometrics" | "guarantor">,
    never
  >,
  payload: CreditApplicationFormPayload
): Record<string, unknown> {
  switch (section) {
    case "basicInformation": {
      const maritalStatusId = Number.parseInt(
        payload.basicInformation.maritalStatus,
        10
      );
      const originBranchId = Number.parseInt(
        payload.basicInformation.originBranchId ?? "",
        10,
      );
      return {
        basicInformation: {
          firstName: payload.basicInformation.firstName.trim(),
          lastName: payload.basicInformation.lastName.trim(),
          secondLastName: payload.basicInformation.secondLastName.trim(),
          birthDate: payload.basicInformation.birthDate.trim(),
          maritalStatusId: Number.isFinite(maritalStatusId)
            ? maritalStatusId
            : null,
          curp: payload.basicInformation.curp.trim(),
          rfc: payload.basicInformation.rfc.trim(),
          email: payload.basicInformation.email.trim(),
          whatsappNumber: payload.basicInformation.whatsappNumber.trim(),
          ...(Number.isFinite(originBranchId) && originBranchId > 0
            ? { originBranchId }
            : {}),
        },
      };
    }
    case "family":
      return {
        family: {
          hasSpouse: payload.family.hasSpouse,
          spouseName: payload.family.spouseName.trim(),
          spousePhone: payload.family.spousePhone.trim(),
          dependentsCount: payload.family.dependentsCount,
        },
      };
    case "address": {
      const housingTypeId = Number.parseInt(payload.address.housingType, 10);
      const residenceTimeValue = Number.parseInt(payload.address.residenceTimeValue, 10);
      const previousResidenceTimeValue = Number.parseInt(
        payload.address.previousResidenceTimeValue,
        10
      );
      return {
        address: {
          postalCode: payload.address.postalCode.trim(),
          neighborhoodFullCode: payload.address.neighborhoodFullCode.trim(),
          state: payload.address.state.trim(),
          city: payload.address.city.trim(),
          street: payload.address.street.trim(),
          externalNumber: payload.address.externalNumber.trim(),
          internalNumber: payload.address.internalNumber.trim(),
          betweenStreets: payload.address.betweenStreets.trim(),
          housingTypeId: Number.isFinite(housingTypeId) ? housingTypeId : null,
          residenceTimeValue: Number.isFinite(residenceTimeValue) ? residenceTimeValue : null,
          residenceTimeUnit: payload.address.residenceTimeUnit || null,
          previousAddress: payload.address.previousAddress.trim(),
          previousResidenceTimeValue: Number.isFinite(previousResidenceTimeValue)
            ? previousResidenceTimeValue
            : null,
          previousResidenceTimeUnit: payload.address.previousResidenceTimeUnit || null,
        },
      };
    }
    case "employment": {
      const employmentSection: {
        spouseHasEmployment: boolean;
        applicant: Record<string, unknown>;
        spouse?: Record<string, unknown>;
      } = {
        spouseHasEmployment: payload.employment.spouseHasEmployment,
        applicant: {
          company: payload.employment.company.trim(),
          postalCode: payload.employment.postalCode.trim(),
          neighborhoodFullCode: payload.employment.neighborhoodFullCode.trim(),
          state: payload.employment.state.trim(),
          city: payload.employment.city.trim(),
          street: payload.employment.street.trim(),
          externalNumber: payload.employment.externalNumber.trim(),
          internalNumber: payload.employment.internalNumber.trim(),
          seniorityYears: payload.employment.seniorityYears.trim(),
          position: payload.employment.position.trim(),
          department: payload.employment.department.trim(),
          monthlyIncome: payload.employment.monthlyIncome.trim(),
          companyPhone: payload.employment.companyPhone.trim(),
          hasOtherIncome: payload.employment.hasOtherIncome,
          otherIncomeAmount: payload.employment.otherIncomeAmount.trim(),
          otherIncomeSource: payload.employment.otherIncomeSource.trim(),
        },
      };
      if (payload.employment.spouseHasEmployment) {
        employmentSection.spouse = {
          company: payload.employment.spouseCompany.trim(),
          postalCode: payload.employment.spousePostalCode.trim(),
          neighborhoodFullCode:
            payload.employment.spouseNeighborhoodFullCode.trim(),
          state: payload.employment.spouseState.trim(),
          city: payload.employment.spouseCity.trim(),
          street: payload.employment.spouseStreet.trim(),
          externalNumber: payload.employment.spouseExternalNumber.trim(),
          internalNumber: payload.employment.spouseInternalNumber.trim(),
          seniorityYears: payload.employment.spouseSeniorityYears.trim(),
          position: payload.employment.spousePosition.trim(),
          department: payload.employment.spouseDepartment.trim(),
          monthlyIncome: payload.employment.spouseMonthlyIncome.trim(),
          companyPhone: payload.employment.spouseCompanyPhone.trim(),
        };
      }
      return { employment: employmentSection };
    }
    case "references":
      return {
        references: {
          workReference: {
            company: payload.references.company.trim(),
            phone: payload.references.phone.trim(),
            clientPosition: payload.references.clientPosition.trim(),
            seniorityYears: payload.references.seniorityYears.trim(),
            respondentNameAndPosition:
              payload.references.respondentNameAndPosition.trim(),
          },
          familyReferences: payload.references.familyReferences.map(
            (reference) => {
              const nameParts = reference.name.trim().split(/\s+/);
              const firstName = nameParts[0] ?? "";
              const lastName = nameParts.slice(1).join(" ");
              const relationshipId = Number.parseInt(
                reference.relationshipId,
                10
              );
              return {
                firstName,
                lastName,
                relationshipId: Number.isFinite(relationshipId)
                  ? relationshipId
                  : null,
                address: reference.address.trim(),
                phone: reference.phone.trim(),
              };
            }
          ),
        },
      };
    case "documentation": {
      const { documentation } = payload;
      return {
        documentation: {
          incomeProofFiles: toDocumentFileReferencePayload(documentation.incomeProofFiles),
          employmentProofLetterFiles: toDocumentFileReferencePayload(
            documentation.employmentProofLetterFiles
          ),
          ineFrontFiles: toDocumentFileReferencePayload(documentation.ineFrontFiles),
          ineBackFiles: toDocumentFileReferencePayload(documentation.ineBackFiles),
          // Solo ids de `ClientDocument`: un respaldo de la solicitud se quita
          // dejando de enviarlo, nunca por `removeFileIds`.
          removeFileIds: collectRemovedFileIds(
            documentation.persistedFileIds,
            getClientDocumentationLists(documentation),
            "client"
          ),
        },
      };
    }
  }
}

export async function getClientCollectionActivities(
  clientId: number
): Promise<ApiResult<ClientCollectionActivity[]>> {
  return get<ClientCollectionActivity[]>(
    `${BASE}/${clientId}/collection-activities`
  );
}

export async function getClientCollectionActivityTypes(): Promise<
  ApiResult<ClientCollectionActivityType[]>
> {
  return get<ClientCollectionActivityType[]>(`${BASE}/collection-activity-types`);
}

export async function createClientCollectionActivity(
  clientId: number,
  payload: CreateClientCollectionActivityPayload
): Promise<ApiResult<ClientCollectionActivity>> {
  return post<ClientCollectionActivity>(
    `${BASE}/${clientId}/collection-activities`,
    payload
  );
}

export async function getClientDeactivationReasons(): Promise<
  ApiResult<ClientDeactivationReason[]>
> {
  return get<ClientDeactivationReason[]>(`${BASE}/deactivation-reasons`);
}

export async function deactivateClient(
  clientId: number,
  payload: DeactivateClientPayload
): Promise<ApiResult<ApiSuccessPayload>> {
  return post<ApiSuccessPayload>(`${BASE}/${clientId}/deactivate`, payload);
}

export async function getSaleCancelReasons(): Promise<
  ApiResult<SaleCancelReason[]>
> {
  return get<SaleCancelReason[]>(`${BASE}/sale-cancel-reasons`);
}

export async function getClientPurchaseDetail(
  clientId: number,
  saleId: number
): Promise<ApiResult<ClientPurchaseDetailApi>> {
  return get<ClientPurchaseDetailApi>(`${BASE}/${clientId}/purchases/${saleId}`);
}

export async function cancelClientPurchase(
  clientId: number,
  saleId: number,
  payload: CancelClientPurchasePayload
): Promise<ApiResult<ApiSuccessPayload>> {
  return post<ApiSuccessPayload>(
    `${BASE}/${clientId}/purchases/${saleId}/cancel`,
    payload
  );
}

export interface SendClientAccountStatementWhatsappResult {
  sentTo: string;
}

async function blobFromPdfResponse(
  data: unknown,
  fallbackMessage: string,
): Promise<Blob> {
  if (data instanceof Blob) {
    const looksJson =
      data.type.includes("application/json") || data.type.includes("text/plain");
    if (looksJson) {
      const text = await data.text();
      try {
        const json = JSON.parse(text) as {
          error?: { message?: string };
          message?: string;
        };
        throw new Error(json.error?.message ?? json.message ?? fallbackMessage);
      } catch (error) {
        if (error instanceof SyntaxError) {
          throw new Error(fallbackMessage);
        }
        throw error;
      }
    }
    return data.type.includes("pdf")
      ? data
      : new Blob([data], { type: "application/pdf" });
  }

  return new Blob([data as BlobPart], { type: "application/pdf" });
}

export async function getClientAccountStatementPdf(
  clientId: number,
): Promise<Blob> {
  try {
    const response = await api.get(`${BASE}/${clientId}/account-statement/pdf`, {
      responseType: "blob",
      skipGlobalErrorToast: true,
    } as AxiosConfigWithSkipToast);
    return blobFromPdfResponse(
      response.data,
      "No se pudo generar el estado de cuenta",
    );
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.data instanceof Blob) {
      return blobFromPdfResponse(
        error.response.data,
        "No se pudo generar el estado de cuenta",
      );
    }
    throw error instanceof Error
      ? error
      : new Error("No se pudo generar el estado de cuenta");
  }
}

export async function sendClientAccountStatementWhatsapp(
  clientId: number,
): Promise<ApiResult<SendClientAccountStatementWhatsappResult>> {
  return post<SendClientAccountStatementWhatsappResult>(
    `${BASE}/${clientId}/account-statement/whatsapp`,
    undefined,
    { skipGlobalErrorToast: true },
  );
}
