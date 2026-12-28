"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Dropdown } from "primereact/dropdown";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { Tag } from "primereact/tag";
import { showGlobalToast } from "@/app/providers";
import {
  HrPill,
  HrSpotlightCard,
} from "@/components/hr/HrUiPrimitives";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { ErpDataTable } from "@/components/shared/ErpDataTable";
import type { ErpColumnDef } from "@/components/shared/ErpDataTable";
import { FormErrorSummary } from "@/components/shared/FormErrorSummary";
import { FormField } from "@/components/shared/FormField";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import {
  downloadHrPaymentBatchExcel,
  getHrPaymentBatchById,
  getHrPaymentBatches,
  updateHrPaymentBatchItemStatus,
} from "@/features/hr/finance/api";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { formatCurrency, formatDate, formatIban } from "@/lib/formatters";
import {
  PAYMENT_BATCH_STATUS_META,
  PAYMENT_ITEM_STATUS_META,
  PAYMENT_ITEM_STATUS_OPTIONS,
} from "@/lib/hrConstants";
import { hrPaymentItemStatusSchema } from "@/lib/hrZod";
import { clearFieldError, validateWithZod } from "@/lib/zod";
import type {
  HrPaymentBatchDto,
  HrPaymentBatchItemDto,
  PaymentItemStatus,
} from "@/types/hr";

function maskIban(iban: string | null): string {
  if (!iban) return "—";
  const cleaned = iban.replace(/\s+/g, "").toUpperCase();
  if (cleaned.length < 10) return cleaned;
  return `${cleaned.slice(0, 2)} ${cleaned.slice(2, 4)} •••• ${cleaned.slice(-4)}`;
}

