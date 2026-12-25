import { ensureEndpointUrl } from "@/lib/endpoints";
import { http, unwrapResult } from "@/lib/http";
import type {
  ExportCriticalAlertsDto,
  ExportDashboardSummaryDto,
  GenericResult,
} from "@/types/api";

export async function getDashboardSummary(): Promise<ExportDashboardSummaryDto> {
  const url = await ensureEndpointUrl("exportDashboardSummary");
  return unwrapResult(http.get<GenericResult<ExportDashboardSummaryDto>>(url));
}

export async function getDashboardAlerts(): Promise<ExportCriticalAlertsDto> {
  const url = await ensureEndpointUrl("exportDashboardAlerts");
  return unwrapResult(http.get<GenericResult<ExportCriticalAlertsDto>>(url));
}

