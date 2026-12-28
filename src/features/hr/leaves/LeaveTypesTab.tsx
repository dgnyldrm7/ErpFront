"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Checkbox } from "primereact/checkbox";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { Tag } from "primereact/tag";
import { showGlobalToast } from "@/app/providers";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { ErpDataTable } from "@/components/shared/ErpDataTable";
import type { ErpColumnDef } from "@/components/shared/ErpDataTable";
import { FormErrorSummary } from "@/components/shared/FormErrorSummary";
import { FormField } from "@/components/shared/FormField";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { StatusTag } from "@/components/shared/StatusTag";
import {
  createHrLeaveType,
  getHrLeaveTypes,
} from "@/features/hr/leaves/api";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { LEAVE_RENEWAL_LABELS, LEAVE_RENEWAL_OPTIONS } from "@/lib/hrConstants";
import { hrLeaveTypeSchema } from "@/lib/hrZod";
import { clearFieldError, validateFieldWithZod, validateWithZod } from "@/lib/zod";
import type { HrLeaveTypeDto, LeaveRenewalPolicy } from "@/types/hr";

export function LeaveTypesTab({ canManage }: { canManage: boolean }) {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    code: "",
    name: "",
    isPaid: true,
    isAnnualEntitlementBased: false,
    annualLimitDays: null as number | null,
    renewalPolicy: "CalendarYear" as LeaveRenewalPolicy,
    requiresDocument: false,
    sgkMissingDayCode: "",
    allowCarryOver: false,
    maxCarryOverDays: 0,
    isActive: true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const updateField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    const next = { ...form, [key]: value };
    setForm(next);
    if (errors[key] || errors._form) {
      const msg = validateFieldWithZod(hrLeaveTypeSchema, next, key);
      setErrors((prev) => {
        const cleaned = clearFieldError(prev, key);
        return msg ? { ...cleaned, [key]: msg } : cleaned;
      });
    }
  };

  const typesQuery = useQuery({
    queryKey: ["hr", "leaves", "types"],
    queryFn: getHrLeaveTypes,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createHrLeaveType({
        ...form,
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        sgkMissingDayCode: form.sgkMissingDayCode.trim() || null,
      }),
    onSuccess: () => {
      setCreateOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["hr", "leaves", "types"] });
      showGlobalToast({
        severity: "success",
        summary: "İzin Türü Eklendi",
        detail: "Yeni izin türü kaydedildi.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const columns: ErpColumnDef<HrLeaveTypeDto>[] = [
    { field: "code", header: "Kod", width: "9rem" },
    { field: "name", header: "İzin Türü", width: "14rem" },
    {
      field: "isPaid",
      header: "Ücretli",
      align: "center",
      body: (r) => (
        <Tag
          value={r.isPaid ? "Ücretli" : "Ücretsiz"}
          severity={r.isPaid ? "success" : "warning"}
        />
      ),
    },
    {
      field: "renewalPolicy",
      header: "Yenileme",
      body: (r) => LEAVE_RENEWAL_LABELS[r.renewalPolicy],
    },
    { field: "annualLimitDays", header: "Yıllık Limit", align: "right" },
    {
      field: "requiresDocument",
      header: "Belge",
      align: "center",
      body: (r) => (r.requiresDocument ? "Zorunlu" : "Opsiyonel"),
    },
    {
      field: "isActive",
      header: "Durum",
      align: "center",
      body: (r) => <StatusTag status={r.isActive ? "active" : "passive"} />,
    },
  ];

  if (typesQuery.isError) {
    return (
      <QueryErrorState
        error={typesQuery.error}
        entityName="İzin Türleri"
        onRetry={() => void typesQuery.refetch()}
      />
    );
  }

  return (
    <>
      <ErpDataTable
        data={typesQuery.data ?? []}
        columns={columns}
        dataKey="id"
        loading={typesQuery.isLoading}
        exportFilename="ik-izin-turleri"
        headerActions={
          canManage ? (
            <Button
              type="button"
              label="Yeni İzin Türü"
              icon="pi pi-plus"
              size="small"
              onClick={() => {
                setErrors({});
                setCreateOpen(true);
              }}
            />
          ) : null
        }
      />

      <DetailDrawer
        visible={createOpen}
        onHide={() => setCreateOpen(false)}
        title="Yeni İzin Türü"
        saving={createMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrLeaveTypeSchema, form);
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
            label="Kod"
            required
            error={errors.code}
            hint="En fazla 40 karakter (örn: ANNUAL, REMOTE_DAY)."
          >
            <InputText
              value={form.code}
              onChange={(e) => updateField("code", e.target.value)}
              className="w-full uppercase"
            />
          </FormField>
          <FormField label="Ad" required error={errors.name}>
            <InputText
              value={form.name}
              onChange={(e) => updateField("name", e.target.value)}
              className="w-full"
            />
          </FormField>
          <FormField label="Yenileme Politikası">
            <Dropdown
              value={form.renewalPolicy}
              options={LEAVE_RENEWAL_OPTIONS}
              onChange={(e) =>
                setForm((p) => ({ ...p, renewalPolicy: e.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Yıllık Limit (Gün)" error={errors.annualLimitDays}>
            <InputNumber
              value={form.annualLimitDays}
              onValueChange={(e) =>
                updateField("annualLimitDays", e.value ?? null)
              }
              className="w-full"
            />
          </FormField>
          <FormField label="SGK Eksik Gün Kodu">
            <InputText
              value={form.sgkMissingDayCode}
              onChange={(e) =>
                setForm((p) => ({ ...p, sgkMissingDayCode: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Maks. Devir Günü" error={errors.maxCarryOverDays}>
            <InputNumber
              value={form.maxCarryOverDays}
              onValueChange={(e) => updateField("maxCarryOverDays", e.value ?? 0)}
              className="w-full"
            />
          </FormField>
          <div className="flex flex-wrap gap-4 sm:col-span-2">
            <div className="flex items-center gap-2">
              <Checkbox
                inputId="lt-paid"
                checked={form.isPaid}
                onChange={(e) =>
                  setForm((p) => ({ ...p, isPaid: Boolean(e.checked) }))
                }
              />
              <label htmlFor="lt-paid" className="text-sm">Ücretli</label>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                inputId="lt-doc"
                checked={form.requiresDocument}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    requiresDocument: Boolean(e.checked),
                  }))
                }
              />
              <label htmlFor="lt-doc" className="text-sm">Belge Zorunlu</label>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                inputId="lt-carry"
                checked={form.allowCarryOver}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    allowCarryOver: Boolean(e.checked),
                  }))
                }
              />
              <label htmlFor="lt-carry" className="text-sm">Devre İzinli</label>
            </div>
          </div>
        </div>
      </DetailDrawer>
    </>
  );
}

