import { resolveHrSectionUrl } from "@/features/hr/base";
import { http, unwrapResult } from "@/lib/http";
import type { GenericResult } from "@/types/api";
import type { HrDashboardDto } from "@/types/hr";

export async function getHrDashboard(): Promise<HrDashboardDto> {
  const url = await resolveHrSectionUrl("dashboard");
  return unwrapResult(http.get<GenericResult<HrDashboardDto>>(url));
}

