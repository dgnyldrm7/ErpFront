import { resolveHrSectionUrl } from "@/features/hr/base";
import { http, unwrapResult } from "@/lib/http";
import { cleanQueryParams } from "@/lib/queryParams";
import type { GenericResult } from "@/types/api";
import type {
  CreateHrEmployeeGoalRequest,
  CreateHrPerformanceCycleRequest,
  CreateHrPerformanceReviewRequest,
  CreateHrSurveyRequest,
  HrEmployeeGoalDto,
  HrPerformanceCycleDto,
  HrPerformanceReviewDto,
  HrSurveyAnalyticsDto,
  HrSurveyDto,
  SubmitHrSurveyResponseRequest,
  SurveyStatus,
  UpdateHrEmployeeGoalRequest,
} from "@/types/hr";

export async function getHrPerformanceCycles(): Promise<
  HrPerformanceCycleDto[]
> {
  const url = await resolveHrSectionUrl("engagement");
  return unwrapResult(
    http.get<GenericResult<HrPerformanceCycleDto[]>>(
      `${url}/performance/cycles`,
    ),
  );
}

export async function createHrPerformanceCycle(
  request: CreateHrPerformanceCycleRequest,
): Promise<HrPerformanceCycleDto> {
  const url = await resolveHrSectionUrl("engagement");
  return unwrapResult(
    http.post<GenericResult<HrPerformanceCycleDto>>(
      `${url}/performance/cycles`,
      request,
    ),
  );
}

export async function getHrEmployeeGoals(filter?: {
  employeeId?: string;
  cycleId?: string;
}): Promise<HrEmployeeGoalDto[]> {
  const url = await resolveHrSectionUrl("engagement");
  return unwrapResult(
    http.get<GenericResult<HrEmployeeGoalDto[]>>(`${url}/performance/goals`, {
      params: cleanQueryParams(filter),
    }),
  );
}

export async function createHrEmployeeGoal(
  request: CreateHrEmployeeGoalRequest,
): Promise<HrEmployeeGoalDto> {
  const url = await resolveHrSectionUrl("engagement");
  return unwrapResult(
    http.post<GenericResult<HrEmployeeGoalDto>>(
      `${url}/performance/goals`,
      request,
    ),
  );
}

export async function updateHrEmployeeGoal(
  goalId: string,
  request: UpdateHrEmployeeGoalRequest,
): Promise<HrEmployeeGoalDto> {
  const url = await resolveHrSectionUrl("engagement");
  return unwrapResult(
    http.put<GenericResult<HrEmployeeGoalDto>>(
      `${url}/performance/goals/${encodeURIComponent(goalId)}`,
      request,
    ),
  );
}

export async function getHrPerformanceReviews(filter?: {
  employeeId?: string;
  cycleId?: string;
}): Promise<HrPerformanceReviewDto[]> {
  const url = await resolveHrSectionUrl("engagement");
  return unwrapResult(
    http.get<GenericResult<HrPerformanceReviewDto[]>>(
      `${url}/performance/reviews`,
      { params: cleanQueryParams(filter) },
    ),
  );
}

export async function createHrPerformanceReview(
  request: CreateHrPerformanceReviewRequest,
): Promise<HrPerformanceReviewDto> {
  const url = await resolveHrSectionUrl("engagement");
  return unwrapResult(
    http.post<GenericResult<HrPerformanceReviewDto>>(
      `${url}/performance/reviews`,
      request,
    ),
  );
}

export async function getHrSurveys(
  status?: SurveyStatus,
): Promise<HrSurveyDto[]> {
  const url = await resolveHrSectionUrl("engagement");
  return unwrapResult(
    http.get<GenericResult<HrSurveyDto[]>>(`${url}/surveys`, {
      params: cleanQueryParams({ status }),
    }),
  );
}

export async function createHrSurvey(
  request: CreateHrSurveyRequest,
): Promise<HrSurveyDto> {
  const url = await resolveHrSectionUrl("engagement");
  return unwrapResult(
    http.post<GenericResult<HrSurveyDto>>(`${url}/surveys`, request),
  );
}

export async function submitHrSurveyResponse(
  surveyId: string,
  request: SubmitHrSurveyResponseRequest,
): Promise<boolean> {
  const url = await resolveHrSectionUrl("engagement");
  return unwrapResult(
    http.post<GenericResult<boolean>>(
      `${url}/surveys/${encodeURIComponent(surveyId)}/responses`,
      request,
    ),
  );
}

export async function getHrSurveyAnalytics(
  surveyId: string,
): Promise<HrSurveyAnalyticsDto> {
  const url = await resolveHrSectionUrl("engagement");
  return unwrapResult(
    http.get<GenericResult<HrSurveyAnalyticsDto>>(
      `${url}/surveys/${encodeURIComponent(surveyId)}/analytics`,
    ),
  );
}

