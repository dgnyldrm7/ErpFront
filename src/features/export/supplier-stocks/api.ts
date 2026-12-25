import { ensureEndpointUrl } from "@/lib/endpoints";
import { http, unwrapResult } from "@/lib/http";
import { cleanQueryParams } from "@/lib/queryParams";
import type {
  CreateSupplierStockItemRequest,
  GenericResult,
  PagedRequest,
  PagedResult,
  SupplierStockComparisonDto,
  SupplierStockFilterRequest,
  SupplierStockImportDto,
  SupplierStockItemDto,
  UpdateSupplierStockItemRequest,
} from "@/types/api";

export async function importSupplierStock(
  supplierName: string,
  file: File,
  notes?: string,
): Promise<SupplierStockImportDto> {
  const url = await ensureEndpointUrl("exportSupplierStocks");
  const formData = new FormData();
  formData.append("supplierName", supplierName);
  formData.append("file", file);
  if (notes) {
    formData.append("notes", notes);
  }

  return unwrapResult(
    http.post<GenericResult<SupplierStockImportDto>>(`${url}/import`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  );
}

export async function getStockImports(
  filter?: PagedRequest & { supplierName?: string },
): Promise<PagedResult<SupplierStockImportDto>> {
  const url = await ensureEndpointUrl("exportSupplierStocks");
  return unwrapResult(
    http.get<GenericResult<PagedResult<SupplierStockImportDto>>>(
      `${url}/imports`,
      { params: cleanQueryParams(filter) },
    ),
  );
}

export async function deleteStockImport(importId: string): Promise<boolean> {
  const url = await ensureEndpointUrl("exportSupplierStocks");
  return unwrapResult(
    http.delete<GenericResult<boolean>>(`${url}/imports/${importId}`),
  );
}

export async function getSupplierStocks(
  filter?: SupplierStockFilterRequest,
): Promise<PagedResult<SupplierStockItemDto>> {
  const url = await ensureEndpointUrl("exportSupplierStocks");
  return unwrapResult(
    http.get<GenericResult<PagedResult<SupplierStockItemDto>>>(url, {
      params: cleanQueryParams(filter),
    }),
  );
}

export async function compareSupplierStocks(
  query: string,
): Promise<SupplierStockComparisonDto> {
  const url = await ensureEndpointUrl("exportSupplierStocks");
  return unwrapResult(
    http.get<GenericResult<SupplierStockComparisonDto>>(`${url}/compare`, {
      params: { query },
    }),
  );
}

export async function createSupplierStockItem(
  request: CreateSupplierStockItemRequest,
): Promise<SupplierStockItemDto> {
  const url = await ensureEndpointUrl("exportSupplierStocks");
  return unwrapResult(
    http.post<GenericResult<SupplierStockItemDto>>(`${url}/items`, request),
  );
}

export async function updateSupplierStockItem(
  id: string,
  request: UpdateSupplierStockItemRequest,
): Promise<SupplierStockItemDto> {
  const url = await ensureEndpointUrl("exportSupplierStocks");
  return unwrapResult(
    http.put<GenericResult<SupplierStockItemDto>>(
      `${url}/items/${id}`,
      request,
    ),
  );
}

export async function deleteSupplierStockItem(id: string): Promise<boolean> {
  const url = await ensureEndpointUrl("exportSupplierStocks");
  return unwrapResult(
    http.delete<GenericResult<boolean>>(`${url}/items/${id}`),
  );
}

