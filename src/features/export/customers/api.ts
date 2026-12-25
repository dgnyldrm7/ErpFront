import { ensureEndpointUrl } from "@/lib/endpoints";
import { http, unwrapResult } from "@/lib/http";
import { cleanQueryParams } from "@/lib/queryParams";
import type {
  CreateExportCustomerRequest,
  CustomerRiskSummaryDto,
  ExportCustomerDto,
  ExportCustomerFilterRequest,
  GenericResult,
  PagedResult,
  UpdateExportCustomerRequest,
} from "@/types/api";

export async function getCustomers(
  filter?: ExportCustomerFilterRequest,
): Promise<PagedResult<ExportCustomerDto>> {
  const url = await ensureEndpointUrl("exportCustomers");
  return unwrapResult(
    http.get<GenericResult<PagedResult<ExportCustomerDto>>>(url, {
      params: cleanQueryParams(filter),
    }),
  );
}

export async function getCustomerById(id: string): Promise<ExportCustomerDto> {
  const url = await ensureEndpointUrl("exportCustomers");
  return unwrapResult(
    http.get<GenericResult<ExportCustomerDto>>(`${url}/${id}`),
  );
}

export async function getCustomerRiskSummary(
  id: string,
): Promise<CustomerRiskSummaryDto> {
  const url = await ensureEndpointUrl("exportCustomers");
  return unwrapResult(
    http.get<GenericResult<CustomerRiskSummaryDto>>(
      `${url}/${id}/risk-summary`,
    ),
  );
}

export async function createCustomer(
  request: CreateExportCustomerRequest,
): Promise<ExportCustomerDto> {
  const url = await ensureEndpointUrl("exportCustomers");
  return unwrapResult(
    http.post<GenericResult<ExportCustomerDto>>(url, request),
  );
}

export async function updateCustomer(
  id: string,
  request: UpdateExportCustomerRequest,
): Promise<ExportCustomerDto> {
  const url = await ensureEndpointUrl("exportCustomers");
  return unwrapResult(
    http.put<GenericResult<ExportCustomerDto>>(`${url}/${id}`, request),
  );
}

export async function deleteCustomer(id: string): Promise<boolean> {
  const url = await ensureEndpointUrl("exportCustomers");
  return unwrapResult(http.delete<GenericResult<boolean>>(`${url}/${id}`));
}

