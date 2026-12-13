import { get, patch, post } from "@/lib/axios";
import type { ApiSuccessPayload } from "@/lib/axios";
import type { PaginatedRowsResponse } from "@/lib/axios";
import { buildListUrl } from "@/lib/apiHelpers";
import type { CreditApplicationBiometricsData } from "@/types/credit-application-form.types";
import { dataUrlToFile } from "@/utils/creditApplicationIntake";
import { sanitizeFormValues } from "@/utils/sanitizeInput";
import type {
  CreditApplicationDocumentFile,
  CreditApplicationFormPayload,
  FamilyReference,
} from "@/types/credit-application-form.types";
import type { DocumentFileReference } from "@/types/document-file.types";
import type {
  RejectCreditApplicationResponse,
} from "@/types/solicitud-credito-detail.types";
import { toRemoteDocumentFile } from "@/services/files.service";
import {
  collectOwnFileIds,
  collectRemovedFileIds,
  toDocumentFileReferencePayload,
} from "@/utils/credit-application-documents";

interface CreditApplicationCatalogItem {
  id: number | null;
  name: string;
}

interface CreditApplicationNeighborhood {
  code: string;
  fullCode?: string;
  name: string;
  state: string;
  municipality: string;
}

interface CreditApplicationBasicInformationResponse {
  name: string;
  lastName: string;
  secondLastName: string;
  birthDate: string;
  curp: string;
  rfc: string;
  phoneNumber: string;
  phoneVerifiedAt?: string | null;
  email: string;
  maritalStatus: CreditApplicationCatalogItem;
  originBranch?: { id: number; name: string } | null;
}

interface CreditApplicationFamilyResponse {
  hasSpouse: boolean;
  spouseName: string | null;
  spousePhone: string | null;
  economicDependents: number;
}

interface CreditApplicationAddressResponse {
  id: number;
  postalCode: string;
  street: string;
  externalNumber: string;
  internalNumber: string;
  neighborhood: CreditApplicationNeighborhood;
  betweenStreets: string;
  latitude: string;
  longitude: string;
  housingType: CreditApplicationCatalogItem;
  residenceTimeValue: number | null;
  residenceTimeUnit: "months" | "years" | null;
  previousAddress: string;
  previousResidenceTimeValue: number | null;
  previousResidenceTimeUnit: "months" | "years" | null;
}

interface CreditApplicationEmploymentPersonResponse {
  companyName: string;
  postalCode: string;
  neighborhoodFullCode: string;
  state: string;
  city: string;
  street: string;
  externalNumber: string;
  internalNumber: string;
  companyAddress: string;
  companyPhone: string;
  position: string;
  department: string;
  seniorityYears: number;
  monthlyIncome: number;
  hasOtherIncome: boolean;
  otherIncomeAmount: number;
  otherIncomeDescription: string;
}

interface CreditApplicationEmploymentResponse {
  applicant: CreditApplicationEmploymentPersonResponse;
  spouse: CreditApplicationEmploymentPersonResponse;
}

interface CreditApplicationReferencesResponse {
  work: {
    companyName: string;
    companyPhone: string;
    applicantPosition: string;
    seniorityYears: number;
    answeredBy: string;
    answeredByPosition: string;
  };
  family: Array<{
    firstName: string;
    lastName: string;
    relationship: CreditApplicationCatalogItem;
    address: string;
    phone: string;
  }>;
}

interface CreditApplicationDocumentationResponse {
  incomeProofFiles: DocumentFileReference[];
  employmentProofLetterFiles: DocumentFileReference[];
  ineFrontFiles: DocumentFileReference[];
  ineBackFiles: DocumentFileReference[];
  guarantorIneFrontFiles: DocumentFileReference[];
  guarantorIneBackFiles: DocumentFileReference[];
  bureauAuthorizationSignatureFiles?: DocumentFileReference[];
  faceCaptureFiles?: DocumentFileReference[];
}

