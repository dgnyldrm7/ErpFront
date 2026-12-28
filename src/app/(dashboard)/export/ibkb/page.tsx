"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Checkbox } from "primereact/checkbox";
import { confirmDialog } from "primereact/confirmdialog";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { Tag } from "primereact/tag";
import { PermissionGate } from "@/components/auth/PermissionGate";
import { useSmoothNavigate } from "@/components/layout/NavigationProgress";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { ErpDataTable } from "@/components/shared/ErpDataTable";
import type { ErpColumnDef } from "@/components/shared/ErpDataTable";
import { FormErrorSummary } from "@/components/shared/FormErrorSummary";
import { FormField } from "@/components/shared/FormField";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { useAuth } from "@/features/auth/AuthContext";
import {
  createIbkbRecord,
  deleteIbkbRecord,
  getIbkbRecords,
  updateIbkbRecord,
} from "@/features/export/finance/api";
import { getOrders } from "@/features/export/orders/api";
import {
  CURRENCY_OPTIONS,
  IBKB_STATUS_META,
  IBKB_STATUS_OPTIONS,
  PERMISSIONS,
} from "@/lib/constants";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { formatCurrency, formatDate, fromApiDate, toApiDate } from "@/lib/formatters";
import { createIbkbSchema, updateIbkbSchema, validateWithZod } from "@/lib/zod";
import { showGlobalToast } from "@/app/providers";
import type {
  CurrencyType,
  ExportIbkbDabDto,
  IbkbStatus,
} from "@/types/api";

