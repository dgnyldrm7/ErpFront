"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { confirmDialog } from "primereact/confirmdialog";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputTextarea } from "primereact/inputtextarea";
import { Tag } from "primereact/tag";
import { showGlobalToast } from "@/app/providers";
import {
  HrLedgerRow,
  HrPill,
  HrSpotlightCard,
} from "@/components/hr/HrUiPrimitives";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { ErpDataTable } from "@/components/shared/ErpDataTable";
import type { ErpColumnDef } from "@/components/shared/ErpDataTable";
import { FormErrorSummary } from "@/components/shared/FormErrorSummary";
import { FormField } from "@/components/shared/FormField";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { getHrBranches } from "@/features/hr/organization/api";
import {
  approveHrPayrollPeriod,
  calculateHrPayrollPeriod,
  createHrPayrollPeriod,
  downloadHrPayrollSummaryExcel,
  downloadHrPayslipPdf,
  getHrPayrollParameters,
  getHrPayrollPeriodById,
  getHrPayrollPeriods,
} from "@/features/hr/payroll/api";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { formatCurrency, formatPercent } from "@/lib/formatters";
import {
  PAYROLL_LINE_CATEGORY_META,
  PAYROLL_PERIOD_STATUS_META,
  TR_MONTH_OPTIONS,
} from "@/lib/hrConstants";
import { hrPayrollPeriodSchema } from "@/lib/hrZod";
import { clearFieldError, validateWithZod } from "@/lib/zod";
import type {
  HrPayrollApprovalResultDto,
  HrPayrollPeriodSummaryDto,
  HrPayrollRecordDto,
} from "@/types/hr";

