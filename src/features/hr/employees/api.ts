import { resolveHrSectionUrl } from "@/features/hr/base";
import { http, unwrapResult } from "@/lib/http";
import { cleanQueryParams } from "@/lib/queryParams";
import type { GenericResult, PagedResult } from "@/types/api";
import type {
  AssetAssignmentStatus,
  CreateHrEmployeeAssetAssignmentRequest,
  CreateHrEmployeeCompetencyRequest,
  CreateHrEmployeeDocumentRequest,
  CreateHrEmployeeRequest,
  CreateHrEmploymentContractRequest,
  EmployeeProfile360Dto,
  HrEmployeeAssetAssignmentDto,
  HrEmployeeCompetencyDto,
  HrEmployeeDetailDto,
  HrEmployeeDocumentDto,
  HrEmployeeFilterRequest,
  HrEmployeeListDto,
  HrEmploymentContractDto,
  HrExpiringItemDto,
  ReturnHrEmployeeAssetRequest,
  UpdateHrEmployeeRequest,
} from "@/types/hr";

export async function getMyEmployeeProfile360(): Promise<EmployeeProfile360Dto> {
  const url = await resolveHrSectionUrl("employees");
  return unwrapResult(
    http.get<GenericResult<EmployeeProfile360Dto>>(`${url}/me`),
  );
}

export async function getHrEmployees(
  filter?: HrEmployeeFilterRequest,
): Promise<PagedResult<HrEmployeeListDto>> {
  const url = await resolveHrSectionUrl("employees");
  return unwrapResult(
    http.get<GenericResult<PagedResult<HrEmployeeListDto>>>(url, {
      params: cleanQueryParams(filter),
    }),
  );
}

export async function getHrEmployeeById(
  id: string,
): Promise<HrEmployeeDetailDto> {
  const url = await resolveHrSectionUrl("employees");
  return unwrapResult(
    http.get<GenericResult<HrEmployeeDetailDto>>(
      `${url}/${encodeURIComponent(id)}`,
    ),
  );
}

export async function getHrEmployeeProfile360(
  id: string,
): Promise<EmployeeProfile360Dto> {
  const url = await resolveHrSectionUrl("employees");
  return unwrapResult(
    http.get<GenericResult<EmployeeProfile360Dto>>(
      `${url}/${encodeURIComponent(id)}/profile-360`,
    ),
  );
}

export async function createHrEmployee(
  request: CreateHrEmployeeRequest,
): Promise<HrEmployeeDetailDto> {
  const url = await resolveHrSectionUrl("employees");
  return unwrapResult(
    http.post<GenericResult<HrEmployeeDetailDto>>(url, request),
  );
}

export async function updateHrEmployee(
  id: string,
  request: UpdateHrEmployeeRequest,
): Promise<HrEmployeeDetailDto> {
  const url = await resolveHrSectionUrl("employees");
  return unwrapResult(
    http.put<GenericResult<HrEmployeeDetailDto>>(
      `${url}/${encodeURIComponent(id)}`,
      request,
    ),
  );
}

export async function getHrEmployeeContracts(
  employeeId: string,
): Promise<HrEmploymentContractDto[]> {
  const url = await resolveHrSectionUrl("employees");
  return unwrapResult(
    http.get<GenericResult<HrEmploymentContractDto[]>>(
      `${url}/${encodeURIComponent(employeeId)}/contracts`,
    ),
  );
}

export async function createHrEmploymentContract(
  request: CreateHrEmploymentContractRequest,
): Promise<HrEmploymentContractDto> {
  const url = await resolveHrSectionUrl("employees");
  return unwrapResult(
    http.post<GenericResult<HrEmploymentContractDto>>(
      `${url}/contracts`,
      request,
    ),
  );
}

export async function getHrEmployeeDocuments(
  employeeId: string,
): Promise<HrEmployeeDocumentDto[]> {
  const url = await resolveHrSectionUrl("employees");
  return unwrapResult(
    http.get<GenericResult<HrEmployeeDocumentDto[]>>(
      `${url}/${encodeURIComponent(employeeId)}/documents`,
    ),
  );
}

export async function createHrEmployeeDocument(
  request: CreateHrEmployeeDocumentRequest,
): Promise<HrEmployeeDocumentDto> {
  const url = await resolveHrSectionUrl("employees");
  return unwrapResult(
    http.post<GenericResult<HrEmployeeDocumentDto>>(
      `${url}/documents`,
      request,
    ),
  );
}

export async function verifyHrEmployeeDocument(
  documentId: string,
): Promise<HrEmployeeDocumentDto> {
  const url = await resolveHrSectionUrl("employees");
  return unwrapResult(
    http.post<GenericResult<HrEmployeeDocumentDto>>(
      `${url}/documents/${encodeURIComponent(documentId)}/verify`,
    ),
  );
}

export async function getHrEmployeeCompetencies(
  employeeId: string,
): Promise<HrEmployeeCompetencyDto[]> {
  const url = await resolveHrSectionUrl("employees");
  return unwrapResult(
    http.get<GenericResult<HrEmployeeCompetencyDto[]>>(
      `${url}/${encodeURIComponent(employeeId)}/competencies`,
    ),
  );
}

export async function createHrEmployeeCompetency(
  request: CreateHrEmployeeCompetencyRequest,
): Promise<HrEmployeeCompetencyDto> {
  const url = await resolveHrSectionUrl("employees");
  return unwrapResult(
    http.post<GenericResult<HrEmployeeCompetencyDto>>(
      `${url}/competencies`,
      request,
    ),
  );
}

export async function getHrExpiringItems(
  withinDays = 30,
): Promise<HrExpiringItemDto[]> {
  const url = await resolveHrSectionUrl("employees");
  return unwrapResult(
    http.get<GenericResult<HrExpiringItemDto[]>>(`${url}/expiring-items`, {
      params: { withinDays },
    }),
  );
}

export async function getHrAssetAssignments(filter?: {
  employeeId?: string;
  status?: AssetAssignmentStatus;
}): Promise<HrEmployeeAssetAssignmentDto[]> {
  const url = await resolveHrSectionUrl("employees");
  return unwrapResult(
    http.get<GenericResult<HrEmployeeAssetAssignmentDto[]>>(`${url}/assets`, {
      params: cleanQueryParams(filter),
    }),
  );
}

export async function createHrAssetAssignment(
  request: CreateHrEmployeeAssetAssignmentRequest,
): Promise<HrEmployeeAssetAssignmentDto> {
  const url = await resolveHrSectionUrl("employees");
  return unwrapResult(
    http.post<GenericResult<HrEmployeeAssetAssignmentDto>>(
      `${url}/assets`,
      request,
    ),
  );
}

export async function returnHrAssetAssignment(
  assignmentId: string,
  request: ReturnHrEmployeeAssetRequest,
): Promise<HrEmployeeAssetAssignmentDto> {
  const url = await resolveHrSectionUrl("employees");
  return unwrapResult(
    http.post<GenericResult<HrEmployeeAssetAssignmentDto>>(
      `${url}/assets/${encodeURIComponent(assignmentId)}/return`,
      request,
    ),
  );
}

