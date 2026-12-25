import { ensureEndpointUrl } from "@/lib/endpoints";
import { http, unwrapResult } from "@/lib/http";
import { cleanQueryParams } from "@/lib/queryParams";
import type {
  ConvertSampleToOrderRequest,
  CreateExportSampleRequest,
  ExportOrderDetailDto,
  ExportSampleDto,
  ExportSampleFilterRequest,
  GenericResult,
  PagedResult,
  UpdateExportSampleRequest,
  UpdateSampleStatusRequest,
} from "@/types/api";

export async function getSamples(
  filter?: ExportSampleFilterRequest,
): Promise<PagedResult<ExportSampleDto>> {
  const url = await ensureEndpointUrl("exportSamples");
  return unwrapResult(
    http.get<GenericResult<PagedResult<ExportSampleDto>>>(url, {
      params: cleanQueryParams(filter),
    }),
  );
}

export async function getSampleById(id: string): Promise<ExportSampleDto> {
  const url = await ensureEndpointUrl("exportSamples");
  return unwrapResult(
    http.get<GenericResult<ExportSampleDto>>(`${url}/${id}`),
  );
}

export async function createSample(
  request: CreateExportSampleRequest,
): Promise<ExportSampleDto> {
  const url = await ensureEndpointUrl("exportSamples");
  return unwrapResult(http.post<GenericResult<ExportSampleDto>>(url, request));
}

export async function updateSample(
  id: string,
  request: UpdateExportSampleRequest,
): Promise<ExportSampleDto> {
  const url = await ensureEndpointUrl("exportSamples");
  return unwrapResult(
    http.put<GenericResult<ExportSampleDto>>(`${url}/${id}`, request),
  );
}

export async function updateSampleStatus(
  id: string,
  request: UpdateSampleStatusRequest,
): Promise<ExportSampleDto> {
  const url = await ensureEndpointUrl("exportSamples");
  return unwrapResult(
    http.patch<GenericResult<ExportSampleDto>>(`${url}/${id}/status`, request),
  );
}

export async function convertSampleToOrder(
  id: string,
  request: ConvertSampleToOrderRequest,
): Promise<ExportOrderDetailDto> {
  const url = await ensureEndpointUrl("exportSamples");
  return unwrapResult(
    http.post<GenericResult<ExportOrderDetailDto>>(
      `${url}/${id}/convert-to-order`,
      request,
    ),
  );
}

export async function deleteSample(id: string): Promise<boolean> {
  const url = await ensureEndpointUrl("exportSamples");
  return unwrapResult(http.delete<GenericResult<boolean>>(`${url}/${id}`));
}