export function PayrollPeriodsTab({
  canCalculate,
  canApprove,
}: {
  canCalculate: boolean;
  canApprove: boolean;
}) {
  const queryClient = useQueryClient();
  const [year, setYear] = useState(2026);
  const [branchId, setBranchId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [detailPeriodId, setDetailPeriodId] = useState<string | null>(null);
  const [selectedRecord, setSelectedRecord] =
    useState<HrPayrollRecordDto | null>(null);
  const [approvalResult, setApprovalResult] =
    useState<HrPayrollApprovalResultDto | null>(null);

  const [form, setForm] = useState({
    countryCode: "TR",
    year: 2026,
    month: 1,
    branchId: null as string | null,
    parameterSetId: null as string | null,
    notes: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const branchesQuery = useQuery({
    queryKey: ["hr", "branches", { includeInactive: false }],
    queryFn: () => getHrBranches(false),
  });

  const paramsQuery = useQuery({
    queryKey: ["hr", "payroll", "parameters", form.countryCode, form.year],
    queryFn: () =>
      getHrPayrollParameters({
        countryCode: form.countryCode,
        year: form.year,
      }),
    enabled: createOpen,
  });

  const periodsQuery = useQuery({
    queryKey: ["hr", "payroll", "periods", { year, branchId }],
    queryFn: () =>
      getHrPayrollPeriods({ year, branchId: branchId ?? undefined }),
  });

  const detailQuery = useQuery({
    queryKey: ["hr", "payroll", "period-detail", detailPeriodId],
    queryFn: () => getHrPayrollPeriodById(detailPeriodId!),
    enabled: Boolean(detailPeriodId),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createHrPayrollPeriod({
        ...form,
        notes: form.notes.trim() || null,
      }),
    onSuccess: (created) => {
      setCreateOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["hr", "payroll", "periods"] });
      showGlobalToast({
        severity: "success",
        summary: "Dönem Oluşturuldu",
        detail: `${created.periodCode} taslak bordro dönemi oluşturuldu.`,
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const calcMutation = useMutation({
    mutationFn: calculateHrPayrollPeriod,
    onSuccess: (detail) => {
      void queryClient.invalidateQueries({ queryKey: ["hr", "payroll"] });
      setDetailPeriodId(detail.period.id);
      showGlobalToast({
        severity: "success",
        summary: "Bordro Hesaplandı",
        detail: `${detail.period.periodCode} için ${detail.records.length} personel bordrosu hesaplandı.`,
        life: 3000,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const approveMutation = useMutation({
    mutationFn: approveHrPayrollPeriod,
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ["hr", "payroll"] });
      void queryClient.invalidateQueries({ queryKey: ["hr", "finance"] });
      void queryClient.invalidateQueries({ queryKey: ["hr", "timesheets"] });
      setApprovalResult(res);
      showGlobalToast({
        severity: "success",
        summary: "Bordro Onaylandı",
        detail: "Yevmiye fişi, şube giderleri ve IBAN ödeme listesi oluşturuldu.",
        life: 3500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const handleDownloadSummary = async (period: HrPayrollPeriodSummaryDto) => {
    try {
      await downloadHrPayrollSummaryExcel(
        period.id,
        `BordroOzeti_${period.periodCode}.xlsx`,
      );
    } catch (err) {
      showApiErrorToast(err);
    }
  };

  const handleDownloadPayslip = async (
    periodCode: string,
    record: HrPayrollRecordDto,
  ) => {
    try {
      await downloadHrPayslipPdf(
        record.id,
        `Bordro_${periodCode}_${record.employeeNumber}.pdf`,
      );
    } catch (err) {
      showApiErrorToast(err);
    }
  };

  const columns: ErpColumnDef<HrPayrollPeriodSummaryDto>[] = [
    { field: "periodCode", header: "Dönem Kodu", width: "9rem" },
    {
      field: "month",
      header: "Ay / Yıl",
      body: (r) =>
        `${TR_MONTH_OPTIONS.find((m) => m.value === r.month)?.label ?? r.month} ${r.year}`,
    },
    { field: "employeeCount", header: "Personel", align: "right" },
    {
      field: "totalGrossEarnings",
      header: "Brüt Toplam",
      align: "right",
      body: (r) => (
        <span className="tabular-nums">
          {formatCurrency(r.totalGrossEarnings, "TRY")}
        </span>
      ),
    },
    {
      field: "totalDeductions",
      header: "Kesintiler",
      align: "right",
      body: (r) => (
        <span className="tabular-nums">
          {formatCurrency(r.totalDeductions, "TRY")}
        </span>
      ),
    },
    {
      field: "totalNetPayable",
      header: "Net Ödenecek",
      align: "right",
      body: (r) => (
        <span className="font-semibold text-emerald-700 tabular-nums">
          {formatCurrency(r.totalNetPayable, "TRY")}
        </span>
      ),
    },
    {
      field: "totalEmployerCost",
      header: "İşveren Maliyeti",
      align: "right",
      body: (r) => (
        <span className="font-semibold text-blue-700 tabular-nums">
          {formatCurrency(r.totalEmployerCost, "TRY")}
        </span>
      ),
    },
    {
      field: "status",
      header: "Durum",
      align: "center",
      body: (r) => (
        <Tag
          value={PAYROLL_PERIOD_STATUS_META[r.status].label}
          severity={PAYROLL_PERIOD_STATUS_META[r.status].severity}
        />
      ),
    },
  ];

  const recordColumns: ErpColumnDef<HrPayrollRecordDto>[] = [
    { field: "employeeNumber", header: "Sicil", width: "6.5rem" },
    { field: "employeeFullName", header: "Personel", width: "12rem" },
    { field: "sgkWorkedDays", header: "SGK Gün", align: "right" },
    {
      field: "totalGrossEarnings",
      header: "Brüt",
      align: "right",
      body: (r) => formatCurrency(r.totalGrossEarnings, "TRY"),
    },
    {
      field: "appliedTaxBracketRate",
      header: "Vergi Dilimi",
      align: "center",
      body: (r) => formatPercent(r.appliedTaxBracketRate * 100, 0),
    },
    {
      field: "totalDeductions",
      header: "Kesinti",
      align: "right",
      body: (r) => formatCurrency(r.totalDeductions, "TRY"),
    },
    {
      field: "netPayable",
      header: "Net",
      align: "right",
      body: (r) => (
        <span className="font-semibold text-emerald-700">
          {formatCurrency(r.netPayable, "TRY")}
        </span>
      ),
    },
    {
      field: "employerCost",
      header: "İşveren Maliyeti",
      align: "right",
      body: (r) => formatCurrency(r.employerCost, "TRY"),
    },
  ];

  if (periodsQuery.isError) {
    return (
      <QueryErrorState
        error={periodsQuery.error}
        entityName="Bordro Dönemleri"
        onRetry={() => void periodsQuery.refetch()}
      />
    );
  }

  return (
    <>
      <ErpDataTable
        data={periodsQuery.data ?? []}
        columns={columns}
        dataKey="id"
        loading={periodsQuery.isLoading}
        exportFilename={`ik-bordro-donemleri-${year}`}
        filterBar={
          <>
            <InputNumber
              value={year}
              onValueChange={(e) => setYear(e.value ?? 2026)}
              useGrouping={false}
              min={2020}
              max={2100}
              className="w-24"
            />
            <Dropdown
              value={branchId}
              options={(branchesQuery.data ?? []).map((b) => ({
                label: b.name,
                value: b.id,
              }))}
              onChange={(e) => setBranchId(e.value ?? null)}
              placeholder="Şube"
              showClear
              className="w-48"
            />
          </>
        }
        headerActions={
          canCalculate ? (
            <Button
              type="button"
              label="Yeni Bordro Dönemi"
              icon="pi pi-plus"
              size="small"
              onClick={() => setCreateOpen(true)}
            />
          ) : null
        }
        rowActions={(row) => (
          <>
            <Button
              type="button"
              icon="pi pi-eye"
              tooltip="Detay"
              text
              rounded
              size="small"
              onClick={() => setDetailPeriodId(row.id)}
            />
            {canCalculate &&
            (row.status === "Draft" || row.status === "Calculated") ? (
              <Button
                type="button"
                icon="pi pi-calculator"
                tooltip="Hesapla"
                text
                rounded
                size="small"
                loading={calcMutation.isPending}
                onClick={() => calcMutation.mutate(row.id)}
              />
            ) : null}
            {canApprove && row.status === "Calculated" ? (
              <Button
                type="button"
                icon="pi pi-check-circle"
                tooltip="Onayla (Yevmiye + Ödeme Listesi)"
                severity="success"
                text
                rounded
                size="small"
                loading={approveMutation.isPending}
                onClick={() =>
                  confirmDialog({
                    header: "Bordro Dönemini Onayla",
                    message: `${row.periodCode} bordrosu onaylandığında puantajlar kilitlenecek, kesinti taksitleri düşülecek, muhasebe yevmiye fişi ve IBAN ödeme listesi oluşturulacaktır. Onaylıyor musunuz?`,
                    acceptLabel: "Onayla",
                    rejectLabel: "Vazgeç",
                    accept: () => approveMutation.mutate(row.id),
                  })
                }
              />
            ) : null}
            <Button
              type="button"
              icon="pi pi-file-excel"
              tooltip="Excel Özeti İndir"
              severity="success"
              text
              rounded
              size="small"
              onClick={() => void handleDownloadSummary(row)}
            />
          </>
        )}
      />

      {/* Yeni Dönem */}
      <DetailDrawer
        visible={createOpen}
        onHide={() => setCreateOpen(false)}
        title="Yeni Bordro Dönemi"
        saving={createMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrPayrollPeriodSchema, form);
          if (!check.success) {
            setErrors(check.fieldErrors);
            return;
          }
          setErrors({});
          createMutation.mutate();
        }}
      >
        <FormErrorSummary errors={errors} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Yıl" required error={errors.year}>
            <InputNumber
              value={form.year}
              onValueChange={(e) => {
                setForm((p) => ({ ...p, year: e.value ?? 0 }));
                setErrors((p) => clearFieldError(p, "year"));
              }}
              useGrouping={false}
              className="w-full"
            />
          </FormField>
          <FormField label="Ay" required error={errors.month}>
            <Dropdown
              value={form.month}
              options={TR_MONTH_OPTIONS}
              onChange={(e) => {
                setForm((p) => ({ ...p, month: e.value }));
                setErrors((p) => clearFieldError(p, "month"));
              }}
              className="w-full"
            />
          </FormField>
          <FormField label="Şube (Opsiyonel)" className="sm:col-span-2">
            <Dropdown
              value={form.branchId}
              options={(branchesQuery.data ?? []).map((b) => ({
                label: b.name,
                value: b.id,
              }))}
              onChange={(e) =>
                setForm((p) => ({ ...p, branchId: e.value ?? null }))
              }
              showClear
              placeholder="Tüm şubeler"
              className="w-full"
            />
          </FormField>
          <FormField label="Parametre Seti (Opsiyonel)" className="sm:col-span-2">
            <Dropdown
              value={form.parameterSetId}
              options={(paramsQuery.data ?? []).map((ps) => ({
                label: ps.name,
                value: ps.id,
              }))}
              onChange={(e) =>
                setForm((p) => ({ ...p, parameterSetId: e.value ?? null }))
              }
              showClear
              placeholder="Varsayılan set"
              className="w-full"
            />
          </FormField>
          <FormField label="Notlar" className="sm:col-span-2">
            <InputTextarea
              value={form.notes}
              onChange={(e) =>
                setForm((p) => ({ ...p, notes: e.target.value }))
              }
              rows={2}
              className="w-full"
            />
          </FormField>
        </div>
      </DetailDrawer>

      {/* Dönem Detayı & Personel Pusulaları */}
      <DetailDrawer
        visible={Boolean(detailPeriodId)}
        onHide={() => {
          setDetailPeriodId(null);
          setSelectedRecord(null);
        }}
        title={
          detailQuery.data
            ? `Bordro Dönemi — ${detailQuery.data.period.periodCode}`
            : "Bordro Detayı"
        }
        subtitle={
          detailQuery.data
            ? `${detailQuery.data.period.employeeCount} personel · Net: ${formatCurrency(detailQuery.data.period.totalNetPayable, "TRY")} · İşveren Maliyeti: ${formatCurrency(detailQuery.data.period.totalEmployerCost, "TRY")}`
            : undefined
        }
        widthClassName="w-full sm:w-[980px]"
        footerExtra={
          detailQuery.data ? (
            <Button
              type="button"
              label="Excel Özeti İndir"
              icon="pi pi-file-excel"
              severity="success"
              outlined
              size="small"
              onClick={() =>
                void handleDownloadSummary(detailQuery.data!.period)
              }
            />
          ) : null
        }
      >
        <div className="space-y-4">
          <ErpDataTable
            data={detailQuery.data?.records ?? []}
            columns={recordColumns}
            dataKey="id"
            loading={detailQuery.isLoading}
            enableExport={false}
            enableColumnFilter={false}
            onRowClick={(r) => setSelectedRecord(r)}
            rowActions={(r) => (
              <>
                <Button
                  type="button"
                  icon="pi pi-list"
                  tooltip="Satır Kırılımı"
                  text
                  rounded
                  size="small"
                  onClick={() => setSelectedRecord(r)}
                />
                <Button
                  type="button"
                  icon="pi pi-file-pdf"
                  tooltip="PDF Pusula İndir"
                  severity="danger"
                  text
                  rounded
                  size="small"
                  onClick={() =>
                    void handleDownloadPayslip(
                      detailQuery.data!.period.periodCode,
                      r,
                    )
                  }
                />
              </>
            )}
          />

          {selectedRecord ? (
            <HrSpotlightCard
              icon="pi pi-file"
              title={`Bordro kaydı · ${selectedRecord.employeeFullName} · ${detailQuery.data ? TR_MONTH_OPTIONS.find((m) => m.value === detailQuery.data!.period.month)?.label ?? "" : ""}`}
              headerRight={
                <Button
                  type="button"
                  label="PDF Pusula İndir"
                  icon="pi pi-file-pdf"
                  severity="danger"
                  size="small"
                  onClick={() =>
                    void handleDownloadPayslip(
                      detailQuery.data!.period.periodCode,
                      selectedRecord,
                    )
                  }
                />
              }
            >
              {/* Vergi Dilimi Görsel Şeridi (Referans 5) */}
              <div className="mb-4 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-600">
                    2026 Gelir Vergisi Dilimi
                  </span>
                  <HrPill tone="violet" size="xs">
                    {formatPercent(
                      selectedRecord.appliedTaxBracketRate * 100,
                      0,
                    )}
                  </HrPill>
                </div>
                <div className="flex h-14 items-end gap-1.5">
                  {[0.15, 0.2, 0.27, 0.35, 0.4].map((rate, idx) => {
                    const isHit =
                      Math.abs(selectedRecord.appliedTaxBracketRate - rate) <
                      0.01;
                    const isPassed = selectedRecord.appliedTaxBracketRate > rate;
                    return (
                      <div
                        key={rate}
                        className="flex h-full flex-1 flex-col items-center justify-end gap-1"
                      >
                        <div
                          className={`w-full rounded-t-md transition-all ${
                            isHit
                              ? "bg-violet-600"
                              : isPassed
                                ? "bg-violet-200"
                                : "bg-slate-200/70"
                          }`}
                          style={{ height: `${34 + idx * 14}%` }}
                        />
                        <span
                          className={`text-[10px] ${
                            isHit
                              ? "font-bold text-violet-700"
                              : "text-slate-400"
                          }`}
                        >
                          %{Math.round(rate * 100)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <div>
                  <HrLedgerRow
                    label="Brüt kazanç"
                    value={formatCurrency(selectedRecord.totalGrossEarnings, "TRY")}
                  />
                  <HrLedgerRow
                    label="SGK + İşsizlik (İşçi)"
                    emphasis="muted"
                    value={`−${formatCurrency(selectedRecord.employeeSgkAndUnemployment, "TRY")}`}
                  />
                  <HrLedgerRow
                    label="Net Gelir Vergisi"
                    badge={
                      <HrPill tone="violet" size="xs">
                        {formatPercent(
                          selectedRecord.appliedTaxBracketRate * 100,
                          0,
                        )}
                      </HrPill>
                    }
                    value={`−${formatCurrency(selectedRecord.netIncomeTax, "TRY")}`}
                  />
                  <HrLedgerRow
                    label="Net Damga Vergisi"
                    value={`−${formatCurrency(selectedRecord.netStampTax, "TRY")}`}
                  />
                  <HrLedgerRow
                    label="Kesintiler"
                    value={`−${formatCurrency(selectedRecord.totalDeductions, "TRY")}`}
                  />
                  <HrLedgerRow
                    label="Net ödenecek"
                    emphasis="total"
                    dashed={false}
                    value={formatCurrency(selectedRecord.netPayable, "TRY")}
                  />
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                        <th className="px-3 py-2">Kategori</th>
                        <th className="px-3 py-2">Açıklama</th>
                        <th className="px-3 py-2 text-right">Tutar</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedRecord.lineItems.map((li) => (
                        <tr key={`${li.sortOrder}-${li.code}`}>
                          <td className="px-3 py-1.5">
                            <Tag
                              value={
                                PAYROLL_LINE_CATEGORY_META[li.category].label
                              }
                              severity={
                                PAYROLL_LINE_CATEGORY_META[li.category].severity
                              }
                              className="text-[10px]"
                            />
                          </td>
                          <td className="px-3 py-1.5 text-slate-800">
                            {li.description}
                          </td>
                          <td className="px-3 py-1.5 text-right font-semibold tabular-nums">
                            {formatCurrency(li.amount, "TRY")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </HrSpotlightCard>
          ) : null}
        </div>
      </DetailDrawer>

      {/* Atomik Onay Sonucu */}
      <DetailDrawer
        visible={Boolean(approvalResult)}
        onHide={() => setApprovalResult(null)}
        title="Bordro Onay Özeti"
        subtitle={approvalResult?.period.periodCode}
        widthClassName="w-full sm:w-[760px]"
      >
        {approvalResult ? (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-blue-200 bg-blue-50 p-3">
                <span className="block text-xs text-blue-700">
                  Yevmiye Fişi
                </span>
                <span className="font-mono font-semibold text-blue-950">
                  {approvalResult.journalEntry.entryNumber}
                </span>
                <div className="mt-1 text-xs text-blue-800">
                  Borç = Alacak:{" "}
                  {formatCurrency(approvalResult.journalEntry.totalDebit, "TRY")}
                </div>
              </div>
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                <span className="block text-xs text-emerald-700">
                  Ödeme Listesi
                </span>
                <span className="font-mono font-semibold text-emerald-950">
                  {approvalResult.paymentBatch.batchNumber}
                </span>
                <div className="mt-1 text-xs text-emerald-800">
                  {approvalResult.paymentBatch.employeeCount} kişi ·{" "}
                  {formatCurrency(approvalResult.paymentBatch.totalAmount, "TRY")}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <span className="block text-xs text-slate-600">
                  Şube Gider Kayıtları
                </span>
                <span className="text-lg font-semibold text-slate-900">
                  {approvalResult.branchExpenses.length} kayıt
                </span>
              </div>
            </div>
          </div>
        ) : null}
      </DetailDrawer>
    </>
  );
}

