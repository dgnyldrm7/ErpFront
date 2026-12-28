import { resolveHrSectionUrl } from "@/features/hr/base";
import { http, unwrapResult } from "@/lib/http";
import { cleanQueryParams } from "@/lib/queryParams";
import type { GenericResult } from "@/types/api";
import type {
  CandidateStage,
  ChecklistProcessType,
  CompleteHrOffboardingRequest,
  CreateHrCandidateApplicationRequest,
  CreateHrChecklistTemplateRequest,
  CreateHrJobOpeningRequest,
  HireCandidateResultDto,
  HireHrCandidateRequest,
  HrCandidateApplicationDto,
  HrChecklistTemplateDto,
  HrEmployeeChecklistDto,
  HrEmployeeChecklistItemDto,
  HrJobOpeningDto,
  HrOffboardingProcessDto,
  JobOpeningStatus,
  OffboardingStatus,
  StartHrOffboardingRequest,
  UpdateHrCandidateStageRequest,
  UpdateHrChecklistItemRequest,
} from "@/types/hr";

export async function getHrJobOpenings(
  status?: JobOpeningStatus,
): Promise<HrJobOpeningDto[]> {
  const url = await resolveHrSectionUrl("lifecycle");
  return unwrapResult(
    http.get<GenericResult<HrJobOpeningDto[]>>(`${url}/job-openings`, {
      params: cleanQueryParams({ status }),
    }),
  );
}

export async function createHrJobOpening(
  request: CreateHrJobOpeningRequest,
): Promise<HrJobOpeningDto> {
  const url = await resolveHrSectionUrl("lifecycle");
  return unwrapResult(
    http.post<GenericResult<HrJobOpeningDto>>(`${url}/job-openings`, request),
  );
}

export async function getHrCandidates(filter?: {
  jobOpeningId?: string;
  stage?: CandidateStage;
}): Promise<HrCandidateApplicationDto[]> {
  const url = await resolveHrSectionUrl("lifecycle");
  return unwrapResult(
    http.get<GenericResult<HrCandidateApplicationDto[]>>(`${url}/candidates`, {
      params: cleanQueryParams(filter),
    }),
  );
}

export async function createHrCandidate(
  request: CreateHrCandidateApplicationRequest,
): Promise<HrCandidateApplicationDto> {
  const url = await resolveHrSectionUrl("lifecycle");
  return unwrapResult(
    http.post<GenericResult<HrCandidateApplicationDto>>(
      `${url}/candidates`,
      request,
    ),
  );
}

export async function updateHrCandidateStage(
  candidateId: string,
  request: UpdateHrCandidateStageRequest,
): Promise<HrCandidateApplicationDto> {
  const url = await resolveHrSectionUrl("lifecycle");
  return unwrapResult(
    http.put<GenericResult<HrCandidateApplicationDto>>(
      `${url}/candidates/${encodeURIComponent(candidateId)}/stage`,
      request,
    ),
  );
}

export async function hireHrCandidate(
  candidateId: string,
  request: HireHrCandidateRequest,
): Promise<HireCandidateResultDto> {
  const url = await resolveHrSectionUrl("lifecycle");
  return unwrapResult(
    http.post<GenericResult<HireCandidateResultDto>>(
      `${url}/candidates/${encodeURIComponent(candidateId)}/hire`,
      request,
    ),
  );
}

export async function getHrChecklistTemplates(
  processType?: ChecklistProcessType,
): Promise<HrChecklistTemplateDto[]> {
  const url = await resolveHrSectionUrl("lifecycle");
  return unwrapResult(
    http.get<GenericResult<HrChecklistTemplateDto[]>>(
      `${url}/checklist-templates`,
      { params: cleanQueryParams({ processType }) },
    ),
  );
}

export async function createHrChecklistTemplate(
  request: CreateHrChecklistTemplateRequest,
): Promise<HrChecklistTemplateDto> {
  const url = await resolveHrSectionUrl("lifecycle");
  return unwrapResult(
    http.post<GenericResult<HrChecklistTemplateDto>>(
      `${url}/checklist-templates`,
      request,
    ),
  );
}

export async function getHrEmployeeChecklists(
  employeeId: string,
  processType?: ChecklistProcessType,
): Promise<HrEmployeeChecklistDto[]> {
  const url = await resolveHrSectionUrl("lifecycle");
  return unwrapResult(
    http.get<GenericResult<HrEmployeeChecklistDto[]>>(
      `${url}/employees/${encodeURIComponent(employeeId)}/checklists`,
      { params: cleanQueryParams({ processType }) },
    ),
  );
}

export async function updateHrChecklistItem(
  itemId: string,
  request: UpdateHrChecklistItemRequest,
): Promise<HrEmployeeChecklistItemDto> {
  const url = await resolveHrSectionUrl("lifecycle");
  return unwrapResult(
    http.put<GenericResult<HrEmployeeChecklistItemDto>>(
      `${url}/checklists/items/${encodeURIComponent(itemId)}`,
      request,
    ),
  );
}

export async function getHrOffboardingProcesses(
  status?: OffboardingStatus,
): Promise<HrOffboardingProcessDto[]> {
  const url = await resolveHrSectionUrl("lifecycle");
  return unwrapResult(
    http.get<GenericResult<HrOffboardingProcessDto[]>>(`${url}/offboarding`, {
      params: cleanQueryParams({ status }),
    }),
  );
}

export async function startHrOffboarding(
  request: StartHrOffboardingRequest,
): Promise<HrOffboardingProcessDto> {
  const url = await resolveHrSectionUrl("lifecycle");
  return unwrapResult(
    http.post<GenericResult<HrOffboardingProcessDto>>(
      `${url}/offboarding/start`,
      request,
    ),
  );
}

export async function completeHrOffboarding(
  processId: string,
  request: CompleteHrOffboardingRequest,
): Promise<HrOffboardingProcessDto> {
  const url = await resolveHrSectionUrl("lifecycle");
  return unwrapResult(
    http.post<GenericResult<HrOffboardingProcessDto>>(
      `${url}/offboarding/${encodeURIComponent(processId)}/complete`,
      request,
    ),
  );
}

