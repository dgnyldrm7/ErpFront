import { ensureEndpointUrl } from "@/lib/endpoints";
import { downloadProtectedFile, http, unwrapResult } from "@/lib/http";
import { cleanQueryParams } from "@/lib/queryParams";
import type {
  CirculationDocumentDraftDto,
  CreateExportOrderNoteRequest,
  CreateExportOrderRequest,
  ExportOrderDetailDto,
  ExportOrderFilterRequest,
  ExportOrderItemDto,
  ExportOrderListDto,
  ExportOrderNoteDto,
  ExportPackingItemDto,
  ExportShipmentDto,
  GenericResult,
  KanbanBoardDto,
  KanbanMoveRequest,
  OrderPriority,
  PagedResult,
  SendBrokerPackageRequest,
  UpdateExportOrderRequest,
  UpdatePriorityDeadlineRequest,
  UpsertExportOrderItemRequest,
  UpsertExportPackingItemRequest,
  UpsertExportShipmentRequest,
} from "@/types/api";

// --- Orders & Kanban ---
export async function getOrders(
  filter?: ExportOrderFilterRequest,
): Promise<PagedResult<ExportOrderListDto>> {
  const url = await ensureEndpointUrl("exportOrders");
  return unwrapResult(
    http.get<GenericResult<PagedResult<ExportOrderListDto>>>(url, {
      params: cleanQueryParams(filter),
    }),
  );
}

export async function getKanbanBoard(params?: {
  search?: string;
  priority?: OrderPriority;
}): Promise<KanbanBoardDto> {
  const url = await ensureEndpointUrl("exportKanban");
  return unwrapResult(
    http.get<GenericResult<KanbanBoardDto>>(url, {
      params: cleanQueryParams(params),
    }),
  );
}

export async function getOrderById(id: string): Promise<ExportOrderDetailDto> {
  const url = await ensureEndpointUrl("exportOrders");
  return unwrapResult(
    http.get<GenericResult<ExportOrderDetailDto>>(`${url}/${id}`),
  );
}

export async function createOrder(
  request: CreateExportOrderRequest,
): Promise<ExportOrderDetailDto> {
  const url = await ensureEndpointUrl("exportOrders");
  return unwrapResult(
    http.post<GenericResult<ExportOrderDetailDto>>(url, request),
  );
}

export async function updateOrder(
  id: string,
  request: UpdateExportOrderRequest,
): Promise<ExportOrderDetailDto> {
  const url = await ensureEndpointUrl("exportOrders");
  return unwrapResult(
    http.put<GenericResult<ExportOrderDetailDto>>(`${url}/${id}`, request),
  );
}

export async function updateOrderPriorityDeadline(
  id: string,
  request: UpdatePriorityDeadlineRequest,
): Promise<ExportOrderDetailDto> {
  const url = await ensureEndpointUrl("exportOrders");
  return unwrapResult(
    http.patch<GenericResult<ExportOrderDetailDto>>(
      `${url}/${id}/priority-deadline`,
      request,
    ),
  );
}

export async function moveKanbanOrder(
  id: string,
  request: KanbanMoveRequest,
): Promise<KanbanBoardDto> {
  const url = await ensureEndpointUrl("exportOrders");
  return unwrapResult(
    http.patch<GenericResult<KanbanBoardDto>>(
      `${url}/${id}/kanban-move`,
      request,
    ),
  );
}

export async function deleteOrder(id: string): Promise<boolean> {
  const url = await ensureEndpointUrl("exportOrders");
  return unwrapResult(http.delete<GenericResult<boolean>>(`${url}/${id}`));
}

// --- Items ---
export async function createOrderItem(
  orderId: string,
  request: UpsertExportOrderItemRequest,
): Promise<ExportOrderItemDto> {
  const url = await ensureEndpointUrl("exportOrders");
  return unwrapResult(
    http.post<GenericResult<ExportOrderItemDto>>(
      `${url}/${orderId}/items`,
      request,
    ),
  );
}

export async function updateOrderItem(
  orderId: string,
  itemId: string,
  request: UpsertExportOrderItemRequest,
): Promise<ExportOrderItemDto> {
  const url = await ensureEndpointUrl("exportOrders");
  return unwrapResult(
    http.put<GenericResult<ExportOrderItemDto>>(
      `${url}/${orderId}/items/${itemId}`,
      request,
    ),
  );
}

export async function deleteOrderItem(
  orderId: string,
  itemId: string,
): Promise<boolean> {
  const url = await ensureEndpointUrl("exportOrders");
  return unwrapResult(
    http.delete<GenericResult<boolean>>(`${url}/${orderId}/items/${itemId}`),
  );
}

// --- Notes ---
export async function createOrderNote(
  orderId: string,
  request: CreateExportOrderNoteRequest,
): Promise<ExportOrderNoteDto> {
  const url = await ensureEndpointUrl("exportOrders");
  return unwrapResult(
    http.post<GenericResult<ExportOrderNoteDto>>(
      `${url}/${orderId}/notes`,
      request,
    ),
  );
}

