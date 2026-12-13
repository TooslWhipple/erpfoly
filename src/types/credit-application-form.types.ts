import type { RemoteDocumentFile } from "@/types/document-file.types";

export type CreditApplicationTabId =
  | "basic-information"
  | "family"
  | "address"
  | "employment"
  | "references"
  | "documentation"
  | "guarantor";

export interface BasicInformationFormValues {
  firstName: string;
  lastName: string;
  secondLastName: string;
  birthDate: string;
  maritalStatus: string;
  curp: string;
  rfc: string;
  email: string;
  whatsappNumber: string;
  securityCode: string;
  /** Sucursal de origen administrativa (id como string para FormSelect). */
  originBranchId?: string;
}

export interface BasicInformationFormErrors {
  firstName?: string;
  lastName?: string;
  secondLastName?: string;
  birthDate?: string;
  maritalStatus?: string;
  curp?: string;
  rfc?: string;
  email?: string;
  whatsappNumber?: string;
  securityCode?: string;
  originBranchId?: string;
}

export interface CreditApplicationBiometricsData {
  ineFrontImage: string | null;
  ineBackImage: string | null;
  selfieImage: string | null;
  ineExecutionId?: string | null;
  livenessExecutionId?: string | null;
  signatureDataUrl: string | null;
  completedAt: string | null;
}

export interface FamilyTabValues {
  hasSpouse: boolean;
  spouseName: string;
  spousePhone: string;
  dependentsCount: number;
}

export interface FamilyTabErrors {
  spouseName?: string;
  spousePhone?: string;
}

export interface AddressTabValues {
  postalCode: string;
  neighborhoodFullCode: string;
  state: string;
  city: string;
  street: string;
  externalNumber: string;
  internalNumber: string;
  betweenStreets: string;
  /** Housing type catalog id as string (empty until selected). */
  housingType: string;
  residenceTimeValue: string;
  residenceTimeUnit: "months" | "years" | "";
  previousAddress: string;
  previousResidenceTimeValue: string;
  previousResidenceTimeUnit: "months" | "years" | "";
}

export interface AddressTabErrors {
  postalCode?: string;
  neighborhoodFullCode?: string;
  state?: string;
  city?: string;
  street?: string;
  externalNumber?: string;
  internalNumber?: string;
  residenceTimeValue?: string;
  residenceTimeUnit?: string;
  previousAddress?: string;
  previousResidenceTimeValue?: string;
  betweenStreets?: string;
  housingType?: string;
}

export interface EmploymentTabValues {
  company: string;
  postalCode: string;
  neighborhoodFullCode: string;
  state: string;
  city: string;
  street: string;
  externalNumber: string;
  internalNumber: string;
  seniorityYears: string;
  position: string;
  department: string;
  monthlyIncome: string;
  companyPhone: string;
  hasOtherIncome: boolean;
  otherIncomeAmount: string;
  otherIncomeSource: string;
  spouseHasEmployment: boolean;
  spouseCompany: string;
  spousePostalCode: string;
  spouseNeighborhoodFullCode: string;
  spouseState: string;
  spouseCity: string;
  spouseStreet: string;
  spouseExternalNumber: string;
  spouseInternalNumber: string;
  spouseSeniorityYears: string;
  spousePosition: string;
  spouseDepartment: string;
  spouseMonthlyIncome: string;
  spouseCompanyPhone: string;
}

export interface EmploymentTabErrors {
  company?: string;
  postalCode?: string;
  neighborhoodFullCode?: string;
  state?: string;
  city?: string;
  street?: string;
  externalNumber?: string;
  internalNumber?: string;
  seniorityYears?: string;
  position?: string;
  department?: string;
  monthlyIncome?: string;
  companyPhone?: string;
  otherIncomeAmount?: string;
  otherIncomeSource?: string;
  spouseCompany?: string;
  spouseCompanyPhone?: string;
  spousePostalCode?: string;
  spouseNeighborhoodFullCode?: string;
  spouseState?: string;
  spouseCity?: string;
  spouseStreet?: string;
  spouseExternalNumber?: string;
  spouseInternalNumber?: string;
  spouseSeniorityYears?: string;
  spousePosition?: string;
  spouseDepartment?: string;
  spouseMonthlyIncome?: string;
}

export interface FamilyReference {
  id: string;
  name: string;
  relationshipId: string;
  address: string;
  phone: string;
}

export interface ReferencesTabValues {
  company: string;
  phone: string;
  clientPosition: string;
  seniorityYears: string;
  respondentNameAndPosition: string;
  familyReferences: FamilyReference[];
}

export interface ReferencesTabErrors {
  company?: string;
  phone?: string;
  clientPosition?: string;
  seniorityYears?: string;
  respondentNameAndPosition?: string;
  familyReferences?: string;
  familyReferenceItems?: Record<
    string,
    {
      name?: string;
      relationshipId?: string;
      address?: string;
      phone?: string;
    }
  >;
}

export interface DocumentationTabValues {
  requiredAlertVisible: boolean;
  requiredAlertMessage: string;
  incomeProofFiles: CreditApplicationDocumentFile[];
  employmentProofLetterFiles: CreditApplicationDocumentFile[];
  ineFrontFiles: CreditApplicationDocumentFile[];
  ineBackFiles: CreditApplicationDocumentFile[];
  faceCaptureFiles?: CreditApplicationDocumentFile[];
  /**
   * Ids de los archivos de la tabla propia de la sección tal como se cargaron.
   * Los que ya no estén en las listas al guardar viajan en `removeFileIds`.
   */
  persistedFileIds: number[];
}

export interface CreditApplicationDocumentFile {
  id: string;
  name: string;
  /** Archivo local pendiente de subir. */
  file?: File;
  /** Archivo ya almacenado; su URL firmada se pide al mostrarlo o abrirlo. */
  remote?: RemoteDocumentFile;
  uploadedAt?: string;
}

export interface GuarantorTabValues {
  fullName: string;
  postalCode: string;
  neighborhoodFullCode: string;
  state: string;
  city: string;
  street: string;
  externalNumber: string;
  internalNumber: string;
  betweenStreets: string;
  birthDate: string;
  maritalStatus: string;
  curp: string;
  rfc: string;
  phone: string;
  identificationFrontFiles: CreditApplicationDocumentFile[];
  identificationBackFiles: CreditApplicationDocumentFile[];
  /** Ids de las INE del aval tal como se cargaron (ver `DocumentationTabValues`). */
  persistedFileIds: number[];
  hasSpouse: boolean;
}

export interface GuarantorTabErrors {
  fullName?: string;
  postalCode?: string;
  neighborhoodFullCode?: string;
  state?: string;
  city?: string;
  street?: string;
  externalNumber?: string;
  internalNumber?: string;
  betweenStreets?: string;
  birthDate?: string;
  maritalStatus?: string;
  curp?: string;
  rfc?: string;
  phone?: string;
  identificationFrontFiles?: string;
  identificationBackFiles?: string;
}

export interface CreditApplicationFormPayload {
  id?: string;
  basicInformation: BasicInformationFormValues;
  family: FamilyTabValues;
  address: AddressTabValues;
  employment: EmploymentTabValues;
  references: ReferencesTabValues;
  documentation: DocumentationTabValues;
  guarantor: GuarantorTabValues;
  biometrics: CreditApplicationBiometricsData | null;
}
