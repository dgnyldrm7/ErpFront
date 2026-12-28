"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Column } from "primereact/column";
import { DataTable } from "primereact/datatable";
import { Dialog } from "primereact/dialog";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { Skeleton } from "primereact/skeleton";
import { Tag } from "primereact/tag";
import { PermissionGate } from "@/components/auth/PermissionGate";
import { FormErrorSummary } from "@/components/shared/FormErrorSummary";
import { FormField } from "@/components/shared/FormField";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { useAuth } from "@/features/auth/AuthContext";
import {
  getExchangeRates,
  saveManualExchangeRate,
} from "@/features/export/finance/api";
import { CURRENCY_OPTIONS, PERMISSIONS } from "@/lib/constants";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { formatDate, formatDateTime, formatRate, toApiDate } from "@/lib/formatters";
import { manualExchangeRateSchema, validateWithZod } from "@/lib/zod";
import { showGlobalToast } from "@/app/providers";
import type { CurrencyType, ExchangeRateDto } from "@/types/api";

function ExchangeRatesContent() {
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.ExportFinanceManage);

  const [selectedDate, setSelectedDate] = useState<Date | null>(new Date());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [currency, setCurrency] = useState<CurrencyType>("USD");
  const [rateDate, setRateDate] = useState<Date | null>(new Date());
  const [forexBuying, setForexBuying] = useState<number>(0);
  const [forexSelling, setForexSelling] = useState<number>(0);
  const [banknoteBuying, setBanknoteBuying] = useState<number | null>(null);
  const [banknoteSelling, setBanknoteSelling] = useState<number | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const apiDate = toApiDate(selectedDate) ?? undefined;

  const ratesQuery = useQuery({
    queryKey: ["export", "exchange-rates", apiDate],
    queryFn: () => getExchangeRates(apiDate),
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      saveManualExchangeRate({
        currency,
        rateDate: toApiDate(rateDate) ?? "",
        forexBuying,
        forexSelling,
        banknoteBuying: banknoteBuying || null,
        banknoteSelling: banknoteSelling || null,
      }),
    onSuccess: () => {
      setDialogOpen(false);
      void queryClient.invalidateQueries({
        queryKey: ["export", "exchange-rates"],
      });
      showGlobalToast({
        severity: "success",
        summary: "Kur Kaydedildi",
        detail: "Manuel döviz kuru başarıyla güncellendi.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const handleSave = () => {
    const val = validateWithZod(manualExchangeRateSchema, {
      currency,
      rateDate: toApiDate(rateDate) ?? "",
      forexBuying,
      forexSelling,
      banknoteBuying,
      banknoteSelling,
    });
    if (!val.success) {
      setErrors(val.fieldErrors);
      return;
    }
    setErrors({});
    saveMutation.mutate();
  };

  const rates = ratesQuery.data ?? [];
  const isInitialLoading = ratesQuery.isLoading && rates.length === 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="m-0 text-xl font-semibold tracking-tight text-slate-900">
            TCMB Döviz Kurları
          </h1>
          <p className="m-0 mt-1 text-sm text-slate-500">
            Günlük veya geçmiş tarihli TCMB kurlarını görüntüleyin ve gerekirse
            manuel kur girin.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Calendar
            value={selectedDate}
            onChange={(e) => setSelectedDate((e.value as Date) ?? null)}
            dateFormat="dd.mm.yy"
            showIcon
            placeholder="Tarih seçin"
          />
          <Button
            type="button"
            icon="pi pi-refresh"
            severity="secondary"
            outlined
            size="small"
            loading={ratesQuery.isFetching}
            onClick={() => void ratesQuery.refetch()}
          />
          {canManage ? (
            <Button
              type="button"
              label="Manuel Kur Girişi"
              icon="pi pi-plus"
              size="small"
              onClick={() => {
                setRateDate(selectedDate ?? new Date());
                setErrors({});
                setDialogOpen(true);
              }}
            />
          ) : null}
        </div>
      </div>

      {ratesQuery.isError && !ratesQuery.data ? (
        <QueryErrorState
          error={ratesQuery.error}
          entityName="Döviz Kurları"
          onRetry={() => void ratesQuery.refetch()}
          retrying={ratesQuery.isFetching}
        />
      ) : (
        <>
      {/* Kur Kartları */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {isInitialLoading
          ? [1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="flex items-center justify-between">
                  <Skeleton width="5.5rem" height="1.35rem" borderRadius="6px" />
                  <Skeleton width="3.5rem" height="1.4rem" borderRadius="999px" />
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3">
                  <div className="space-y-1.5">
                    <Skeleton width="4rem" height="0.7rem" borderRadius="4px" />
                    <Skeleton width="5rem" height="1.25rem" borderRadius="6px" />
                  </div>
                  <div className="space-y-1.5">
                    <Skeleton width="4rem" height="0.7rem" borderRadius="4px" />
                    <Skeleton width="5rem" height="1.25rem" borderRadius="6px" />
                  </div>
                </div>
                <Skeleton
                  width="6.5rem"
                  height="0.65rem"
                  borderRadius="4px"
                  className="mt-3"
                />
              </div>
            ))
          : rates.map((rate) => (
              <div
                key={`${rate.currency}-${rate.rateDate}`}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-lg font-bold text-slate-900">
                    {rate.currency} / TRY
                  </span>
                  <Tag
                    value={rate.source}
                    severity={rate.source === "TCMB" ? "info" : "warning"}
                  />
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-xs">
                  <div>
                    <span className="text-slate-400">Döviz Alış</span>
                    <p className="m-0 mt-0.5 text-base font-semibold text-slate-800 tabular-nums">
                      {formatRate(rate.forexBuying)}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-400">Döviz Satış</span>
                    <p className="m-0 mt-0.5 text-base font-semibold text-blue-700 tabular-nums">
                      {formatRate(rate.forexSelling)}
                    </p>
                  </div>
                </div>
                <p className="m-0 mt-3 text-[10px] text-slate-400">
                  Tarih: {formatDate(rate.rateDate)}
                </p>
              </div>
            ))}
      </div>

      {/* Detay Tablo */}
      <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white">
        {ratesQuery.isFetching && !isInitialLoading ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[2px] overflow-hidden bg-blue-100/70"
          >
            <div className="erp-indeterminate-bar h-full rounded-full bg-blue-500" />
          </div>
        ) : null}

        {isInitialLoading ? (
          <div
            role="status"
            aria-busy="true"
            aria-label="Döviz kurları yükleniyor"
            className="overflow-x-auto"
          >
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="whitespace-nowrap px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Döviz
                  </th>
                  <th className="whitespace-nowrap px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Tarih
                  </th>
                  <th className="whitespace-nowrap px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Döviz Alış
                  </th>
                  <th className="whitespace-nowrap px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Döviz Satış
                  </th>
                  <th className="whitespace-nowrap px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Efektif Alış
                  </th>
                  <th className="whitespace-nowrap px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Efektif Satış
                  </th>
                  <th className="whitespace-nowrap px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Kaynak
                  </th>
                  <th className="whitespace-nowrap px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Güncellenme
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[1, 2, 3, 4].map((row) => (
                  <tr key={row} className="even:bg-slate-50/50">
                    <td className="px-4 py-3">
                      <Skeleton width="3.5rem" height="1rem" borderRadius="6px" />
                    </td>
                    <td className="px-4 py-3">
                      <Skeleton width="5.5rem" height="1rem" borderRadius="6px" />
                    </td>
                    <td className="px-4 py-3">
                      <Skeleton width="4.5rem" height="1rem" borderRadius="6px" className="ml-auto" />
                    </td>
                    <td className="px-4 py-3">
                      <Skeleton width="4.5rem" height="1rem" borderRadius="6px" className="ml-auto" />
                    </td>
                    <td className="px-4 py-3">
                      <Skeleton width="4.5rem" height="1rem" borderRadius="6px" className="ml-auto" />
                    </td>
                    <td className="px-4 py-3">
                      <Skeleton width="4.5rem" height="1rem" borderRadius="6px" className="ml-auto" />
                    </td>
                    <td className="px-4 py-3">
                      <Skeleton width="3.5rem" height="1.25rem" borderRadius="999px" />
                    </td>
                    <td className="px-4 py-3">
                      <Skeleton width="7.5rem" height="1rem" borderRadius="6px" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <DataTable
            value={rates}
            dataKey="currency"
            size="small"
            stripedRows
            emptyMessage="Seçilen tarihe ait kur kaydı bulunamadı."
            className="erp-datatable"
          >
            <Column field="currency" header="Döviz" />
            <Column
              header="Tarih"
              body={(r: ExchangeRateDto) => formatDate(r.rateDate)}
            />
            <Column
              header="Döviz Alış"
              align="right"
              body={(r: ExchangeRateDto) => (
                <span className="tabular-nums">{formatRate(r.forexBuying)}</span>
              )}
            />
            <Column
              header="Döviz Satış"
              align="right"
              body={(r: ExchangeRateDto) => (
                <span className="font-semibold tabular-nums">
                  {formatRate(r.forexSelling)}
                </span>
              )}
            />
            <Column
              header="Efektif Alış"
              align="right"
              body={(r: ExchangeRateDto) => (
                <span className="tabular-nums">
                  {formatRate(r.banknoteBuying)}
                </span>
              )}
            />
            <Column
              header="Efektif Satış"
              align="right"
              body={(r: ExchangeRateDto) => (
                <span className="tabular-nums">
                  {formatRate(r.banknoteSelling)}
                </span>
              )}
            />
            <Column
              header="Kaynak"
              body={(r: ExchangeRateDto) => (
                <Tag
                  value={r.source}
                  severity={r.source === "TCMB" ? "info" : "warning"}
                />
              )}
            />
            <Column
              header="Güncellenme"
              body={(r: ExchangeRateDto) => formatDateTime(r.fetchedAt)}
            />
          </DataTable>
        )}
      </div>
        </>
      )}

      <Dialog
        header="Manuel Döviz Kuru Girişi"
        visible={dialogOpen}
        onHide={() => setDialogOpen(false)}
        draggable={false}
        className="w-[92vw] max-w-md"
      >
        <div className="space-y-4 pt-1">
          <FormErrorSummary errors={errors} />
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Para Birimi" htmlFor="mr-cur">
              <Dropdown
                inputId="mr-cur"
                value={currency}
                options={CURRENCY_OPTIONS.filter((c) => c.value !== "TRY")}
                onChange={(e) => setCurrency(e.value as CurrencyType)}
                className="w-full"
              />
            </FormField>
            <FormField
              label="Kur Tarihi"
              htmlFor="mr-date"
              required
              error={errors.rateDate}
            >
              <Calendar
                inputId="mr-date"
                value={rateDate}
                onChange={(e) => setRateDate((e.value as Date) ?? null)}
                dateFormat="dd.mm.yy"
                showIcon
                className="w-full"
              />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField
              label="Döviz Alış"
              htmlFor="mr-fb"
              required
              error={errors.forexBuying}
            >
              <InputNumber
                inputId="mr-fb"
                value={forexBuying}
                onValueChange={(e) => setForexBuying(e.value ?? 0)}
                min={0.0001}
                maxFractionDigits={4}
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </FormField>
            <FormField
              label="Döviz Satış"
              htmlFor="mr-fs"
              required
              error={errors.forexSelling}
            >
              <InputNumber
                inputId="mr-fs"
                value={forexSelling}
                onValueChange={(e) => setForexSelling(e.value ?? 0)}
                min={0.0001}
                maxFractionDigits={4}
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Efektif Alış (Ops.)" htmlFor="mr-bb">
              <InputNumber
                inputId="mr-bb"
                value={banknoteBuying}
                onValueChange={(e) => setBanknoteBuying(e.value ?? null)}
                min={0}
                maxFractionDigits={4}
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </FormField>
            <FormField label="Efektif Satış (Ops.)" htmlFor="mr-bs">
              <InputNumber
                inputId="mr-bs"
                value={banknoteSelling}
                onValueChange={(e) => setBanknoteSelling(e.value ?? null)}
                min={0}
                maxFractionDigits={4}
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </FormField>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <Button
              type="button"
              label="İptal"
              severity="secondary"
              outlined
              size="small"
              onClick={() => setDialogOpen(false)}
            />
            <Button
              type="button"
              label="Kaydet"
              icon="pi pi-check"
              size="small"
              loading={saveMutation.isPending}
              onClick={handleSave}
            />
          </div>
        </div>
      </Dialog>
    </div>
  );
}

export default function ExchangeRatesPage() {
  return (
    <PermissionGate permission={PERMISSIONS.ExportFinanceView} pageLevel>
      <ExchangeRatesContent />
    </PermissionGate>
  );
}