function IbkbContent() {
  const navigate = useSmoothNavigate();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.ExportIbkbManage);

  const [onlyPendingOrOverdue, setOnlyPendingOrOverdue] = useState(false);
  const [orderFilter, setOrderFilter] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<ExportIbkbDabDto | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Form
  const [exportOrderId, setExportOrderId] = useState("");
  const [documentNumber, setDocumentNumber] = useState("");
  const [bankName, setBankName] = useState("");
  const [actualDepartureDate, setActualDepartureDate] = useState<Date | null>(
    new Date(),
  );
  const [expectedAmount, setExpectedAmount] = useState<number>(0);
  const [convertedAmount, setConvertedAmount] = useState<number>(0);
  const [currency, setCurrency] = useState<CurrencyType>("USD");
  const [conversionRate, setConversionRate] = useState<number | null>(null);
  const [closedDate, setClosedDate] = useState<Date | null>(null);
  const [status, setStatus] = useState<IbkbStatus>("Open");
  const [notes, setNotes] = useState("");

  const ordersQuery = useQuery({
    queryKey: ["export", "orders", "dropdown"],
    queryFn: () => getOrders({ pageNumber: 1, pageSize: 200 }),
  });

  const ibkbQuery = useQuery({
    queryKey: ["export", "ibkb", { orderFilter, onlyPendingOrOverdue }],
    queryFn: () =>
      getIbkbRecords({
        orderId: orderFilter ?? undefined,
        onlyPendingOrOverdue: onlyPendingOrOverdue || undefined,
      }),
  });

  const invalidate = () => {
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
            exportOrderId,
            documentNumber: documentNumber.trim(),
            bankName: bankName.trim() || null,
            actualDepartureDate: toApiDate(actualDepartureDate) ?? "",
            expectedAmount,
            convertedAmount,
            currency,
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
        detail: editing ? "İBKB/DAB kaydı güncellendi." : "Yeni kayıt eklendi.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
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

  const records = ibkbQuery.data ?? [];
  const openCount = records.filter(
    (r) => r.status === "Open" || r.status === "PartiallyClosed",
  ).length;
  const dueSoonCount = records.filter((r) => r.isDueSoon && !r.isOverdue).length;
  const overdueCount = records.filter((r) => r.isOverdue).length;

  const orderOptions = (ordersQuery.data?.items ?? []).map((o) => ({
    label: `${o.orderNumber} — ${o.customerName}`,
    value: o.id,
    currency: o.currency,
    totalAmount: o.totalAmount,
  }));

  const handleSave = () => {
    if (editing) {
      const val = validateWithZod(updateIbkbSchema, {
        documentNumber,
        bankName,
        expectedAmount,
        convertedAmount,
        conversionRate,
        closedDate: toApiDate(closedDate),
        status,
        notes,
      });
      if (!val.success) {
        setErrors(val.fieldErrors);
        return;
      }
    } else {
      const val = validateWithZod(createIbkbSchema, {
        exportOrderId,
        documentNumber,
        bankName,
        actualDepartureDate: toApiDate(actualDepartureDate) ?? "",
        expectedAmount,
        convertedAmount,
        currency,
        conversionRate,
        closedDate: toApiDate(closedDate),
        notes,
      });
      if (!val.success) {
        setErrors(val.fieldErrors);
        return;
      }
    }
    setErrors({});
    saveMutation.mutate();
  };

  const columns = useMemo<ErpColumnDef<ExportIbkbDabDto>[]>(
    () => [
      {
        field: "documentNumber",
        header: "Belge No",
        width: "9rem",
        body: (r) => (
          <span className="font-mono text-xs font-semibold text-slate-800">
            {r.documentNumber}
          </span>
        ),
      },
      {
        field: "orderNumber",
        header: "Sipariş / Müşteri",
        width: "13rem",
        body: (r) => (
          <div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/export/orders/${r.exportOrderId}`, r.orderNumber);
              }}
              className="cursor-pointer border-0 bg-transparent p-0 font-mono text-xs font-semibold text-blue-700 hover:underline"
            >
              {r.orderNumber}
            </button>
            <span className="block text-[11px] text-slate-500">
              {r.customerName}
            </span>
          </div>
        ),
      },
      {
        field: "bankName",
        header: "Banka",
        width: "9rem",
        body: (r) => r.bankName || "-",
      },
      {
        field: "legalDeadlineDate",
        header: "180 Gün Son Tarih",
        width: "10rem",
        body: (r) => (
          <div>
            <span className="text-xs font-medium tabular-nums">
              {formatDate(r.legalDeadlineDate)}
            </span>
            <span
              className={`block text-[10px] font-semibold ${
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
        ),
      },
      {
        field: "expectedAmount",
        header: "Beklenen",
        align: "right",
        width: "8.5rem",
        body: (r) => (
          <span className="tabular-nums">
            {formatCurrency(r.expectedAmount, r.currency)}
          </span>
        ),
      },
      {
        field: "convertedAmount",
        header: "Bozdurulan",
        align: "right",
        width: "8.5rem",
        body: (r) => (
          <span className="font-semibold text-emerald-700 tabular-nums">
            {formatCurrency(r.convertedAmount, r.currency)}
          </span>
        ),
      },
      {
        field: "status",
        header: "Durum",
        width: "8.5rem",
        body: (r) => (
          <Tag
            value={IBKB_STATUS_META[r.status].label}
            severity={IBKB_STATUS_META[r.status].severity}
          />
        ),
      },
    ],
    [navigate],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="m-0 text-xl font-semibold tracking-tight text-slate-900">
            İBKB / DAB Takibi
          </h1>
          <p className="m-0 mt-1 text-sm text-slate-500">
            İhracat bedeli kabul belgesi ve 180 günlük yasal bozdurma süresi
            izleme.
          </p>
        </div>
        {canManage ? (
          <Button
            type="button"
            label="Yeni İBKB / DAB"
            icon="pi pi-plus"
            size="small"
            onClick={() => {
              setEditing(null);
              setExportOrderId("");
              setDocumentNumber("");
              setBankName("");
              setActualDepartureDate(new Date());
              setExpectedAmount(0);
              setConvertedAmount(0);
              setCurrency("USD");
              setConversionRate(null);
              setClosedDate(null);
              setStatus("Open");
              setNotes("");
              setErrors({});
              setDrawerOpen(true);
            }}
          />
        ) : null}
      </div>

      {/* Özet Kartları */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <span className="text-xs font-medium text-slate-500">Açık Kayıt</span>
          <p className="m-0 mt-1 text-2xl font-semibold text-blue-700 tabular-nums">
            {openCount}
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
          <span className="text-xs font-medium text-amber-800">
            30 Gün İçinde Dolacak
          </span>
          <p className="m-0 mt-1 text-2xl font-semibold text-amber-700 tabular-nums">
            {dueSoonCount}
          </p>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50/50 p-4">
          <span className="text-xs font-medium text-red-800">
            Süresi Geçmiş
          </span>
          <p className="m-0 mt-1 text-2xl font-semibold text-red-700 tabular-nums">
            {overdueCount}
          </p>
        </div>
      </div>

      {ibkbQuery.isError && !ibkbQuery.data ? (
        <QueryErrorState
          error={ibkbQuery.error}
          entityName="İBKB / DAB Kayıtları"
          onRetry={() => void ibkbQuery.refetch()}
          retrying={ibkbQuery.isFetching}
        />
      ) : (
        <ErpDataTable<ExportIbkbDabDto>
        data={records}
        columns={columns}
        dataKey="id"
        loading={ibkbQuery.isLoading || ibkbQuery.isFetching}
        exportFilename="ibkb-dab-takip"
        searchPlaceholder="Belge no, sipariş veya müşteri ara..."
        filterBar={
          <div className="flex flex-wrap items-center gap-4">
            <Dropdown
              value={orderFilter}
              options={orderOptions}
              filter
              showClear
              placeholder="Siparişe göre filtrele"
              onChange={(e) => setOrderFilter((e.value as string) ?? null)}
              className="w-64"
            />
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <Checkbox
                checked={onlyPendingOrOverdue}
                onChange={(e) => setOnlyPendingOrOverdue(Boolean(e.checked))}
              />
              <span>Sadece açık veya gecikmiş kayıtlar</span>
            </label>
          </div>
        }
        rowActions={
          canManage
            ? (r) => (
                <>
                  <Button
                    type="button"
                    icon="pi pi-pencil"
                    text
                    rounded
                    severity="secondary"
                    size="small"
                    onClick={() => {
                      setEditing(r);
                      setExportOrderId(r.exportOrderId);
                      setDocumentNumber(r.documentNumber);
                      setBankName(r.bankName ?? "");
                      setActualDepartureDate(fromApiDate(r.actualDepartureDate));
                      setExpectedAmount(r.expectedAmount);
                      setConvertedAmount(r.convertedAmount);
                      setCurrency(r.currency);
                      setConversionRate(r.conversionRate);
                      setClosedDate(fromApiDate(r.closedDate));
                      setStatus(r.status);
                      setNotes(r.notes ?? "");
                      setErrors({});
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
                        message: `${r.documentNumber} kaydını silmek istediğinize emin misiniz?`,
                        acceptLabel: "Sil",
                        rejectLabel: "Vazgeç",
                        acceptClassName: "p-button-danger",
                        accept: () => deleteMutation.mutate(r.id),
                      })
                    }
                  />
                </>
              )
            : undefined
        }
      />
      )}

      <DetailDrawer
        visible={drawerOpen}
        onHide={() => setDrawerOpen(false)}
        title={editing ? `${editing.documentNumber} Düzenle` : "Yeni İBKB / DAB"}
        onSave={handleSave}
        saving={saveMutation.isPending}
      >
        <div className="space-y-4">
          <FormErrorSummary errors={errors} />
          {!editing ? (
            <FormField
              label="Sipariş"
              htmlFor="ib-ord"
              required
              error={errors.exportOrderId}
            >
              <Dropdown
                inputId="ib-ord"
                value={exportOrderId}
                options={orderOptions}
                filter
                onChange={(e) => {
                  const id = String(e.value ?? "");
                  setExportOrderId(id);
                  const found = orderOptions.find((o) => o.value === id);
                  if (found) {
                    setCurrency(found.currency);
                    setExpectedAmount(found.totalAmount);
                  }
                }}
                placeholder="Sipariş seçiniz"
                className="w-full"
              />
            </FormField>
          ) : null}

          <FormField
            label="Belge No"
            htmlFor="ib-no"
            required
            error={errors.documentNumber}
          >
            <InputText
              id="ib-no"
              value={documentNumber}
              onChange={(e) => setDocumentNumber(e.target.value)}
              className="w-full"
            />
          </FormField>

          <FormField label="Banka Adı" htmlFor="ib-bank">
            <InputText
              id="ib-bank"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              className="w-full"
            />
          </FormField>

          {!editing ? (
            <div className="grid grid-cols-2 gap-4">
              <FormField
                label="Fiili Çıkış Tarihi"
                htmlFor="ib-dep"
                required
                error={errors.actualDepartureDate}
              >
                <Calendar
                  inputId="ib-dep"
                  value={actualDepartureDate}
                  onChange={(e) =>
                    setActualDepartureDate((e.value as Date) ?? null)
                  }
                  dateFormat="dd.mm.yy"
                  showIcon
                  className="w-full"
                />
              </FormField>
              <FormField label="Döviz" htmlFor="ib-cur">
                <Dropdown
                  inputId="ib-cur"
                  value={currency}
                  options={CURRENCY_OPTIONS}
                  onChange={(e) => setCurrency(e.value as CurrencyType)}
                  className="w-full"
                />
              </FormField>
            </div>
          ) : (
            <FormField label="Durum" htmlFor="ib-st">
              <Dropdown
                inputId="ib-st"
                value={status}
                options={IBKB_STATUS_OPTIONS}
                onChange={(e) => setStatus(e.value as IbkbStatus)}
                className="w-full"
              />
            </FormField>
          )}

          <div className="grid grid-cols-2 gap-4">
            <FormField
              label="Beklenen Tutar"
              htmlFor="ib-exp"
              required
              error={errors.expectedAmount}
            >
              <InputNumber
                inputId="ib-exp"
                value={expectedAmount}
                onValueChange={(e) => setExpectedAmount(e.value ?? 0)}
                min={0.01}
                maxFractionDigits={2}
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </FormField>
            <FormField
              label="Bozdurulan Tutar"
              htmlFor="ib-conv"
              error={errors.convertedAmount}
            >
              <InputNumber
                inputId="ib-conv"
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
            <FormField label="Bozdurma Kuru" htmlFor="ib-rate">
              <InputNumber
                inputId="ib-rate"
                value={conversionRate}
                onValueChange={(e) => setConversionRate(e.value ?? null)}
                maxFractionDigits={4}
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </FormField>
            <FormField label="Kapanış Tarihi" htmlFor="ib-close">
              <Calendar
                inputId="ib-close"
                value={closedDate}
                onChange={(e) => setClosedDate((e.value as Date) ?? null)}
                dateFormat="dd.mm.yy"
                showButtonBar
                className="w-full"
              />
            </FormField>
          </div>

          <FormField label="Notlar" htmlFor="ib-note">
            <InputTextarea
              id="ib-note"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              autoResize
              className="w-full"
            />
          </FormField>
        </div>
      </DetailDrawer>
    </div>
  );
}

export default function IbkbPage() {
  return (
    <PermissionGate permission={PERMISSIONS.ExportIbkbView} pageLevel>
      <IbkbContent />
    </PermissionGate>
  );
}

