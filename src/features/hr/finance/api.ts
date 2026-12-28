import { resolveHrSectionUrl } from "@/features/hr/base";
import { downloadProtectedFile, http, unwrapResult } from "@/lib/http";
import { cleanQueryParams } from "@/lib/queryParams";
import type { GenericResult } from "@/types/api";
import type {
  HrAccountingAccountMappingDto,
  HrAccountingJournalEntryDto,
  HrBranchExpenseRecordDto,
  HrPaymentBatchDto,
  HrPaymentBatchItemDto,
  UpdateHrPaymentItemStatusRequest,
  UpsertHrAccountingAccountMappingRequest,
} from "@/types/hr";

export async function getHrAccountMappings(
  countryCode = "TR",
): Promise<HrAccountingAccountMappingDto[]> {
  const url = await resolveHrSectionUrl("finance");
  return unwrapResult(
    http.get<GenericResult<HrAccountingAccountMappingDto[]>>(
      `${url}/account-mappings`,
      { params: cleanQueryParams({ countryCode }) },
    ),
  );
}

export async function upsertHrAccountMapping(
  request: UpsertHrAccountingAccountMappingRequest,
): Promise<HrAccountingAccountMappingDto> {
  const url = await resolveHrSectionUrl("finance");
  return unwrapResult(
    http.post<GenericResult<HrAccountingAccountMappingDto>>(
      `${url}/account-mappings`,
      request,
    ),
  );
}

export async function getHrJournalEntries(
  periodId?: string,
): Promise<HrAccountingJournalEntryDto[]> {
  const url = await resolveHrSectionUrl("finance");
  return unwrapResult(
    http.get<GenericResult<HrAccountingJournalEntryDto[]>>(
      `${url}/journal-entries`,
      { params: cleanQueryParams({ periodId }) },
    ),
  );
}

export async function markHrJournalEntryExported(
  journalEntryId: string,
): Promise<HrAccountingJournalEntryDto> {
  const url = await resolveHrSectionUrl("finance");
  return unwrapResult(
    http.post<GenericResult<HrAccountingJournalEntryDto>>(
      `${url}/journal-entries/${encodeURIComponent(journalEntryId)}/mark-exported`,
    ),
  );
}

export async function getHrBranchExpenses(filter?: {
  year?: number;
  month?: number;
  branchId?: string;
}): Promise<HrBranchExpenseRecordDto[]> {
  const url = await resolveHrSectionUrl("finance");
  return unwrapResult(
    http.get<GenericResult<HrBranchExpenseRecordDto[]>>(
      `${url}/branch-expenses`,
      { params: cleanQueryParams(filter) },
    ),
  );
}

export async function getHrPaymentBatches(
  periodId?: string,
): Promise<HrPaymentBatchDto[]> {
  const url = await resolveHrSectionUrl("finance");
  return unwrapResult(
    http.get<GenericResult<HrPaymentBatchDto[]>>(`${url}/payment-batches`, {
      params: cleanQueryParams({ periodId }),
    }),
  );
}

export async function getHrPaymentBatchById(
  batchId: string,
): Promise<HrPaymentBatchDto> {
  const url = await resolveHrSectionUrl("finance");
  return unwrapResult(
    http.get<GenericResult<HrPaymentBatchDto>>(
      `${url}/payment-batches/${encodeURIComponent(batchId)}`,
    ),
  );
}

export async function updateHrPaymentBatchItemStatus(
  itemId: string,
  request: UpdateHrPaymentItemStatusRequest,
): Promise<HrPaymentBatchItemDto> {
  const url = await resolveHrSectionUrl("finance");
  return unwrapResult(
    http.post<GenericResult<HrPaymentBatchItemDto>>(
      `${url}/payment-batches/items/${encodeURIComponent(itemId)}/status`,
      request,
    ),
  );
}

export async function downloadHrPaymentBatchExcel(
  batchId: string,
  fallbackFileName: string,
): Promise<void> {
  const url = await resolveHrSectionUrl("finance");
  await downloadProtectedFile(
    `${url}/payment-batches/${encodeURIComponent(batchId)}/export.xlsx`,
    fallbackFileName,
  );
}