interface CreditApplicationGuarantorResponse {
  fullName: string;
  birthDate: string;
  curp: string;
  rfc: string;
  phone: string;
  hasSpouse: boolean;
  maritalStatus: CreditApplicationCatalogItem;
  address: {
    postalCode: string;
    street: string;
    externalNumber: string;
    internalNumber: string;
    neighborhoodFullCode: string;
    state: string;
    city: string;
    betweenStreets: string;
    previousAddress: string;
    previousResidenceTimeValue: number | null;
    previousResidenceTimeUnit: "months" | "years" | null;
  };
}

export interface AdditionalInformationCatalogItem {
  code: string;
  name: string;
  description: string | null;
  requestKind: "file_upload" | "form";
}

export interface AdditionalInformationRequestedItem {
  code: string;
  name: string;
  description: string | null;
  requestFlag: boolean;
  requestedAt: string;
}

interface AdditionalInformationCatalogApiItem {
  code?: unknown;
  name?: unknown;
  description?: unknown;
  helperText?: unknown;
  requestKind?: unknown;
  kind?: unknown;
  type?: unknown;
}

export interface CreditApplicationDetailResponse {
  id: number;
  status: string;
  rejectionReason?: string | null;
  approvalSummary?: {
    clientId: number | null;
    baseCreditLineAmount: number | null;
  };
  basicInformation: CreditApplicationBasicInformationResponse;
  family: CreditApplicationFamilyResponse;
  address: CreditApplicationAddressResponse;
  employment: CreditApplicationEmploymentResponse;
  references: CreditApplicationReferencesResponse;
  documentation?: CreditApplicationDocumentationResponse;
  guarantor?: CreditApplicationGuarantorResponse;
  additionalInformationRequested?: AdditionalInformationRequestedItem[];
  creditBureau?: {
    clientAuthorized: boolean;
    queryStatus: "NOT_QUERIED" | "SUCCESS" | "FAILED";
    score: number | null;
    scoreLabel: string;
    scoreLevel: "excellent" | "good" | "fair" | "poor";
    queriedAt: string | null;
    signatureFile?: DocumentFileReference;
    canQueryNow?: boolean;
    missingFields?: string[];
    /** FOLY-287: approval waits for Buró only when this is true. */
    requiredForApproval?: boolean;
  };
  faceMatch?: {
    status: "SUCCESS" | "FAILED" | "NOT_VERIFIED";
    score: number | null;
  };
}

export interface IdentityConflictsResult {
  hasExistingClient: boolean;
  hasExistingApplication: boolean;
}

export interface CreditApplicationApprovalOptionsResponse {
  creditApplicationId: number;
  minApprovedAmount: number;
  suggestedApprovedAmount: number;
  maxApprovedAmount: number;
  interestRate: number;
}

export interface ApproveCreditApplicationRequest {
  approvedAmount: number;
  interestRate: number;
  comments?: string;
}

export interface ApproveCreditApplicationResponse {
  success: boolean;
  message: string;
  status: "APPROVED";
  creditApplicationId: number;
  clientId: number;
}

export interface CreditApplicationOtpStateResponse {
  verified: boolean;
  canSend: boolean;
  cooldownUntil: string | null;
  expiresAt: string | null;
  attemptsLeft: number;
  message: string;
}

const BASE = "/credit-applications";

const INTAKE_CREATE_TIMEOUT_MS = 120_000;

export interface CreateCreditApplicationFromIntakeResult {
  id: number;
  folio: string;
  message: string;
}

type SaveSectionRequest = {
  basicInformation?: Record<string, unknown>;
  family?: Record<string, unknown>;
  address?: Record<string, unknown>;
  employment?: Record<string, unknown>;
  references?: Record<string, unknown>;
  documentation?: Record<string, unknown>;
  guarantor?: Record<string, unknown>;
};

type SaveSectionResponse = {
  success: boolean;
  message: string;
};

type SubmitCreditApplicationResponse = {
  success: boolean;
  message: string;
  status: string;
  creditApplicationId: number;
};

type UploadDocumentResponse = {
  success: boolean;
  message: string;
  documentId: number;
  file: DocumentFileReference;
  documentTypeCode: string;
};

type CreditApplicationDocumentTypeCode =
  | "INE_FRONT"
  | "INE_BACK"
  | "FACE_CAPTURE"
  | "BUREAU_AUTHORIZATION_SIGNATURE"
  | "INCOME_PROOF"
  | "EMPLOYMENT_PROOF_LETTER"
  | "GUARANTOR_INE_FRONT"
  | "GUARANTOR_INE_BACK";