export async function deleteOrderNote(
  orderId: string,
  noteId: string,
): Promise<boolean> {
  const url = await ensureEndpointUrl("exportOrders");
  return unwrapResult(
    http.delete<GenericResult<boolean>>(`${url}/${orderId}/notes/${noteId}`),
  );
}

// --- Packing Items ---
export async function createPackingItem(
  orderId: string,
  request: UpsertExportPackingItemRequest,
): Promise<ExportPackingItemDto> {
  const url = await ensureEndpointUrl("exportOrders");
  return unwrapResult(
    http.post<GenericResult<ExportPackingItemDto>>(
      `${url}/${orderId}/packing-items`,
      request,
    ),
  );
}

export async function updatePackingItem(
  orderId: string,
  packingItemId: string,
  request: UpsertExportPackingItemRequest,
): Promise<ExportPackingItemDto> {
  const url = await ensureEndpointUrl("exportOrders");
  return unwrapResult(
    http.put<GenericResult<ExportPackingItemDto>>(
      `${url}/${orderId}/packing-items/${packingItemId}`,
      request,
    ),
  );
}

export async function deletePackingItem(
  orderId: string,
  packingItemId: string,
): Promise<boolean> {
  const url = await ensureEndpointUrl("exportOrders");
  return unwrapResult(
    http.delete<GenericResult<boolean>>(
      `${url}/${orderId}/packing-items/${packingItemId}`,
    ),
  );
}

// --- Shipment ---
export async function upsertOrderShipment(
  orderId: string,
  request: UpsertExportShipmentRequest,
): Promise<ExportShipmentDto> {
  const url = await ensureEndpointUrl("exportOrders");
  return unwrapResult(
    http.put<GenericResult<ExportShipmentDto>>(
      `${url}/${orderId}/shipment`,
      request,
    ),
  );
}

// --- Documents & Broker Package ---
export async function downloadProformaPdf(
  orderId: string,
  orderNumber: string,
): Promise<void> {
  const url = await ensureEndpointUrl("exportOrders");
  return downloadProtectedFile(
    `${url}/${orderId}/documents/proforma/pdf`,
    `Proforma_${orderNumber}.pdf`,
  );
}

export async function downloadCommercialInvoicePdf(
  orderId: string,
  orderNumber: string,
): Promise<void> {
  const url = await ensureEndpointUrl("exportOrders");
  return downloadProtectedFile(
    `${url}/${orderId}/documents/commercial-invoice/pdf`,
    `CommercialInvoice_${orderNumber}.pdf`,
  );
}

export async function downloadCommercialInvoiceExcel(
  orderId: string,
  orderNumber: string,
): Promise<void> {
  const url = await ensureEndpointUrl("exportOrders");
  return downloadProtectedFile(
    `${url}/${orderId}/documents/commercial-invoice/excel`,
    `CommercialInvoice_${orderNumber}.xlsx`,
  );
}

export async function downloadPackingListPdf(
  orderId: string,
  orderNumber: string,
): Promise<void> {
  const url = await ensureEndpointUrl("exportOrders");
  return downloadProtectedFile(
    `${url}/${orderId}/documents/packing-list/pdf`,
    `PackingList_${orderNumber}.pdf`,
  );
}

export async function downloadPackingListExcel(
  orderId: string,
  orderNumber: string,
): Promise<void> {
  const url = await ensureEndpointUrl("exportOrders");
  return downloadProtectedFile(
    `${url}/${orderId}/documents/packing-list/excel`,
    `PackingList_${orderNumber}.xlsx`,
  );
}

export async function getCirculationDraft(
  orderId: string,
): Promise<CirculationDocumentDraftDto> {
  const url = await ensureEndpointUrl("exportOrders");
  return unwrapResult(
    http.get<GenericResult<CirculationDocumentDraftDto>>(
      `${url}/${orderId}/documents/circulation-draft`,
    ),
  );
}

export async function downloadCirculationDraftPdf(
  orderId: string,
  orderNumber: string,
): Promise<void> {
  const url = await ensureEndpointUrl("exportOrders");
  return downloadProtectedFile(
    `${url}/${orderId}/documents/circulation-draft/pdf`,
    `CirculationDraft_${orderNumber}.pdf`,
  );
}

export async function downloadCustomsBrokerZip(
  orderId: string,
  orderNumber: string,
): Promise<void> {
  const url = await ensureEndpointUrl("exportOrders");
  return downloadProtectedFile(
    `${url}/${orderId}/documents/customs-broker-package/zip`,
    `CustomsBrokerPackage_${orderNumber}.zip`,
  );
}

export async function sendBrokerPackageEmail(
  orderId: string,
  request: SendBrokerPackageRequest,
): Promise<boolean> {
  const url = await ensureEndpointUrl("exportOrders");
  return unwrapResult(
    http.post<GenericResult<boolean>>(
      `${url}/${orderId}/documents/customs-broker-package/send-email`,
      request,
    ),
  );
}

