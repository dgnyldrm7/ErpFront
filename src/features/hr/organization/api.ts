import { resolveHrSectionUrl } from "@/features/hr/base";
import { http, unwrapResult } from "@/lib/http";
import { cleanQueryParams } from "@/lib/queryParams";
import type { GenericResult } from "@/types/api";
import type {
  CreateHrBranchRequest,
  CreateHrDepartmentRequest,
  CreateHrPositionRequest,
  CreateHrPublicHolidayRequest,
  CreateHrWorkScheduleTemplateRequest,
  HrBranchDto,
  HrDepartmentDto,
  HrPositionDto,
  HrPublicHolidayDto,
  HrWorkScheduleTemplateDto,
  UpdateHrBranchRequest,
  UpdateHrDepartmentRequest,
  UpdateHrPositionRequest,
} from "@/types/hr";

export async function getHrBranches(
  includeInactive = false,
): Promise<HrBranchDto[]> {
  const url = await resolveHrSectionUrl("organization");
  return unwrapResult(
    http.get<GenericResult<HrBranchDto[]>>(`${url}/branches`, {
      params: { includeInactive },
    }),
  );
}

export async function createHrBranch(
  request: CreateHrBranchRequest,
): Promise<HrBranchDto> {
  const url = await resolveHrSectionUrl("organization");
  return unwrapResult(
    http.post<GenericResult<HrBranchDto>>(`${url}/branches`, request),
  );
}

export async function updateHrBranch(
  id: string,
  request: UpdateHrBranchRequest,
): Promise<HrBranchDto> {
  const url = await resolveHrSectionUrl("organization");
  return unwrapResult(
    http.put<GenericResult<HrBranchDto>>(
      `${url}/branches/${encodeURIComponent(id)}`,
      request,
    ),
  );
}

export async function getHrDepartments(
  branchId?: string,
): Promise<HrDepartmentDto[]> {
  const url = await resolveHrSectionUrl("organization");
  return unwrapResult(
    http.get<GenericResult<HrDepartmentDto[]>>(`${url}/departments`, {
      params: cleanQueryParams({ branchId }),
    }),
  );
}

export async function createHrDepartment(
  request: CreateHrDepartmentRequest,
): Promise<HrDepartmentDto> {
  const url = await resolveHrSectionUrl("organization");
  return unwrapResult(
    http.post<GenericResult<HrDepartmentDto>>(`${url}/departments`, request),
  );
}

export async function updateHrDepartment(
  id: string,
  request: UpdateHrDepartmentRequest,
): Promise<HrDepartmentDto> {
  const url = await resolveHrSectionUrl("organization");
  return unwrapResult(
    http.put<GenericResult<HrDepartmentDto>>(
      `${url}/departments/${encodeURIComponent(id)}`,
      request,
    ),
  );
}

export async function getHrPositions(
  departmentId?: string,
): Promise<HrPositionDto[]> {
  const url = await resolveHrSectionUrl("organization");
  return unwrapResult(
    http.get<GenericResult<HrPositionDto[]>>(`${url}/positions`, {
      params: cleanQueryParams({ departmentId }),
    }),
  );
}

export async function createHrPosition(
  request: CreateHrPositionRequest,
): Promise<HrPositionDto> {
  const url = await resolveHrSectionUrl("organization");
  return unwrapResult(
    http.post<GenericResult<HrPositionDto>>(`${url}/positions`, request),
  );
}

export async function updateHrPosition(
  id: string,
  request: UpdateHrPositionRequest,
): Promise<HrPositionDto> {
  const url = await resolveHrSectionUrl("organization");
  return unwrapResult(
    http.put<GenericResult<HrPositionDto>>(
      `${url}/positions/${encodeURIComponent(id)}`,
      request,
    ),
  );
}

export async function getHrWorkSchedules(
  countryCode?: string,
): Promise<HrWorkScheduleTemplateDto[]> {
  const url = await resolveHrSectionUrl("organization");
  return unwrapResult(
    http.get<GenericResult<HrWorkScheduleTemplateDto[]>>(
      `${url}/work-schedules`,
      { params: cleanQueryParams({ countryCode }) },
    ),
  );
}

export async function createHrWorkSchedule(
  request: CreateHrWorkScheduleTemplateRequest,
): Promise<HrWorkScheduleTemplateDto> {
  const url = await resolveHrSectionUrl("organization");
  return unwrapResult(
    http.post<GenericResult<HrWorkScheduleTemplateDto>>(
      `${url}/work-schedules`,
      request,
    ),
  );
}

export async function getHrPublicHolidays(
  countryCode = "TR",
  year?: number,
): Promise<HrPublicHolidayDto[]> {
  const url = await resolveHrSectionUrl("organization");
  return unwrapResult(
    http.get<GenericResult<HrPublicHolidayDto[]>>(`${url}/holidays`, {
      params: cleanQueryParams({ countryCode, year }),
    }),
  );
}

export async function createHrPublicHoliday(
  request: CreateHrPublicHolidayRequest,
): Promise<HrPublicHolidayDto> {
  const url = await resolveHrSectionUrl("organization");
  return unwrapResult(
    http.post<GenericResult<HrPublicHolidayDto>>(`${url}/holidays`, request),
  );
}

export async function deleteHrPublicHoliday(id: string): Promise<boolean> {
  const url = await resolveHrSectionUrl("organization");
  return unwrapResult(
    http.delete<GenericResult<boolean>>(
      `${url}/holidays/${encodeURIComponent(id)}`,
    ),
  );
}