export function PaymentBatchesTab({ canManage }: { canManage: boolean }) {
  const queryClient = useQueryClient();
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);
  const [showFullIban, setShowFullIban] = useState(false);
  const [editingItem, setEditingItem] = useState<HrPaymentBatchItemDto | null>(
    null,
  );
  const [itemStatus, setItemStatus] = useState<PaymentItemStatus>("Paid");
  const [paymentRef, setPaymentRef] = useState("");
  const [failureReason, setFailureReason] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const batchesQuery = useQuery({
    queryKey: ["hr", "finance", "payment-batches"],
    queryFn: () => getHrPaymentBatches(),
  });

  const detailQuery = useQuery({
    queryKey: ["hr", "finance", "payment-batch", selectedBatchId],
    queryFn: () => getHrPaymentBatchById(selectedBatchId!),
    enabled: Boolean(selectedBatchId),
  });

  const updateItemMutation = useMutation({
    mutationFn: () =>
      updateHrPaymentBatchItemStatus(editingItem!.id, {
        status: itemStatus,
        paymentReference: paymentRef.trim() || null,
        failureReason:
          itemStatus === "Failed" ? failureReason.trim() || null : null,
      }),
    onSuccess: () => {
      setEditingItem(null);
      void queryClient.invalidateQueries({ queryKey: ["hr", "finance"] });
      void queryClient.invalidateQueries({ queryKey: ["hr", "payroll"] });
      showGlobalToast({
        severity: "success",
        summary: "Ödeme Satırı Güncellendi",
        detail: "Tüm satırlar ödendiğinde bordro dönemi otomatik Paid olur.",
        life: 3000,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const handleExport = async (batch: HrPaymentBatchDto) => {
    try {
      await downloadHrPaymentBatchExcel(
        batch.id,
        `OdemeListesi_${batch.batchNumber}.xlsx`,
      );
    } catch (err) {
      showApiErrorToast(err);
    }
  };

  const columns: ErpColumnDef<HrPaymentBatchDto>[] = [
    { field: "batchNumber", header: "Liste No", width: "11rem" },
    {
      field: "paymentDate",
      header: "Ödeme Tarihi",
      body: (r) => formatDate(r.paymentDate),
    },
    { field: "employeeCount", header: "Personel", align: "right" },
    {
      field: "totalAmount",
      header: "Toplam Tutar",
      align: "right",
      body: (r) => (
        <span className="font-semibold text-emerald-700 tabular-nums">
          {formatCurrency(r.totalAmount, "TRY")}
        </span>
      ),
    },
    {
      field: "status",
      header: "Durum",
      align: "center",
      body: (r) => (
        <Tag
          value={PAYMENT_BATCH_STATUS_META[r.status].label}
          severity={PAYMENT_BATCH_STATUS_META[r.status].severity}
        />
      ),
    },
  ];

  const batchList = batchesQuery.data ?? [];
  const effectiveBatchId = selectedBatchId ?? batchList[0]?.id ?? null;

  if (batchesQuery.isError) {
    return (
      <QueryErrorState
        error={batchesQuery.error}
        entityName="Ödeme Listeleri"
        onRetry={() => void batchesQuery.refetch()}
      />
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <ErpDataTable
            data={batchList}
            columns={columns}
            dataKey="id"
            loading={batchesQuery.isLoading}
            exportFilename="ik-odeme-listeleri"
            onRowClick={(r) => setSelectedBatchId(r.id)}
            rowActions={(row) => (
              <>
                <Button
                  type="button"
                  icon="pi pi-eye"
                  tooltip="Detay"
                  text
                  rounded
                  size="small"
                  onClick={() => setSelectedBatchId(row.id)}
                />
                <Button
                  type="button"
                  icon="pi pi-file-excel"
                  tooltip="Banka Excel İndir"
                  severity="success"
                  text
                  rounded
                  size="small"
                  onClick={() => void handleExport(row)}
                />
              </>
            )}
          />
        </div>

        {/* Sağ Degrade Kenarlıklı Ödeme Listesi Spotlight Kartı (Referans 6) */}
        <div className="xl:col-span-5">
          {effectiveBatchId && detailQuery.data ? (
            <HrSpotlightCard
              icon="pi pi-building-columns"
              title={`Ödeme listesi · ${detailQuery.data.batchNumber}`}
              headerRight={
                <button
                  type="button"
                  onClick={() => setShowFullIban((v) => !v)}
                  className="cursor-pointer border-0 bg-transparent text-[11px] font-medium text-sky-600 hover:underline"
                >
                  {showFullIban ? "IBAN gizle" : "IBAN göster"}
                </button>
              }
            >
              <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto text-[13px]">
                {detailQuery.data.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-slate-800">
                        <i className="pi pi-user text-[11px] text-slate-400" />
                        <span className="truncate font-medium">
                          {item.employeeFullName}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400">
                          ·{" "}
                          {showFullIban
                            ? formatIban(item.iban)
                            : maskIban(item.iban)}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 pl-4">
                        <HrPill
                          tone={
                            item.status === "Paid"
                              ? "emerald"
                              : item.status === "Failed"
                                ? "rose"
                                : "amber"
                          }
                          size="xs"
                        >
                          {PAYMENT_ITEM_STATUS_META[item.status].label}
                        </HrPill>
                        {item.paymentReference ? (
                          <span className="font-mono text-[10px] text-slate-400">
                            {item.paymentReference}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(item.amount, "TRY")}
                      </span>
                      {canManage ? (
                        <Button
                          type="button"
                          icon="pi pi-pencil"
                          text
                          rounded
                          size="small"
                          onClick={() => {
                            setEditingItem(item);
                            setItemStatus(
                              item.status === "Pending" ? "Paid" : item.status,
                            );
                            setPaymentRef(item.paymentReference ?? "");
                            setFailureReason(item.failureReason ?? "");
                            setErrors({});
                          }}
                        />
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <HrPill tone="sky">
                  {detailQuery.data.employeeCount} ödeme ·{" "}
                  {formatCurrency(detailQuery.data.totalAmount, "TRY")}
                </HrPill>
                <HrPill tone="violet">
                  {PAYMENT_BATCH_STATUS_META[detailQuery.data.status].label}
                </HrPill>
              </div>

              <div className="mt-4 flex justify-end gap-2">
                <Button
                  type="button"
                  label="Excel İndir"
                  icon="pi pi-file-excel"
                  severity="secondary"
                  outlined
                  size="small"
                  onClick={() => void handleExport(detailQuery.data!)}
                />
              </div>
            </HrSpotlightCard>
          ) : (
            <div className="flex h-full min-h-[240px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/50 p-8 text-center">
              <i className="pi pi-credit-card mb-2 text-2xl text-slate-300" />
              <p className="m-0 text-sm text-slate-500">
                Ödeme listesi detayını görmek için sol tablodan bir kayıt seçin.
              </p>
            </div>
          )}
        </div>
      </div>

      <DetailDrawer
        visible={Boolean(editingItem)}
        onHide={() => setEditingItem(null)}
        title="Ödeme Satırı Durumu"
        subtitle={editingItem?.employeeFullName}
        saving={updateItemMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrPaymentItemStatusSchema, {
            status: itemStatus,
            paymentReference: paymentRef,
            failureReason,
          });
          if (!check.success) {
            setErrors(check.fieldErrors);
            return;
          }
          setErrors({});
          updateItemMutation.mutate();
        }}
      >
        <div className="space-y-4">
          <FormErrorSummary errors={errors} />
          <FormField label="Durum" error={errors.status}>
            <Dropdown
              value={itemStatus}
              options={PAYMENT_ITEM_STATUS_OPTIONS}
              onChange={(e) => {
                setItemStatus(e.value);
                setErrors((p) => clearFieldError(p, "failureReason"));
              }}
              className="w-full"
            />
          </FormField>
          <FormField label="EFT / Dekont Referans No" error={errors.paymentReference}>
            <InputText
              value={paymentRef}
              placeholder="EFT-20260131-88912"
              onChange={(e) => setPaymentRef(e.target.value)}
              className="w-full"
            />
          </FormField>
          {itemStatus === "Failed" ? (
            <FormField label="Başarısızlık Nedeni" required error={errors.failureReason}>
              <InputTextarea
                value={failureReason}
                onChange={(e) => {
                  setFailureReason(e.target.value);
                  setErrors((p) => clearFieldError(p, "failureReason"));
                }}
                rows={2}
                className="w-full"
              />
            </FormField>
          ) : null}
        </div>
      </DetailDrawer>
    </>
  );
}
