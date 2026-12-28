import { resolveHrSectionUrl } from "@/features/hr/base";
import { http, unwrapResult } from "@/lib/http";
import { cleanQueryParams } from "@/lib/queryParams";
import type { GenericResult } from "@/types/api";
import type {
  ApprovalStatus,
  CreateHrLeavePolicyRequest,
  CreateHrLeaveRequest,
  CreateHrLeaveTypeRequest,
  HrLeaveBalanceDto,
  HrLeaveEntitlementPreviewDto,
  HrLeavePolicyDto,
  HrLeaveRequestDto,
  HrLeaveTypeDto,
  HrTeamAvailabilityDto,
  ReviewHrLeaveRequest,
} from "@/types/hr";

export async function getHrLeaveTypes(): Promise<HrLeaveTypeDto[]> {
  const url = await resolveHrSectionUrl("leaves");
  return unwrapResult(
    http.get<GenericResult<HrLeaveTypeDto[]>>(`${url}/types`),
  );
}

export async function createHrLeaveType(
  request: CreateHrLeaveTypeRequest,
): Promise<HrLeaveTypeDto> {
  const url = await resolveHrSectionUrl("leaves");
  return unwrapResult(
    http.post<GenericResult<HrLeaveTypeDto>>(`${url}/types`, request),
  );
}

export async function getHrLeavePolicies(
  countryCode?: string,
): Promise<HrLeavePolicyDto[]> {
  const url = await resolveHrSectionUrl("leaves");
  return unwrapResult(
    http.get<GenericResult<HrLeavePolicyDto[]>>(`${url}/policies`, {
      params: cleanQueryParams({ countryCode }),
    }),
  );
}

export async function createHrLeavePolicy(
  request: CreateHrLeavePolicyRequest,
): Promise<HrLeavePolicyDto> {
  const url = await resolveHrSectionUrl("leaves");
  return unwrapResult(
    http.post<GenericResult<HrLeavePolicyDto>>(`${url}/policies`, request),
  );
}

export async function getHrEntitlementPreview(
  employeeId: string,
  referenceDate?: string,
): Promise<HrLeaveEntitlementPreviewDto> {
  const url = await resolveHrSectionUrl("leaves");
  return unwrapResult(
    http.get<GenericResult<HrLeaveEntitlementPreviewDto>>(
      `${url}/employees/${encodeURIComponent(employeeId)}/entitlement-preview`,
      { params: cleanQueryParams({ referenceDate }) },
    ),
  );
}

export async function getHrEmployeeLeaveBalances(
  employeeId: string,
  year?: number,
): Promise<HrLeaveBalanceDto[]> {
  const url = await resolveHrSectionUrl("leaves");
  return unwrapResult(
    http.get<GenericResult<HrLeaveBalanceDto[]>>(
      `${url}/employees/${encodeURIComponent(employeeId)}/balances`,
      { params: cleanQueryParams({ year }) },
    ),
  );
}

export async function syncHrEmployeeLeaveBalance(
  employeeId: string,
  year: number,
): Promise<HrLeaveBalanceDto> {
  const url = await resolveHrSectionUrl("leaves");
  return unwrapResult(
    http.post<GenericResult<HrLeaveBalanceDto>>(
      `${url}/employees/${encodeURIComponent(employeeId)}/balances/sync`,
      undefined,
      { params: { year } },
    ),
  );
}

export async function getHrLeaveRequests(filter?: {
  employeeId?: string;
  departmentId?: string;
  status?: ApprovalStatus;
}): Promise<HrLeaveRequestDto[]> {
  const url = await resolveHrSectionUrl("leaves");
  return unwrapResult(
    http.get<GenericResult<HrLeaveRequestDto[]>>(`${url}/requests`, {
      params: cleanQueryParams(filter),
    }),
  );
}

export async function getHrTeamAvailability(filter: {
  departmentId: string;
  startDate: string;
  endDate: string;
}): Promise<HrTeamAvailabilityDto> {
  const url = await resolveHrSectionUrl("leaves");
  return unwrapResult(
    http.get<GenericResult<HrTeamAvailabilityDto>>(`${url}/team-availability`, {
      params: cleanQueryParams(filter),
    }),
  );
}

export async function createHrLeaveRequest(
  request: CreateHrLeaveRequest,
): Promise<HrLeaveRequestDto> {
  const url = await resolveHrSectionUrl("leaves");
  return unwrapResult(
    http.post<GenericResult<HrLeaveRequestDto>>(`${url}/requests`, request),
  );
}

export async function reviewHrLeaveRequest(
  requestId: string,
  request: ReviewHrLeaveRequest,
): Promise<HrLeaveRequestDto> {
  const url = await resolveHrSectionUrl("leaves");
  return unwrapResult(
    http.post<GenericResult<HrLeaveRequestDto>>(
      `${url}/requests/${encodeURIComponent(requestId)}/review`,
      request,
    ),
  );
}

