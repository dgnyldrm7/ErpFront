import { resolveHrSectionUrl } from "@/features/hr/base";
import { http, unwrapResult } from "@/lib/http";
import { cleanQueryParams } from "@/lib/queryParams";
import type { GenericResult } from "@/types/api";
import type {
  AdjustHrAttendanceRecordRequest,
  ApprovalStatus,
  ApproveHrTimesheetRequest,
  CreateHrAttendanceRecordRequest,
  CreateHrOvertimeRequest,
  CreateHrShiftPlanRequest,
  HrAttendanceRecordDto,
  HrOvertimeRequestDto,
  HrShiftPlanDto,
  HrTimesheetDetailDto,
  HrTimesheetSummaryDto,
  RebuildHrTimesheetsRequest,
  ReviewHrOvertimeRequest,
} from "@/types/hr";

export async function getHrShifts(filter: {
  startDate: string;
  endDate: string;
  departmentId?: string;
  employeeId?: string;
}): Promise<HrShiftPlanDto[]> {
  const url = await resolveHrSectionUrl("timesheets");
  return unwrapResult(
    http.get<GenericResult<HrShiftPlanDto[]>>(`${url}/shifts`, {
      params: cleanQueryParams(filter),
    }),
  );
}

export async function createHrShift(
  request: CreateHrShiftPlanRequest,
): Promise<HrShiftPlanDto> {
  const url = await resolveHrSectionUrl("timesheets");
  return unwrapResult(
    http.post<GenericResult<HrShiftPlanDto>>(`${url}/shifts`, request),
  );
}

export async function getHrAttendanceRecords(filter: {
  startDate: string;
  endDate: string;
  employeeId?: string;
  onlyExceptions?: boolean;
}): Promise<HrAttendanceRecordDto[]> {
  const url = await resolveHrSectionUrl("timesheets");
  return unwrapResult(
    http.get<GenericResult<HrAttendanceRecordDto[]>>(`${url}/attendance`, {
      params: cleanQueryParams(filter),
    }),
  );
}

export async function createHrAttendanceRecord(
  request: CreateHrAttendanceRecordRequest,
): Promise<HrAttendanceRecordDto> {
  const url = await resolveHrSectionUrl("timesheets");
  return unwrapResult(
    http.post<GenericResult<HrAttendanceRecordDto>>(
      `${url}/attendance`,
      request,
    ),
  );
}

export async function adjustHrAttendanceRecord(
  recordId: string,
  request: AdjustHrAttendanceRecordRequest,
): Promise<HrAttendanceRecordDto> {
  const url = await resolveHrSectionUrl("timesheets");
  return unwrapResult(
    http.post<GenericResult<HrAttendanceRecordDto>>(
      `${url}/attendance/${encodeURIComponent(recordId)}/adjust`,
      request,
    ),
  );
}

export async function getHrOvertimeRequests(filter?: {
  employeeId?: string;
  status?: ApprovalStatus;
}): Promise<HrOvertimeRequestDto[]> {
  const url = await resolveHrSectionUrl("timesheets");
  return unwrapResult(
    http.get<GenericResult<HrOvertimeRequestDto[]>>(`${url}/overtimes`, {
      params: cleanQueryParams(filter),
    }),
  );
}

export async function createHrOvertimeRequest(
  request: CreateHrOvertimeRequest,
): Promise<HrOvertimeRequestDto> {
  const url = await resolveHrSectionUrl("timesheets");
  return unwrapResult(
    http.post<GenericResult<HrOvertimeRequestDto>>(`${url}/overtimes`, request),
  );
}

export async function reviewHrOvertimeRequest(
  requestId: string,
  request: ReviewHrOvertimeRequest,
): Promise<HrOvertimeRequestDto> {
  const url = await resolveHrSectionUrl("timesheets");
  return unwrapResult(
    http.post<GenericResult<HrOvertimeRequestDto>>(
      `${url}/overtimes/${encodeURIComponent(requestId)}/review`,
      request,
    ),
  );
}

export async function rebuildHrTimesheets(
  request: RebuildHrTimesheetsRequest,
): Promise<HrTimesheetSummaryDto[]> {
  const url = await resolveHrSectionUrl("timesheets");
  return unwrapResult(
    http.post<GenericResult<HrTimesheetSummaryDto[]>>(
      `${url}/rebuild`,
      request,
    ),
  );
}

export async function getHrTimesheets(filter: {
  year: number;
  month: number;
  branchId?: string;
  departmentId?: string;
}): Promise<HrTimesheetSummaryDto[]> {
  const url = await resolveHrSectionUrl("timesheets");
  return unwrapResult(
    http.get<GenericResult<HrTimesheetSummaryDto[]>>(url, {
      params: cleanQueryParams(filter),
    }),
  );
}

export async function getHrTimesheetById(
  timesheetId: string,
): Promise<HrTimesheetDetailDto> {
  const url = await resolveHrSectionUrl("timesheets");
  return unwrapResult(
    http.get<GenericResult<HrTimesheetDetailDto>>(
      `${url}/${encodeURIComponent(timesheetId)}`,
    ),
  );
}

export async function approveHrTimesheet(
  timesheetId: string,
  request: ApproveHrTimesheetRequest,
): Promise<HrTimesheetSummaryDto> {
  const url = await resolveHrSectionUrl("timesheets");
  return unwrapResult(
    http.post<GenericResult<HrTimesheetSummaryDto>>(
      `${url}/${encodeURIComponent(timesheetId)}/approve`,
      request,
    ),
  );
}

