"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { Tag } from "primereact/tag";
import { showGlobalToast } from "@/app/providers";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { ErpDataTable } from "@/components/shared/ErpDataTable";
import type { ErpColumnDef } from "@/components/shared/ErpDataTable";
import { FormErrorSummary } from "@/components/shared/FormErrorSummary";
import { FormField } from "@/components/shared/FormField";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { getHrEmployees } from "@/features/hr/employees/api";
import {
  createHrDeduction,
  getHrDeductions,
} from "@/features/hr/payroll/api";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { formatCurrency, formatPercent } from "@/lib/formatters";
import {
  DEDUCTION_INSTALLMENT_META,
  DEDUCTION_STATUS_META,
  DEDUCTION_STATUS_OPTIONS,
  DEDUCTION_TYPE_LABELS,
  DEDUCTION_TYPE_OPTIONS,
  TR_MONTH_OPTIONS,
} from "@/lib/hrConstants";
import { hrDeductionSchema } from "@/lib/hrZod";
import { validateWithZod } from "@/lib/zod";
import type {
  DeductionStatus,
  DeductionType,
  HrEmployeeDeductionDto,
} from "@/types/hr";

export function DeductionsTab({ canManage }: { canManage: boolean }) {
  const queryClient = useQueryClient();
  const [employeeFilter, setEmployeeFilter] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<DeductionStatus | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<HrEmployeeDeductionDto | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    employeeId: "",
    deductionType: "SalaryAdvance" as DeductionType,
    referenceNumber: "",
    description: "",
    sourceModule: "HR",
    totalAmount: 10000,
    installmentCount: 2,
    installmentAmount: 5000,
    priorityOrder: 1,
    legalMaxNetRatio: null as number | null,
    startYear: 2026,
    startMonth: 1,
  });

  const employeesQuery = useQuery({
    queryKey: ["hr", "employees", "dropdown"],
    queryFn: () => getHrEmployees({ pageNumber: 1, pageSize: 200 }),
  });

  const deductionsQuery = useQuery({
    queryKey: ["hr", "payroll", "deductions", { employeeFilter, statusFilter }],
    queryFn: () =>
      getHrDeductions({
        employeeId: employeeFilter ?? undefined,
        status: statusFilter ?? undefined,
      }),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createHrDeduction({
        ...form,
        referenceNumber: form.referenceNumber.trim() || null,
        sourceModule: form.sourceModule.trim() || null,
      }),
    onSuccess: () => {
      setCreateOpen(false);
      void queryClient.invalidateQueries({
        queryKey: ["hr", "payroll", "deductions"],
      });
      showGlobalToast({
        severity: "success",
        summary: "Kesinti Oluşturuldu",
        detail: "Kesinti ve taksit planı kaydedildi.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const empOptions = (employeesQuery.data?.items ?? []).map((e) => ({
    label: `${e.employeeNumber} — ${e.fullName}`,
    value: e.id,
  }));

  const columns: ErpColumnDef<HrEmployeeDeductionDto>[] = [
    { field: "employeeFullName", header: "Personel", width: "12rem" },
    {
      field: "deductionType",
      header: "Tür",
      body: (r) => DEDUCTION_TYPE_LABELS[r.deductionType],
    },
    { field: "description", header: "Açıklama" },
    { field: "priorityOrder", header: "Öncelik", align: "center" },
    {
      field: "totalAmount",
      header: "Toplam",
      align: "right",
      body: (r) => formatCurrency(r.totalAmount, "TRY"),
    },
    {
      field: "remainingAmount",
      header: "Kalan",
      align: "right",
      body: (r) => formatCurrency(r.remainingAmount, "TRY"),
    },
    {
      field: "legalMaxNetRatio",
      header: "Yasal Oran",
      align: "center",
      body: (r) =>
        r.legalMaxNetRatio !== null
          ? formatPercent(r.legalMaxNetRatio * 100, 0)
          : "-",
    },
    {
      field: "status",
      header: "Durum",
      align: "center",
      body: (r) => (
        <Tag
          value={DEDUCTION_STATUS_META[r.status].label}
          severity={DEDUCTION_STATUS_META[r.status].severity}
        />
      ),
    },
  ];

  if (deductionsQuery.isError) {
    return (
      <QueryErrorState
        error={deductionsQuery.error}
        entityName="Kesintiler"
        onRetry={() => void deductionsQuery.refetch()}
      />
    );
  }

  return (
    <>
      <ErpDataTable
        data={deductionsQuery.data ?? []}
        columns={columns}
        dataKey="id"
        loading={deductionsQuery.isLoading}
        exportFilename="ik-kesintiler"
        filterBar={
          <>
            <Dropdown
              value={employeeFilter}
              options={empOptions}
              onChange={(e) => setEmployeeFilter(e.value ?? null)}
              placeholder="Personel"
              filter
              showClear
              className="w-56"
            />
            <Dropdown
              value={statusFilter}
              options={DEDUCTION_STATUS_OPTIONS}
              onChange={(e) => setStatusFilter(e.value ?? null)}
              placeholder="Durum"
              showClear
              className="w-44"
            />
          </>
        }
        headerActions={
          canManage ? (
            <Button
              type="button"
              label="Yeni Kesinti"
              icon="pi pi-plus"
              size="small"
              onClick={() => {
                setErrors({});
                setCreateOpen(true);
              }}
            />
          ) : null
        }
        rowActions={(row) => (
          <Button
            type="button"
            icon="pi pi-list"
            tooltip="Taksit Planı"
            text
            rounded
            size="small"
            onClick={() => setDetail(row)}
          />
        )}
      />

      <DetailDrawer
        visible={createOpen}
        onHide={() => setCreateOpen(false)}
        title="Yeni Personel Kesintisi"
        subtitle="İcra kesintilerinde yasal net oran (örn. 0.25) aşılırsa kalan tutar sonraki döneme ertelenir."
        saving={createMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrDeductionSchema, form);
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
          <FormField
            label="Personel"
            required
            error={errors.employeeId}
            className="sm:col-span-2"
          >
            <Dropdown
              value={form.employeeId}
              options={empOptions}
              onChange={(e) =>
                setForm((p) => ({ ...p, employeeId: e.value ?? "" }))
              }
              filter
              className="w-full"
            />
          </FormField>
          <FormField label="Kesinti Türü">
            <Dropdown
              value={form.deductionType}
              options={DEDUCTION_TYPE_OPTIONS}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  deductionType: e.value,
                  legalMaxNetRatio:
                    e.value === "WageGarnishment" ? 0.25 : p.legalMaxNetRatio,
                }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Referans No">
            <InputText
              value={form.referenceNumber}
              onChange={(e) =>
                setForm((p) => ({ ...p, referenceNumber: e.target.value }))
              }
              placeholder="ICR-2026-44"
              className="w-full"
            />
          </FormField>
          <FormField
            label="Açıklama"
            required
            error={errors.description}
            className="sm:col-span-2"
          >
            <InputTextarea
              value={form.description}
              onChange={(e) =>
                setForm((p) => ({ ...p, description: e.target.value }))
              }
              rows={2}
              className="w-full"
            />
          </FormField>
          <FormField label="Toplam Tutar" required error={errors.totalAmount}>
            <InputNumber
              value={form.totalAmount}
              onValueChange={(e) => {
                const total = e.value ?? 0;
                setForm((p) => ({
                  ...p,
                  totalAmount: total,
                  installmentAmount:
                    p.installmentCount > 0 ? total / p.installmentCount : total,
                }));
              }}
              minFractionDigits={2}
              className="w-full"
            />
          </FormField>
          <FormField
            label="Taksit Sayısı"
            required
            error={errors.installmentCount}
          >
            <InputNumber
              value={form.installmentCount}
              onValueChange={(e) => {
                const count = Math.max(1, e.value ?? 1);
                setForm((p) => ({
                  ...p,
                  installmentCount: count,
                  installmentAmount: p.totalAmount / count,
                }));
              }}
              min={1}
              className="w-full"
            />
          </FormField>
          <FormField
            label="Taksit Tutarı"
            required
            error={errors.installmentAmount}
          >
            <InputNumber
              value={form.installmentAmount}
              onValueChange={(e) =>
                setForm((p) => ({ ...p, installmentAmount: e.value ?? 0 }))
              }
              minFractionDigits={2}
              className="w-full"
            />
          </FormField>
          <FormField label="Öncelik Sırası" error={errors.priorityOrder}>
            <InputNumber
              value={form.priorityOrder}
              onValueChange={(e) =>
                setForm((p) => ({ ...p, priorityOrder: e.value ?? 1 }))
              }
              min={1}
              className="w-full"
            />
          </FormField>
          <FormField label="Yasal Maks. Net Oran (0-1)">
            <InputNumber
              value={form.legalMaxNetRatio}
              onValueChange={(e) =>
                setForm((p) => ({ ...p, legalMaxNetRatio: e.value ?? null }))
              }
              min={0}
              max={1}
              minFractionDigits={2}
              maxFractionDigits={2}
              placeholder="0.25"
              className="w-full"
            />
          </FormField>
          <FormField label="Kaynak Modül">
            <InputText
              value={form.sourceModule}
              onChange={(e) =>
                setForm((p) => ({ ...p, sourceModule: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Başlangıç Yılı">
            <InputNumber
              value={form.startYear}
              onValueChange={(e) =>
                setForm((p) => ({ ...p, startYear: e.value ?? 2026 }))
              }
              useGrouping={false}
              className="w-full"
            />
          </FormField>
          <FormField label="Başlangıç Ayı">
            <Dropdown
              value={form.startMonth}
              options={TR_MONTH_OPTIONS}
              onChange={(e) => setForm((p) => ({ ...p, startMonth: e.value }))}
              className="w-full"
            />
          </FormField>
        </div>
      </DetailDrawer>

      <DetailDrawer
        visible={Boolean(detail)}
        onHide={() => setDetail(null)}
        title="Kesinti Taksit Planı"
        subtitle={detail?.description}
      >
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">Dönem</th>
                <th className="px-3 py-2 text-right">Planlanan</th>
                <th className="px-3 py-2 text-right">Kesilen</th>
                <th className="px-3 py-2 text-center">Durum</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(detail?.installments ?? []).map((inst) => (
                <tr key={inst.id}>
                  <td className="px-3 py-2">{inst.installmentNumber}</td>
                  <td className="px-3 py-2">
                    {inst.year} / {String(inst.month).padStart(2, "0")}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {formatCurrency(inst.plannedAmount, "TRY")}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {formatCurrency(inst.deductedAmount, "TRY")}
                  </td>
                  <td className="px-3 py-2 text-center">
                    <Tag
                      value={DEDUCTION_INSTALLMENT_META[inst.status].label}
                      severity={
                        DEDUCTION_INSTALLMENT_META[inst.status].severity
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DetailDrawer>
    </>
  );
}

