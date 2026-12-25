"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Column } from "primereact/column";
import { confirmDialog } from "primereact/confirmdialog";
import { DataTable } from "primereact/datatable";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { Tag } from "primereact/tag";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { FormField } from "@/components/shared/FormField";
import {
  createIbkbRecord,
  deleteIbkbRecord,
  updateIbkbRecord,
} from "@/features/export/finance/api";
import { IBKB_STATUS_META, IBKB_STATUS_OPTIONS } from "@/lib/constants";
import { showApiErrorToast } from "@/lib/errors";
import { formatCurrency, formatDate, fromApiDate, toApiDate } from "@/lib/formatters";
import { showGlobalToast } from "@/app/providers";
import type {
  ExportIbkbDabDto,
  ExportOrderDetailDto,
  IbkbStatus,
} from "@/types/api";

export function OrderIbkbTab({
  order,
  canView,
  canManage,
}: {
  order: ExportOrderDetailDto;
  canView: boolean;
  canManage: boolean;
}) {
  const queryClient = useQueryClient();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<ExportIbkbDabDto | null>(null);

  const [documentNumber, setDocumentNumber] = useState("");
  const [bankName, setBankName] = useState("");
  const [actualDepartureDate, setActualDepartureDate] = useState<Date | null>(
    fromApiDate(order.shipment?.actualDepartureDate) ?? new Date(),
  );
  const [expectedAmount, setExpectedAmount] = useState<number>(
    order.totalAmount,
  );
  const [convertedAmount, setConvertedAmount] = useState<number>(0);
  const [conversionRate, setConversionRate] = useState<number | null>(null);
  const [closedDate, setClosedDate] = useState<Date | null>(null);
  const [status, setStatus] = useState<IbkbStatus>("Open");
  const [notes, setNotes] = useState("");

  const invalidate = () => {
    void queryClient.invalidateQueries({
      queryKey: ["export", "orders", order.id],
    });
    void queryClient.invalidateQueries({ queryKey: ["export", "ibkb"] });
    void queryClient.invalidateQueries({ queryKey: ["export", "dashboard"] });
  };

  const saveMutation = useMutation({
    mutationFn: () =>
      editing
        ? updateIbkbRecord(editing.id, {
            documentNumber: documentNumber.trim(),
            bankName: bankName.trim() || null,
            expectedAmount,
            convertedAmount,
            conversionRate: conversionRate || null,
            closedDate: toApiDate(closedDate),
            status,
            notes: notes.trim() || null,
          })
        : createIbkbRecord({
            exportOrderId: order.id,
            documentNumber: documentNumber.trim(),
            bankName: bankName.trim() || null,
            actualDepartureDate: toApiDate(actualDepartureDate) ?? "",
            expectedAmount,
            convertedAmount,
            currency: order.currency,
            conversionRate: conversionRate || null,
            closedDate: toApiDate(closedDate),
            notes: notes.trim() || null,
          }),
    onSuccess: () => {
      setDrawerOpen(false);
      setEditing(null);
      invalidate();
      showGlobalToast({
        severity: "success",
        summary: "Kaydedildi",
        detail: "İBKB/DAB kaydı güncellendi.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteIbkbRecord,
    onSuccess: () => {
      invalidate();
      showGlobalToast({
        severity: "success",
        summary: "Silindi",
        detail: "İBKB/DAB kaydı silindi.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  if (!canView) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
        İBKB/DAB kayıtlarını görüntüleme yetkiniz bulunmuyor.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="m-0 text-xs text-slate-500">
          Fiili çıkış tarihinden itibaren <strong>180 günlük</strong> yasal
          bozdurma süresi takip edilir.
        </p>
        {canManage ? (
          <Button
            type="button"
            label="İBKB / DAB Ekle"
            icon="pi pi-plus"
            size="small"
            onClick={() => {
              setEditing(null);
              setDocumentNumber("");
              setBankName("");
              setActualDepartureDate(
                fromApiDate(order.shipment?.actualDepartureDate) ?? new Date(),
              );
              setExpectedAmount(order.totalAmount);
              setConvertedAmount(0);
              setConversionRate(null);
              setClosedDate(null);
              setStatus("Open");
              setNotes("");
              setDrawerOpen(true);
            }}
          />
        ) : null}
      </div>

      <DataTable
        value={order.ibkbDabRecords}
        dataKey="id"
        size="small"
        stripedRows
        emptyMessage="Bu siparişe ait İBKB/DAB kaydı yok."
        className="erp-datatable rounded-lg border border-slate-200 overflow-hidden"
      >
        <Column field="documentNumber" header="Belge No" />
        <Column
          field="bankName"
          header="Banka"
          body={(r: ExportIbkbDabDto) => r.bankName || "-"}
        />
        <Column
          header="Yasal Son Tarih"
          body={(r: ExportIbkbDabDto) => (
            <div className="flex flex-col">
              <span className="text-xs tabular-nums">
                {formatDate(r.legalDeadlineDate)}
              </span>
              <span
                className={`text-[10px] font-semibold ${
                  r.isOverdue
                    ? "text-red-600"
                    : r.isDueSoon
                      ? "text-amber-600"
                      : "text-slate-400"
                }`}
              >
                {r.isOverdue
                  ? `${Math.abs(r.remainingDays)} gün gecikti`
                  : `${r.remainingDays} gün kaldı`}
              </span>
            </div>
          )}
        />
        <Column
          header="Beklenen / Bozdurulan"
          align="right"
          body={(r: ExportIbkbDabDto) => (
            <span className="text-xs tabular-nums">
              {formatCurrency(r.expectedAmount, r.currency)} /{" "}
              <strong>{formatCurrency(r.convertedAmount, r.currency)}</strong>
            </span>
          )}
        />
        <Column
          header="Durum"
          body={(r: ExportIbkbDabDto) => (
            <Tag
              value={IBKB_STATUS_META[r.status].label}
              severity={IBKB_STATUS_META[r.status].severity}
            />
          )}
        />
        {canManage ? (
          <Column
            header="İşlem"
            align="right"
            body={(r: ExportIbkbDabDto) => (
              <div className="inline-flex gap-1">
                <Button
                  type="button"
                  icon="pi pi-pencil"
                  text
                  rounded
                  severity="secondary"
                  size="small"
                  onClick={() => {
                    setEditing(r);
                    setDocumentNumber(r.documentNumber);
                    setBankName(r.bankName ?? "");
                    setActualDepartureDate(fromApiDate(r.actualDepartureDate));
                    setExpectedAmount(r.expectedAmount);
                    setConvertedAmount(r.convertedAmount);
                    setConversionRate(r.conversionRate);
                    setClosedDate(fromApiDate(r.closedDate));
                    setStatus(r.status);
                    setNotes(r.notes ?? "");
                    setDrawerOpen(true);
                  }}
                />
                <Button
                  type="button"
                  icon="pi pi-trash"
                  text
                  rounded
                  severity="danger"
                  size="small"
                  onClick={() =>
                    confirmDialog({
                      header: "İBKB Kaydını Sil",
                      message: `${r.documentNumber} belgesini silmek istiyor musunuz?`,
                      acceptLabel: "Sil",
                      rejectLabel: "Vazgeç",
                      acceptClassName: "p-button-danger",
                      accept: () => deleteMutation.mutate(r.id),
                    })
                  }
                />
              </div>
            )}
          />
        ) : null}
      </DataTable>

      <DetailDrawer
        visible={drawerOpen}
        onHide={() => setDrawerOpen(false)}
        title={editing ? "İBKB / DAB Düzenle" : "Yeni İBKB / DAB Kaydı"}
        onSave={() => {
          if (!documentNumber.trim()) {
            showGlobalToast({
              severity: "warn",
              summary: "Eksik Bilgi",
              detail: "Belge numarası zorunludur.",
            });
            return;
          }
          saveMutation.mutate();
        }}
        saving={saveMutation.isPending}
      >
        <div className="space-y-4">
          <FormField label="Belge No" htmlFor="oi-ibkb-no" required>
            <InputText
              id="oi-ibkb-no"
              value={documentNumber}
              onChange={(e) => setDocumentNumber(e.target.value)}
              className="w-full"
            />
          </FormField>
          <FormField label="Banka Adı" htmlFor="oi-ibkb-bank">
            <InputText
              id="oi-ibkb-bank"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              className="w-full"
            />
          </FormField>
          {!editing ? (
            <FormField label="Fiili Çıkış Tarihi" htmlFor="oi-ibkb-dep" required>
              <Calendar
                inputId="oi-ibkb-dep"
                value={actualDepartureDate}
                onChange={(e) =>
                  setActualDepartureDate((e.value as Date) ?? null)
                }
                dateFormat="dd.mm.yy"
                showIcon
                className="w-full"
              />
            </FormField>
          ) : (
            <FormField label="Durum" htmlFor="oi-ibkb-st">
              <Dropdown
                inputId="oi-ibkb-st"
                value={status}
                options={IBKB_STATUS_OPTIONS}
                onChange={(e) => setStatus(e.value as IbkbStatus)}
                className="w-full"
              />
            </FormField>
          )}
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Beklenen Tutar" htmlFor="oi-ibkb-exp" required>
              <InputNumber
                inputId="oi-ibkb-exp"
                value={expectedAmount}
                onValueChange={(e) => setExpectedAmount(e.value ?? 0)}
                min={0}
                maxFractionDigits={2}
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </FormField>
            <FormField label="Bozdurulan Tutar" htmlFor="oi-ibkb-conv">
              <InputNumber
                inputId="oi-ibkb-conv"
                value={convertedAmount}
                onValueChange={(e) => setConvertedAmount(e.value ?? 0)}
                min={0}
                maxFractionDigits={2}
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Bozdurma Kuru" htmlFor="oi-ibkb-rate">
              <InputNumber
                inputId="oi-ibkb-rate"
                value={conversionRate}
                onValueChange={(e) => setConversionRate(e.value ?? null)}
                maxFractionDigits={4}
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </FormField>
            <FormField label="Kapanış Tarihi" htmlFor="oi-ibkb-close">
              <Calendar
                inputId="oi-ibkb-close"
                value={closedDate}
                onChange={(e) => setClosedDate((e.value as Date) ?? null)}
                dateFormat="dd.mm.yy"
                showIcon
                showButtonBar
                className="w-full"
              />
            </FormField>
          </div>
          <FormField label="Not" htmlFor="oi-ibkb-note">
            <InputText
              id="oi-ibkb-note"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full"
            />
          </FormField>
        </div>
      </DetailDrawer>
    </div>
  );
}

