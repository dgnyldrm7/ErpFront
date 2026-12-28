import { loadEndpointManifest } from "@/lib/endpoints";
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

async function resolveProductsUrl(): Promise<string> {
  const manifest = await loadEndpointManifest();
  const explicit = manifest.endpoints.exportProducts?.url;
  if (explicit) return explicit.replace(/\/+$/, "");

  const base = manifest.baseUrl.replace(/\/+$/, "");
  const pathBase = manifest.pathBase
    ? `/${manifest.pathBase.replace(/^\/+|\/+$/g, "")}`
    : "";
  const prefix = (manifest.routePrefix || "").replace(/^\/+|\/+$/g, "");
  return [`${base}${pathBase}`, prefix, "export", "products"]
    .filter(Boolean)
    .join("/");
}

export async function getProducts(
  filter?: ExportProductFilterRequest,
  signal?: AbortSignal,
): Promise<PagedResult<ExportProductDto>> {
  const url = await resolveProductsUrl();
  const data = await unwrapResult(
    http.get<GenericResult<PagedResult<ExportProductDto>>>(url, {
      params: cleanQueryParams(filter),
      signal,
    }),
  );

  const items = Array.isArray(data?.items) ? data.items : [];
  const totalCount =
    typeof data?.totalCount === "number" ? data.totalCount : items.length;
  const pageSize =
    typeof data?.pageSize === "number" && data.pageSize > 0
      ? data.pageSize
      : (filter?.pageSize ?? 20);
  const pageNumber =
    typeof data?.pageNumber === "number" && data.pageNumber > 0
      ? data.pageNumber
      : (filter?.pageNumber ?? 1);
  const totalPages =
    typeof data?.totalPages === "number"
      ? data.totalPages
      : Math.max(1, Math.ceil(totalCount / pageSize));

  return {
    items,
    totalCount,
    pageNumber,
    pageSize,
    totalPages,
    hasPreviousPage: Boolean(data?.hasPreviousPage ?? pageNumber > 1),
    hasNextPage: Boolean(data?.hasNextPage ?? pageNumber < totalPages),
  };
}

export async function getProductsLookup(
  params?: {
    search?: string;
    onlyActive?: boolean;
  },
  signal?: AbortSignal,
): Promise<ExportProductLookupDto[]> {
  const url = await resolveProductsUrl();
  const data = await unwrapResult(
    http.get<GenericResult<ExportProductLookupDto[]>>(`${url}/lookup`, {
      params: cleanQueryParams({
        search: params?.search,
        onlyActive: params?.onlyActive ?? true,
      }),
      signal,
    }),
  );
  return Array.isArray(data) ? data : [];
}

export async function getProductById(id: string): Promise<ExportProductDto> {
  const url = await resolveProductsUrl();
  return unwrapResult(
    http.get<GenericResult<ExportProductDto>>(`${url}/${id}`),
  );
}

export async function createProduct(
  request: CreateExportProductRequest,
): Promise<ExportProductDto> {
  const url = await resolveProductsUrl();
  return unwrapResult(
    http.post<GenericResult<ExportProductDto>>(url, request),
  );
}

export async function updateProduct(
  id: string,
  request: UpdateExportProductRequest,
): Promise<ExportProductDto> {
  const url = await resolveProductsUrl();
  return unwrapResult(
    http.put<GenericResult<ExportProductDto>>(`${url}/${id}`, request),
  );
}

export async function toggleProductStatus(
  id: string,
  request: ToggleExportProductStatusRequest,
): Promise<ExportProductDto> {
  const url = await resolveProductsUrl();
  return unwrapResult(
    http.patch<GenericResult<ExportProductDto>>(`${url}/${id}/status`, request),
  );
}

export async function deleteProduct(id: string): Promise<boolean> {
  const url = await resolveProductsUrl();
  return unwrapResult(http.delete<GenericResult<boolean>>(`${url}/${id}`));
}