function splitReferenceName(value: string): { firstName: string; lastName: string } {
  const normalized = value.trim().replace(/\s+/g, " ");
  if (!normalized) {
    return { firstName: "", lastName: "" };
  }

  const parts = normalized.split(" ");
  if (parts.length === 1) {
    return { firstName: normalized, lastName: "" };
  }

  return {
    firstName: parts.slice(0, -1).join(" "),
    lastName: parts[parts.length - 1] ?? "",
  };
}

function mapFamilyReferences(references: FamilyReference[]) {
  return references
    .filter(
      (reference) =>
        reference.name.trim().length > 0 &&
        reference.relationshipId.trim().length > 0 &&
        reference.address.trim().length > 0 &&
        reference.phone.trim().length > 0
    )
    .map((reference) => {
      const { firstName, lastName } = splitReferenceName(reference.name);
      const relationshipId = Number.parseInt(reference.relationshipId, 10);
      return {
        firstName,
        lastName,
        relationshipId: Number.isFinite(relationshipId) ? relationshipId : null,
        address: reference.address.trim(),
        phone: reference.phone.trim(),
      };
    });
}

function buildSectionPayload(
  section: keyof Omit<CreditApplicationFormPayload, "id" | "biometrics">,
  payload: CreditApplicationFormPayload
): SaveSectionRequest {
  switch (section) {
    case "basicInformation": {
      const maritalStatusId = Number.parseInt(payload.basicInformation.maritalStatus, 10);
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
          maritalStatusId: Number.isFinite(maritalStatusId) ? maritalStatusId : null,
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
          neighborhoodFullCode: payload.employment.spouseNeighborhoodFullCode.trim(),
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

      return {
        employment: employmentSection,
      };
    }
    case "references":
      return {
        references: {
          workReference: {
            company: payload.references.company.trim(),
            phone: payload.references.phone.trim(),
            clientPosition: payload.references.clientPosition.trim(),
            seniorityYears: payload.references.seniorityYears.trim(),
            respondentNameAndPosition: payload.references.respondentNameAndPosition.trim(),
          },
          familyReferences: mapFamilyReferences(payload.references.familyReferences),
        },
      };
    case "documentation": {
      const supportingLists = getDocumentationSupportingLists(payload);
      return {
        documentation: {
          incomeProofFiles: toDocumentFileReferencePayload(payload.documentation.incomeProofFiles),
          employmentProofLetterFiles: toDocumentFileReferencePayload(
            payload.documentation.employmentProofLetterFiles
          ),
          removeFileIds: collectRemovedFileIds(
            payload.documentation.persistedFileIds,
            supportingLists,
            CREDIT_APPLICATION_SECTION_FILE_SOURCE
          ),
        },
      };
    }
    case "guarantor": {
      const maritalStatusId = Number.parseInt(payload.guarantor.maritalStatus, 10);
      return {
        guarantor: {
          fullName: payload.guarantor.fullName.trim(),
          postalCode: payload.guarantor.postalCode.trim(),
          neighborhoodFullCode: payload.guarantor.neighborhoodFullCode.trim(),
          state: payload.guarantor.state.trim(),
          city: payload.guarantor.city.trim(),
          street: payload.guarantor.street.trim(),
          externalNumber: payload.guarantor.externalNumber.trim(),
          internalNumber: payload.guarantor.internalNumber.trim(),
          betweenStreets: payload.guarantor.betweenStreets.trim(),
          birthDate: payload.guarantor.birthDate.trim(),
          maritalStatusId: Number.isFinite(maritalStatusId) ? maritalStatusId : null,
          curp: payload.guarantor.curp.trim(),
          rfc: payload.guarantor.rfc.trim(),
          phone: payload.guarantor.phone.trim(),
          hasSpouse: payload.guarantor.hasSpouse,
          identificationFrontFiles: toDocumentFileReferencePayload(
            payload.guarantor.identificationFrontFiles
          ),
          identificationBackFiles: toDocumentFileReferencePayload(
            payload.guarantor.identificationBackFiles
          ),
          removeFileIds: collectRemovedFileIds(
            payload.guarantor.persistedFileIds,
            getGuarantorLists(payload),
            CREDIT_APPLICATION_SECTION_FILE_SOURCE
          ),
        },
      };
    }
  }
}

