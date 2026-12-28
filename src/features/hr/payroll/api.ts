import { resolveHrSectionUrl } from "@/features/hr/base";
import { downloadProtectedFile, http, unwrapResult } from "@/lib/http";
import { cleanQueryParams } from "@/lib/queryParams";
import type { GenericResult } from "@/types/api";
import type {
  CreateHrEmployeeDeductionRequest,
  CreateHrPayrollExtraItemRequest,
  CreateHrPayrollParameterSetRequest,
  CreateHrPayrollPeriodRequest,
  DeductionStatus,
  HrEmployeeDeductionDto,
  HrPayrollApprovalResultDto,
  HrPayrollExtraItemDto,
  HrPayrollParameterSetDto,
  HrPayrollPeriodDetailDto,
  HrPayrollPeriodSummaryDto,
  HrPayrollSimulationRequest,
  HrPayrollSimulationResultDto,
} from "@/types/hr";

export async function getHrPayrollParameters(filter?: {
  countryCode?: string;
  year?: number;
}): Promise<HrPayrollParameterSetDto[]> {
  const url = await resolveHrSectionUrl("payroll");
  return unwrapResult(
    http.get<GenericResult<HrPayrollParameterSetDto[]>>(`${url}/parameters`, {
      params: cleanQueryParams(filter),
    }),
  );
}

export async function createHrPayrollParameterSet(
  request: CreateHrPayrollParameterSetRequest,
): Promise<HrPayrollParameterSetDto> {
  const url = await resolveHrSectionUrl("payroll");
  return unwrapResult(
    http.post<GenericResult<HrPayrollParameterSetDto>>(
      `${url}/parameters`,
      request,
    ),
  );
}

export async function getHrDeductions(filter?: {
  employeeId?: string;
  status?: DeductionStatus;
}): Promise<HrEmployeeDeductionDto[]> {
  const url = await resolveHrSectionUrl("payroll");
  return unwrapResult(
    http.get<GenericResult<HrEmployeeDeductionDto[]>>(`${url}/deductions`, {
      params: cleanQueryParams(filter),
    }),
  );
}

export async function createHrDeduction(
  request: CreateHrEmployeeDeductionRequest,
): Promise<HrEmployeeDeductionDto> {
  const url = await resolveHrSectionUrl("payroll");
  return unwrapResult(
    http.post<GenericResult<HrEmployeeDeductionDto>>(
      `${url}/deductions`,
      request,
    ),
  );
}

export async function getHrPayrollExtraItems(filter?: {
  year?: number;
  month?: number;
  employeeId?: string;
}): Promise<HrPayrollExtraItemDto[]> {
  const url = await resolveHrSectionUrl("payroll");
  return unwrapResult(
    http.get<GenericResult<HrPayrollExtraItemDto[]>>(`${url}/extra-items`, {
      params: cleanQueryParams(filter),
    }),
  );
}

export async function createHrPayrollExtraItem(
  request: CreateHrPayrollExtraItemRequest,
): Promise<HrPayrollExtraItemDto> {
  const url = await resolveHrSectionUrl("payroll");
  return unwrapResult(
    http.post<GenericResult<HrPayrollExtraItemDto>>(
      `${url}/extra-items`,
      request,
    ),
  );
}

export async function simulateHrPayroll(
  request: HrPayrollSimulationRequest,
): Promise<HrPayrollSimulationResultDto> {
  const url = await resolveHrSectionUrl("payroll");
  return unwrapResult(
    http.post<GenericResult<HrPayrollSimulationResultDto>>(
      `${url}/simulate`,
      request,
    ),
  );
}

export async function getHrPayrollPeriods(filter?: {
  year?: number;
  branchId?: string;
}): Promise<HrPayrollPeriodSummaryDto[]> {
  const url = await resolveHrSectionUrl("payroll");
  return unwrapResult(
    http.get<GenericResult<HrPayrollPeriodSummaryDto[]>>(`${url}/periods`, {
      params: cleanQueryParams(filter),
    }),
  );
}

export async function createHrPayrollPeriod(
  request: CreateHrPayrollPeriodRequest,
): Promise<HrPayrollPeriodSummaryDto> {
  const url = await resolveHrSectionUrl("payroll");
  return unwrapResult(
    http.post<GenericResult<HrPayrollPeriodSummaryDto>>(
      `${url}/periods`,
      request,
    ),
  );
}

export async function calculateHrPayrollPeriod(
  periodId: string,
): Promise<HrPayrollPeriodDetailDto> {
  const url = await resolveHrSectionUrl("payroll");
  return unwrapResult(
    http.post<GenericResult<HrPayrollPeriodDetailDto>>(
      `${url}/periods/${encodeURIComponent(periodId)}/calculate`,
    ),
  );
}

export async function getHrPayrollPeriodById(
  periodId: string,
): Promise<HrPayrollPeriodDetailDto> {
  const url = await resolveHrSectionUrl("payroll");
  return unwrapResult(
    http.get<GenericResult<HrPayrollPeriodDetailDto>>(
      `${url}/periods/${encodeURIComponent(periodId)}`,
    ),
  );
}

export async function approveHrPayrollPeriod(
  periodId: string,
): Promise<HrPayrollApprovalResultDto> {
  const url = await resolveHrSectionUrl("payroll");
  return unwrapResult(
    http.post<GenericResult<HrPayrollApprovalResultDto>>(
      `${url}/periods/${encodeURIComponent(periodId)}/approve`,
    ),
  );
}

export async function downloadHrPayslipPdf(
  recordId: string,
  fallbackFileName: string,
): Promise<void> {
  const url = await resolveHrSectionUrl("payroll");
  await downloadProtectedFile(
    `${url}/records/${encodeURIComponent(recordId)}/payslip.pdf`,
    fallbackFileName,
  );
}

export async function downloadHrPayrollSummaryExcel(
  periodId: string,
  fallbackFileName: string,
): Promise<void> {
  const url = await resolveHrSectionUrl("payroll");
  await downloadProtectedFile(
    `${url}/periods/${encodeURIComponent(periodId)}/summary.xlsx`,
    fallbackFileName,
  );
}

