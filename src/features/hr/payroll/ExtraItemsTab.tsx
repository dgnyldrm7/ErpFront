"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Checkbox } from "primereact/checkbox";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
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
  createHrPayrollExtraItem,
  getHrPayrollExtraItems,
} from "@/features/hr/payroll/api";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { formatCurrency } from "@/lib/formatters";
import {
  EXTRA_ITEM_TYPE_LABELS,
  EXTRA_ITEM_TYPE_OPTIONS,
  TR_MONTH_OPTIONS,
} from "@/lib/hrConstants";
import { hrExtraItemSchema } from "@/lib/hrZod";
import { validateWithZod } from "@/lib/zod";
import type {
  HrPayrollExtraItemDto,
  PayrollExtraItemType,
} from "@/types/hr";

export function ExtraItemsTab({ canCalculate }: { canCalculate: boolean }) {
  const queryClient = useQueryClient();
  const [year, setYear] = useState(2026);
  const [month, setMonth] = useState<number | null>(1);
  const [employeeFilter, setEmployeeFilter] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    employeeId: "",
    year: 2026,
    month: 1,
    itemType: "PerformancePremium" as PayrollExtraItemType,
    description: "",
    amount: 0,
    isTaxable: true,
    isSgkSubject: true,
  });

  const employeesQuery = useQuery({
    queryKey: ["hr", "employees", "dropdown"],
    queryFn: () => getHrEmployees({ pageNumber: 1, pageSize: 200 }),
  });

  const itemsQuery = useQuery({
    queryKey: ["hr", "payroll", "extra-items", { year, month, employeeFilter }],
    queryFn: () =>
      getHrPayrollExtraItems({
        year,
        month: month ?? undefined,
        employeeId: employeeFilter ?? undefined,
      }),
  });

  const createMutation = useMutation({
    mutationFn: () => createHrPayrollExtraItem(form),
    onSuccess: () => {
      setCreateOpen(false);
      void queryClient.invalidateQueries({
        queryKey: ["hr", "payroll", "extra-items"],
      });
      showGlobalToast({
        severity: "success",
        summary: "Ek Ödeme Eklendi",
        detail: "Ek ödeme kalemi bordroya eklendi.",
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

  const columns: ErpColumnDef<HrPayrollExtraItemDto>[] = [
    { field: "employeeFullName", header: "Personel", width: "13rem" },
    {
      field: "itemType",
      header: "Tür",
      body: (r) => EXTRA_ITEM_TYPE_LABELS[r.itemType],
    },
    { field: "description", header: "Açıklama" },
    {
      field: "amount",
      header: "Tutar",
      align: "right",
      body: (r) => formatCurrency(r.amount, "TRY"),
    },
    {
      field: "isTaxable",
      header: "Vergiye Tabi",
      align: "center",
      body: (r) => (
        <Tag
          value={r.isTaxable ? "Evet" : "Hayır"}
          severity={r.isTaxable ? "warning" : "secondary"}
        />
      ),
    },
    {
      field: "isSgkSubject",
      header: "SGK Tabi",
      align: "center",
      body: (r) => (
        <Tag
          value={r.isSgkSubject ? "Evet" : "Hayır"}
          severity={r.isSgkSubject ? "info" : "secondary"}
        />
      ),
    },
  ];

  if (itemsQuery.isError) {
    return (
      <QueryErrorState
        error={itemsQuery.error}
        entityName="Ek Ödemeler"
        onRetry={() => void itemsQuery.refetch()}
      />
    );
  }

  return (
    <>
      <ErpDataTable
        data={itemsQuery.data ?? []}
        columns={columns}
        dataKey="id"
        loading={itemsQuery.isLoading}
        exportFilename={`ik-ek-odemeler-${year}`}
        filterBar={
          <>
            <InputNumber
              value={year}
              onValueChange={(e) => setYear(e.value ?? 2026)}
              useGrouping={false}
              className="w-24"
            />
            <Dropdown
              value={month}
              options={TR_MONTH_OPTIONS}
              onChange={(e) => setMonth(e.value ?? null)}
              placeholder="Tüm Aylar"
              showClear
              className="w-36"
            />
            <Dropdown
              value={employeeFilter}
              options={empOptions}
              onChange={(e) => setEmployeeFilter(e.value ?? null)}
              placeholder="Personel"
              filter
              showClear
              className="w-56"
            />
          </>
        }
        headerActions={
          canCalculate ? (
            <Button
              type="button"
              label="Ek Ödeme Ekle"
              icon="pi pi-plus"
              size="small"
              onClick={() => {
                setErrors({});
                setForm((p) => ({
                  ...p,
                  year,
                  month: month ?? 1,
                }));
                setCreateOpen(true);
              }}
            />
          ) : null
        }
      />

      <DetailDrawer
        visible={createOpen}
        onHide={() => setCreateOpen(false)}
        title="Yeni Ek Ödeme / Prim"
        saving={createMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrExtraItemSchema, form);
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
          <FormField label="Yıl">
            <InputNumber
              value={form.year}
              onValueChange={(e) =>
                setForm((p) => ({ ...p, year: e.value ?? 2026 }))
              }
              useGrouping={false}
              className="w-full"
            />
          </FormField>
          <FormField label="Ay">
            <Dropdown
              value={form.month}
              options={TR_MONTH_OPTIONS}
              onChange={(e) => setForm((p) => ({ ...p, month: e.value }))}
              className="w-full"
            />
          </FormField>
          <FormField label="Kalem Türü">
            <Dropdown
              value={form.itemType}
              options={EXTRA_ITEM_TYPE_OPTIONS}
              onChange={(e) => setForm((p) => ({ ...p, itemType: e.value }))}
              className="w-full"
            />
          </FormField>
          <FormField label="Tutar (₺)" required error={errors.amount}>
            <InputNumber
              value={form.amount}
              onValueChange={(e) =>
                setForm((p) => ({ ...p, amount: e.value ?? 0 }))
              }
              minFractionDigits={2}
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
          <div className="flex items-center gap-6 sm:col-span-2">
            <div className="flex items-center gap-2">
              <Checkbox
                inputId="ex-tax"
                checked={form.isTaxable}
                onChange={(e) =>
                  setForm((p) => ({ ...p, isTaxable: Boolean(e.checked) }))
                }
              />
              <label htmlFor="ex-tax" className="text-sm">Vergiye tabi</label>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                inputId="ex-sgk"
                checked={form.isSgkSubject}
                onChange={(e) =>
                  setForm((p) => ({ ...p, isSgkSubject: Boolean(e.checked) }))
                }
              />
              <label htmlFor="ex-sgk" className="text-sm">SGK&apos;ya tabi</label>
            </div>
          </div>
        </div>
      </DetailDrawer>
    </>
  );
}