/**
 * Tabla propia de las secciones de documentación y aval de la solicitud: solo
 * reconcilian archivos de apoyo. INE, selfie y firma se actualizan por su
 * propio endpoint (biometría), nunca desde el guardado de la sección.
 */
const CREDIT_APPLICATION_SECTION_FILE_SOURCE = "supporting" as const;

function getDocumentationSupportingLists(payload: CreditApplicationFormPayload) {
  return [
    payload.documentation.incomeProofFiles,
    payload.documentation.employmentProofLetterFiles,
  ];
}

function getGuarantorLists(payload: CreditApplicationFormPayload) {
  return [
    payload.guarantor.identificationFrontFiles,
    payload.guarantor.identificationBackFiles,
  ];
}

async function uploadCreditApplicationFile(
  applicationId: string,
  type: CreditApplicationDocumentTypeCode,
  file: File
): Promise<UploadDocumentResponse | null> {
  const formData = new FormData();
  formData.append("file", file);
  const result = await post<UploadDocumentResponse>(
    `${BASE}/${applicationId}/upload?type=${encodeURIComponent(type)}`,
    formData,
    {
      headers: { "Content-Type": "multipart/form-data" },
      skipGlobalErrorToast: true,
    }
  );
  if (result.error) return null;
  return result.data;
}

/**
 * Sube los archivos locales de una lista y los sustituye por su referencia
 * (`documentId` + `file` de la respuesta). Los ya almacenados se conservan tal
 * cual: su referencia es lo que mantiene vivo el archivo al guardar.
 */
async function ensureDocumentFilesUploaded(
  applicationId: string,
  files: CreditApplicationDocumentFile[],
  type: CreditApplicationDocumentTypeCode
): Promise<CreditApplicationDocumentFile[]> {
  const owner = { applicationId: Number(applicationId) };
  const resolved: CreditApplicationDocumentFile[] = [];
  for (const item of files) {
    if (item.file) {
      const uploaded = await uploadCreditApplicationFile(applicationId, type, item.file);
      if (!uploaded) continue;
      resolved.push({
        id: String(uploaded.documentId),
        name: item.name,
        remote: toRemoteDocumentFile(uploaded.file, owner),
        uploadedAt: item.uploadedAt ?? "Cargado",
      });
      continue;
    }
    if (item.remote) {
      resolved.push(item);
    }
  }
  return resolved;
}

