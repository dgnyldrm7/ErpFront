import { ensureEndpointUrl } from "@/lib/endpoints";
import { http, unwrapResult } from "@/lib/http";
import { cleanQueryParams } from "@/lib/queryParams";
import type {
  CreateLogisticsContactRequest,
  GenericResult,
  LogisticsContactDto,
  PagedRequest,
  PagedResult,
  UpdateLogisticsContactRequest,
} from "@/types/api";

export async function getLogisticsContacts(
  filter?: PagedRequest,
): Promise<PagedResult<LogisticsContactDto>> {
  const url = await ensureEndpointUrl("exportLogistics");
  return unwrapResult(
    http.get<GenericResult<PagedResult<LogisticsContactDto>>>(url, {
      params: cleanQueryParams(filter),
    }),
  );
}

export async function getLogisticsContactById(
  id: string,
): Promise<LogisticsContactDto> {
  const url = await ensureEndpointUrl("exportLogistics");
  return unwrapResult(
    http.get<GenericResult<LogisticsContactDto>>(`${url}/${id}`),
  );
}

export async function createLogisticsContact(
  request: CreateLogisticsContactRequest,
): Promise<LogisticsContactDto> {
  const url = await ensureEndpointUrl("exportLogistics");
  return unwrapResult(
    http.post<GenericResult<LogisticsContactDto>>(url, request),
  );
}

export async function updateLogisticsContact(
  id: string,
  request: UpdateLogisticsContactRequest,
): Promise<LogisticsContactDto> {
  const url = await ensureEndpointUrl("exportLogistics");
  return unwrapResult(
    http.put<GenericResult<LogisticsContactDto>>(`${url}/${id}`, request),
  );
}

export async function deleteLogisticsContact(id: string): Promise<boolean> {
  const url = await ensureEndpointUrl("exportLogistics");
  return unwrapResult(http.delete<GenericResult<boolean>>(`${url}/${id}`));
}

