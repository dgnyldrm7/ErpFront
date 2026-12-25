import { ensureEndpointUrl } from "@/lib/endpoints";
import { http, unwrapResult } from "@/lib/http";
import { cleanQueryParams } from "@/lib/queryParams";
import type {
  CreateExportOrderExpenseRequest,
  CreateExportPaymentRequest,
  CreateIbkbDabRequest,
  ExchangeRateDto,
  ExportIbkbDabDto,
  ExportOrderExpenseDto,
  ExportPaymentDto,
  GenericResult,
  ManualExchangeRateRequest,
  OrderProfitabilityDto,
  UpdateIbkbDabRequest,
} from "@/types/api";

// --- Order Expenses ---
export async function getOrderExpenses(
  orderId: string,
): Promise<ExportOrderExpenseDto[]> {
  const url = await ensureEndpointUrl("exportOrders");
  return unwrapResult(
    http.get<GenericResult<ExportOrderExpenseDto[]>>(
      `${url}/${orderId}/expenses`,
    ),
  );
}

export async function createOrderExpense(
  orderId: string,
  request: CreateExportOrderExpenseRequest,
): Promise<ExportOrderExpenseDto> {
  const url = await ensureEndpointUrl("exportOrders");
  return unwrapResult(
    http.post<GenericResult<ExportOrderExpenseDto>>(
      `${url}/${orderId}/expenses`,
      request,
    ),
  );
}

export async function deleteOrderExpense(
  orderId: string,
  expenseId: string,
): Promise<boolean> {
  const url = await ensureEndpointUrl("exportOrders");
  return unwrapResult(
    http.delete<GenericResult<boolean>>(
      `${url}/${orderId}/expenses/${expenseId}`,
    ),
  );
}

// --- Order Payments ---
export async function getOrderPayments(
  orderId: string,
): Promise<ExportPaymentDto[]> {
  const url = await ensureEndpointUrl("exportOrders");
  return unwrapResult(
    http.get<GenericResult<ExportPaymentDto[]>>(`${url}/${orderId}/payments`),
  );
}

export async function createOrderPayment(
  orderId: string,
  request: CreateExportPaymentRequest,
): Promise<ExportPaymentDto> {
  const url = await ensureEndpointUrl("exportOrders");
  return unwrapResult(
    http.post<GenericResult<ExportPaymentDto>>(
      `${url}/${orderId}/payments`,
      request,
    ),
  );
}

export async function deleteOrderPayment(
  orderId: string,
  paymentId: string,
): Promise<boolean> {
  const url = await ensureEndpointUrl("exportOrders");
  return unwrapResult(
    http.delete<GenericResult<boolean>>(
      `${url}/${orderId}/payments/${paymentId}`,
    ),
  );
}

// --- Profitability ---
export async function getOrderProfitability(
  orderId: string,
): Promise<OrderProfitabilityDto> {
  const url = await ensureEndpointUrl("exportOrders");
  return unwrapResult(
    http.get<GenericResult<OrderProfitabilityDto>>(
      `${url}/${orderId}/profitability`,
    ),
  );
}

// --- İBKB / DAB ---
export async function getIbkbRecords(params?: {
  orderId?: string;
  onlyPendingOrOverdue?: boolean;
}): Promise<ExportIbkbDabDto[]> {
  const url = await ensureEndpointUrl("exportIbkb");
  return unwrapResult(
    http.get<GenericResult<ExportIbkbDabDto[]>>(url, {
      params: cleanQueryParams(params),
    }),
  );
}

export async function createIbkbRecord(
  request: CreateIbkbDabRequest,
): Promise<ExportIbkbDabDto> {
  const url = await ensureEndpointUrl("exportIbkb");
  return unwrapResult(
    http.post<GenericResult<ExportIbkbDabDto>>(url, request),
  );
}

export async function updateIbkbRecord(
  id: string,
  request: UpdateIbkbDabRequest,
): Promise<ExportIbkbDabDto> {
  const url = await ensureEndpointUrl("exportIbkb");
  return unwrapResult(
    http.put<GenericResult<ExportIbkbDabDto>>(`${url}/${id}`, request),
  );
}

export async function deleteIbkbRecord(id: string): Promise<boolean> {
  const url = await ensureEndpointUrl("exportIbkb");
  return unwrapResult(http.delete<GenericResult<boolean>>(`${url}/${id}`));
}

// --- Exchange Rates (TCMB) ---
export async function getExchangeRates(
  date?: string,
): Promise<ExchangeRateDto[]> {
  const url = await ensureEndpointUrl("exportExchangeRates");
  return unwrapResult(
    http.get<GenericResult<ExchangeRateDto[]>>(url, {
      params: cleanQueryParams({ date }),
    }),
  );
}

export async function saveManualExchangeRate(
  request: ManualExchangeRateRequest,
): Promise<ExchangeRateDto> {
  const url = await ensureEndpointUrl("exportExchangeRates");
  return unwrapResult(
    http.post<GenericResult<ExchangeRateDto>>(`${url}/manual`, request),
  );
}