export async function createCreditApplicationFromIntake(
  payload: CreditApplicationBiometricsData,
  clientId?: number,
  originBranchId?: number | null,
): Promise<CreateCreditApplicationFromIntakeResult> {
  const ineFront = payload.ineFrontImage?.trim();
  const ineBack = payload.ineBackImage?.trim();
  const faceCapture = payload.selfieImage?.trim();
  const signature = payload.signatureDataUrl?.trim();

  if (!ineFront || !ineBack || !faceCapture || !signature) {
    throw new Error("Faltan capturas obligatorias para crear la solicitud. Asegúrate de completar la captura biométrica antes de continuar.");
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
  if (clientId) {
    formData.append("clientId", String(clientId));
  }
  if (originBranchId != null && Number.isFinite(originBranchId) && originBranchId > 0) {
    formData.append("originBranchId", String(originBranchId));
  }
  formData.append("ineFront", dataUrlToFile(ineFront, "ine-front"));
  formData.append("ineBack", dataUrlToFile(ineBack, "ine-back"));
  formData.append("faceCapture", dataUrlToFile(faceCapture, "face-capture"));
  formData.append(
    "bureauAuthorizationSignature",
    dataUrlToFile(signature, "bureau-authorization-signature"),
  );

  const result = await post<CreateCreditApplicationFromIntakeResult>(
    BASE,
    formData,
    {
      timeout: INTAKE_CREATE_TIMEOUT_MS,
      headers: { "Content-Type": "multipart/form-data" },
      skipGlobalErrorToast: true,
    },
  );
  if (result.error || !result.data) {
    throw new Error(
      result.error?.message
        ?? "No se pudo crear la solicitud, intenta nuevamente.",
    );
  }
  return result.data;
}

interface StoredBiometricDocument {
  documentId: number;
  file: DocumentFileReference;
}

export interface UpdateIneBiometricsResponse {
  success: true;
  message: string;
  ineFront: StoredBiometricDocument;
  ineBack: StoredBiometricDocument;
  ocrStatus: "SUCCESS" | "FAILED";
  faceMatchInvalidated: true;
}

export interface UpdateFaceBiometricsResponse {
  success: true;
  message: string;
  faceCapture: StoredBiometricDocument;
  faceMatch: {
    status: "SUCCESS";
    score: number;
  };
}

export async function updateCreditApplicationIneBiometrics(
  applicationId: string,
  payload: {
    ineExecutionId?: string | null;
    ineFrontImage: string;
    ineBackImage: string;
  },
): Promise<UpdateIneBiometricsResponse> {
  const formData = new FormData();
  const ineExecutionId = payload.ineExecutionId?.trim();
  if (ineExecutionId) {
    formData.append("ineExecutionId", ineExecutionId);
  }
  formData.append("ineFront", dataUrlToFile(payload.ineFrontImage, "ine-front"));
  formData.append("ineBack", dataUrlToFile(payload.ineBackImage, "ine-back"));

  const result = await post<UpdateIneBiometricsResponse>(
    `${BASE}/${applicationId}/biometrics/ine`,
    formData,
    {
      timeout: INTAKE_CREATE_TIMEOUT_MS,
      headers: { "Content-Type": "multipart/form-data" },
      skipGlobalErrorToast: true,
    },
  );
  if (result.error || !result.data) {
    throw new Error(
      result.error?.message
        ?? "No se pudo actualizar el INE. Intenta nuevamente.",
    );
  }
  return result.data;
}

export async function updateCreditApplicationFaceBiometrics(
  applicationId: string,
  payload: {
    livenessExecutionId?: string | null;
    faceCaptureImage: string;
  },
): Promise<UpdateFaceBiometricsResponse> {
  const formData = new FormData();
  const livenessExecutionId = payload.livenessExecutionId?.trim();
  if (livenessExecutionId) {
    formData.append("livenessExecutionId", livenessExecutionId);
  }
  formData.append(
    "faceCapture",
    dataUrlToFile(payload.faceCaptureImage, "face-capture"),
  );

  const result = await post<UpdateFaceBiometricsResponse>(
    `${BASE}/${applicationId}/biometrics/face`,
    formData,
    {
      timeout: INTAKE_CREATE_TIMEOUT_MS,
      headers: { "Content-Type": "multipart/form-data" },
      skipGlobalErrorToast: true,
    },
  );
  if (result.error || !result.data) {
    throw new Error(
      result.error?.message
        ?? "No se pudo actualizar la captura facial. Intenta nuevamente.",
    );
  }
  return result.data;
}

export async function getCreditApplicationById(
  applicationId: string
): Promise<CreditApplicationDetailResponse | null> {
  const result = await get<CreditApplicationDetailResponse>(`${BASE}/${applicationId}`, {
    skipGlobalErrorToast: true,
  });
  if (result.error) return null;
  return result.data;
}

export interface ConsultCreditBureauResponse {
  success: boolean;
  message: string;
  consultStatus: string;
  reason?: string;
  creditBureau: NonNullable<CreditApplicationDetailResponse["creditBureau"]>;
}

export async function consultCreditBureau(
  applicationId: string | number,
): Promise<ConsultCreditBureauResponse | null> {
  const result = await post<ConsultCreditBureauResponse>(
    `${BASE}/${applicationId}/consult-buro`,
    {},
  );
  if (result.error) return null;
  return result.data;
}

export async function checkIdentityConflicts(
  identityValue: string,
  currentApplicationId?: string
): Promise<IdentityConflictsResult> {
  const normalizedIdentityValue = identityValue.trim();
  if (!normalizedIdentityValue) {
    return {
      hasExistingClient: false,
      hasExistingApplication: false,
    };
  }

  const [clientsResponse, applicationsResponse] = await Promise.all([
    get<PaginatedRowsResponse<{ id: number }>>(
      buildListUrl("/clients", {
        page: 1,
        limit: 1,
        search: normalizedIdentityValue,
      }),
      { skipGlobalErrorToast: true }
    ),
    get<PaginatedRowsResponse<{ id: number }>>(
      buildListUrl(BASE, {
        page: 1,
        limit: 5,
        search: normalizedIdentityValue,
      }),
      { skipGlobalErrorToast: true }
    ),
  ]);

  const clients = clientsResponse.data;
  const applications = applicationsResponse.data;
  if (!clients || !applications) {
    return {
      hasExistingClient: false,
      hasExistingApplication: false,
    };
  }
  const parsedCurrentApplicationId = Number.parseInt(currentApplicationId ?? "", 10);
  const hasCurrentApplicationId = Number.isFinite(parsedCurrentApplicationId);

  const hasExistingApplication = applications.rows.some(
    (application) => !hasCurrentApplicationId || application.id !== parsedCurrentApplicationId
  );

  return {
    hasExistingClient: clients.rows.length > 0,
    hasExistingApplication,
  };
}

export async function getAdditionalInformationCatalog(): Promise<AdditionalInformationCatalogItem[]> {
  const result = await get<AdditionalInformationCatalogApiItem[]>(`${BASE}/additional-information/catalog`, {
    skipGlobalErrorToast: true,
  });
  const catalogItems = result.data ?? [];

  return catalogItems.reduce<AdditionalInformationCatalogItem[]>((acc, item) => {
    const code = typeof item.code === "string" ? item.code.trim() : "";
    const name = typeof item.name === "string" ? item.name.trim() : "";
    const descriptionValue =
      typeof item.description === "string" ? item.description : typeof item.helperText === "string" ? item.helperText : null;
    const requestKindValue = item.requestKind ?? item.kind ?? item.type;
    const requestKind = requestKindValue === "form" ? "form" : "file_upload";

    if (!code || !name) {
      return acc;
    }

    acc.push({
      code,
      name,
      description: descriptionValue?.trim() || null,
      requestKind,
    });

    return acc;
  }, []);
}

export async function requestCreditApplicationAdditionalInformation(
  applicationId: string,
  codes: string[]
): Promise<ApiSuccessPayload | null> {
  const result = await post<ApiSuccessPayload>(`${BASE}/${applicationId}/additional-information`, { codes }, {
    skipGlobalErrorToast: true,
  });
  if (result.error) return null;
  return result.data;
}

export async function sendCreditApplicationOtp(
  applicationId: string,
  whatsappNumber: string,
): Promise<CreditApplicationOtpStateResponse> {
  const result = await post<CreditApplicationOtpStateResponse>(`${BASE}/${applicationId}/otp/send`, { whatsappNumber }, { skipGlobalErrorToast: true });
  if (result.error) {
    const e = new Error(result.error.message) as Error & { apiError?: { message: string } };
    e.apiError = { message: result.error.message };
    throw e;
  }
  if (!result.data) {
    const e = new Error("No se pudo enviar el OTP por WhatsApp") as Error & { apiError?: { message: string } };
    e.apiError = { message: "No se pudo enviar el OTP por WhatsApp" };
    throw e;
  }
  return result.data;
}

export async function verifyCreditApplicationOtp(
  applicationId: string,
  whatsappNumber: string,
  otpCode: string,
): Promise<CreditApplicationOtpStateResponse | null> {
  const result = await post<CreditApplicationOtpStateResponse>(
    `${BASE}/${applicationId}/otp/verify`,
    {
      whatsappNumber,
      otpCode,
    },
    { skipGlobalErrorToast: true },
  );
  if (result.error) return null;
  return result.data;
}

export async function saveCreditApplication(
  payload: CreditApplicationFormPayload,
  options?: {
    includeGuarantorSection?: boolean;
    sections?: Array<keyof Omit<CreditApplicationFormPayload, "id" | "biometrics">>;
  }
): Promise<{ id: string } | null> {
  const applicationId = payload.id?.trim();
  if (!applicationId) {
    return null;
  }

  const includeGuarantorSection = options?.includeGuarantorSection ?? true;
  const defaultSections: Array<keyof Omit<CreditApplicationFormPayload, "id" | "biometrics">> = [
    "basicInformation",
    "family",
    "address",
    "employment",
    "references",
    "documentation",
    ...(includeGuarantorSection ? ["guarantor" as const] : []),
  ];
  const sections = options?.sections ?? defaultSections;

  for (const section of sections) {
    const saved = await saveCreditApplicationSection(applicationId, section, payload);
    if (!saved) return null;
  }

  return { id: applicationId };
}

export async function saveCreditApplicationSection(
  applicationId: string,
  section: keyof Omit<CreditApplicationFormPayload, "id" | "biometrics">,
  payload: CreditApplicationFormPayload
): Promise<SaveSectionResponse | null> {
  if (section === "documentation") {
    payload.documentation = {
      ...payload.documentation,
      incomeProofFiles: await ensureDocumentFilesUploaded(
        applicationId,
        payload.documentation.incomeProofFiles,
        "INCOME_PROOF"
      ),
      employmentProofLetterFiles: await ensureDocumentFilesUploaded(
        applicationId,
        payload.documentation.employmentProofLetterFiles,
        "EMPLOYMENT_PROOF_LETTER"
      ),
    };
  }

  if (section === "guarantor") {
    payload.guarantor = {
      ...payload.guarantor,
      identificationFrontFiles: await ensureDocumentFilesUploaded(
        applicationId,
        payload.guarantor.identificationFrontFiles,
        "GUARANTOR_INE_FRONT"
      ),
      identificationBackFiles: await ensureDocumentFilesUploaded(
        applicationId,
        payload.guarantor.identificationBackFiles,
        "GUARANTOR_INE_BACK"
      ),
    };
  }

  const requestPayload = sanitizeFormValues(buildSectionPayload(section, payload));
  const result = await patch<SaveSectionResponse>(`${BASE}/${applicationId}`, requestPayload, {
    skipGlobalErrorToast: true,
  });
  if (result.error) return null;

  if (section === "documentation") {
    payload.documentation.persistedFileIds = collectOwnFileIds(
      getDocumentationSupportingLists(payload),
      CREDIT_APPLICATION_SECTION_FILE_SOURCE
    );
  }
  if (section === "guarantor") {
    payload.guarantor.persistedFileIds = collectOwnFileIds(
      getGuarantorLists(payload),
      CREDIT_APPLICATION_SECTION_FILE_SOURCE
    );
  }
  return result.data;
}

export async function submitCreditApplicationForReview(
  applicationId: string
): Promise<SubmitCreditApplicationResponse | null> {
  const result = await patch<SubmitCreditApplicationResponse>(
    `${BASE}/${applicationId}/submit`,
    {},
    { skipGlobalErrorToast: true }
  );
  if (result.error) return null;
  return result.data;
}

export async function rejectCreditApplication(
  applicationId: string,
  payload: { comments: string },
): Promise<RejectCreditApplicationResponse | null> {
  const result = await patch<RejectCreditApplicationResponse>(
    `${BASE}/${applicationId}/reject`,
    payload,
    {
      skipGlobalErrorToast: true,
    },
  );
  if (result.error) return null;
  return result.data;
}

export async function getCreditApplicationApprovalOptions(
  applicationId: string,
): Promise<CreditApplicationApprovalOptionsResponse | null> {
  const result = await get<CreditApplicationApprovalOptionsResponse>(
    `${BASE}/${applicationId}/approval-options`,
    { skipGlobalErrorToast: true },
  );
  if (result.error) return null;
  return result.data;
}

export async function approveCreditApplication(
  applicationId: string,
  payload: ApproveCreditApplicationRequest,
): Promise<ApproveCreditApplicationResponse | null> {
  const result = await patch<ApproveCreditApplicationResponse>(
    `${BASE}/${applicationId}/approve`,
    payload,
    { skipGlobalErrorToast: true },
  );
  if (result.error) return null;
  return result.data;
}
