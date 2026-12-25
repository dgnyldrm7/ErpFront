import { ensureEndpointUrl } from "@/lib/endpoints";
import { http, unwrapResult } from "@/lib/http";
import { cleanQueryParams } from "@/lib/queryParams";
import type {
  CreateExportProductRequest,
  ExportProductDto,
  ExportProductFilterRequest,
  ExportProductLookupDto,
  GenericResult,
  PagedResult,
  ToggleExportProductStatusRequest,
  UpdateExportProductRequest,
} from "@/types/api";

export async function getProducts(
  filter?: ExportProductFilterRequest,
): Promise<PagedResult<ExportProductDto>> {
  const url = await ensureEndpointUrl("exportProducts");
  return unwrapResult(
    http.get<GenericResult<PagedResult<ExportProductDto>>>(url, {
      params: cleanQueryParams(filter),
    }),
  );
}

export async function getProductsLookup(params?: {
  search?: string;
  onlyActive?: boolean;
}): Promise<ExportProductLookupDto[]> {
  const url = await ensureEndpointUrl("exportProducts");
  return unwrapResult(
    http.get<GenericResult<ExportProductLookupDto[]>>(`${url}/lookup`, {
      params: cleanQueryParams({
        search: params?.search,
        onlyActive: params?.onlyActive ?? true,
      }),
    }),
  );
}

export async function getProductById(id: string): Promise<ExportProductDto> {
  const url = await ensureEndpointUrl("exportProducts");
  return unwrapResult(
    http.get<GenericResult<ExportProductDto>>(`${url}/${id}`),
  );
}

export async function createProduct(
  request: CreateExportProductRequest,
): Promise<ExportProductDto> {
  const url = await ensureEndpointUrl("exportProducts");
  return unwrapResult(
    http.post<GenericResult<ExportProductDto>>(url, request),
  );
}

export async function updateProduct(
  id: string,
  request: UpdateExportProductRequest,
): Promise<ExportProductDto> {
  const url = await ensureEndpointUrl("exportProducts");
  return unwrapResult(
    http.put<GenericResult<ExportProductDto>>(`${url}/${id}`, request),
  );
}

export async function toggleProductStatus(
  id: string,
  request: ToggleExportProductStatusRequest,
): Promise<ExportProductDto> {
  const url = await ensureEndpointUrl("exportProducts");
  return unwrapResult(
    http.patch<GenericResult<ExportProductDto>>(`${url}/${id}/status`, request),
  );
}

export async function deleteProduct(id: string): Promise<boolean> {
  const url = await ensureEndpointUrl("exportProducts");
  return unwrapResult(http.delete<GenericResult<boolean>>(`${url}/${id}`));
}

