"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Checkbox } from "primereact/checkbox";
import { Dropdown } from "primereact/dropdown";
import { InputText } from "primereact/inputtext";
import { showGlobalToast } from "@/app/providers";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { ErpDataTable } from "@/components/shared/ErpDataTable";
import type { ErpColumnDef } from "@/components/shared/ErpDataTable";
import { FormErrorSummary } from "@/components/shared/FormErrorSummary";
import { FormField } from "@/components/shared/FormField";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { StatusTag } from "@/components/shared/StatusTag";
import {
  getHrAccountMappings,
  upsertHrAccountMapping,
} from "@/features/hr/finance/api";
import { getHrDepartments } from "@/features/hr/organization/api";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { hrAccountMappingSchema } from "@/lib/hrZod";
import { clearFieldError, validateFieldWithZod, validateWithZod } from "@/lib/zod";
import type { HrAccountingAccountMappingDto } from "@/types/hr";

export function AccountMappingsTab({ canManage }: { canManage: boolean }) {
  const queryClient = useQueryClient();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [form, setForm] = useState({
    countryCode: "TR",
    mappingKey: "GROSS_WAGES",
    departmentId: null as string | null,
    accountCode: "",
    accountName: "",
    isActive: true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const updateField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    const next = { ...form, [key]: value };
    setForm(next);
    if (errors[key] || errors._form) {
      const msg = validateFieldWithZod(hrAccountMappingSchema, next, key);
      setErrors((prev) => {
        const cleaned = clearFieldError(prev, key);
        return msg ? { ...cleaned, [key]: msg } : cleaned;
      });
    }
  };

  const departmentsQuery = useQuery({
    queryKey: ["hr", "departments", { branchFilter: null }],
    queryFn: () => getHrDepartments(),
    enabled: drawerOpen,
  });

  const mappingsQuery = useQuery({
    queryKey: ["hr", "finance", "account-mappings"],
    queryFn: () => getHrAccountMappings("TR"),
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      upsertHrAccountMapping({
        countryCode: form.countryCode.trim().toUpperCase(),
        mappingKey: form.mappingKey.trim().toUpperCase(),
        departmentId: form.departmentId || null,
        accountCode: form.accountCode.trim(),
        accountName: form.accountName.trim(),
        isActive: form.isActive,
      }),
    onSuccess: () => {
      setDrawerOpen(false);
      void queryClient.invalidateQueries({
        queryKey: ["hr", "finance", "account-mappings"],
      });
      showGlobalToast({
        severity: "success",
        summary: "Eşleştirme Kaydedildi",
        detail: "Muhasebe hesap kodu eşleştirmesi güncellendi.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const columns: ErpColumnDef<HrAccountingAccountMappingDto>[] = [
    { field: "countryCode", header: "Ülke", align: "center", width: "6rem" },
    { field: "mappingKey", header: "Eşleştirme Anahtarı", width: "13rem" },
    { field: "departmentName", header: "Departman" },
    { field: "accountCode", header: "Hesap Kodu", width: "9rem" },
    { field: "accountName", header: "Hesap Adı" },
    {
      field: "isActive",
      header: "Durum",
      align: "center",
      body: (r) => <StatusTag status={r.isActive ? "active" : "passive"} />,
    },
  ];

  if (mappingsQuery.isError) {
    return (
      <QueryErrorState
        error={mappingsQuery.error}
        entityName="Hesap Eşleştirmeleri"
        onRetry={() => void mappingsQuery.refetch()}
      />
    );
  }

  return (
    <>
      <ErpDataTable
        data={mappingsQuery.data ?? []}
        columns={columns}
        dataKey="id"
        loading={mappingsQuery.isLoading}
        exportFilename="ik-hesap-eslestirmeleri"
        headerActions={
          canManage ? (
            <Button
              type="button"
              label="Eşleştirme Ekle / Güncelle"
              icon="pi pi-plus"
              size="small"
              onClick={() => {
                setErrors({});
                setDrawerOpen(true);
              }}
            />
          ) : null
        }
      />

      <DetailDrawer
        visible={drawerOpen}
        onHide={() => setDrawerOpen(false)}
        title="Muhasebe Hesap Eşleştirmesi"
        saving={saveMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrAccountMappingSchema, form);
          if (!check.success) {
            setErrors(check.fieldErrors);
            return;
          }
          setErrors({});
          saveMutation.mutate();
        }}
      >
        <FormErrorSummary errors={errors} />
        <div className="space-y-4">
          <FormField
            label="Ülke Kodu"
            required
            error={errors.countryCode}
            hint="2 harfli ISO kodu (örn: TR)."
          >
            <InputText
              value={form.countryCode}
              maxLength={2}
              onChange={(e) => updateField("countryCode", e.target.value)}
              className="w-full uppercase"
            />
          </FormField>
          <FormField label="Anahtar (örn: GROSS_WAGES)" required error={errors.mappingKey}>
            <InputText
              value={form.mappingKey}
              onChange={(e) => updateField("mappingKey", e.target.value)}
              className="w-full uppercase"
            />
          </FormField>
          <FormField label="Departman (Opsiyonel)">
            <Dropdown
              value={form.departmentId}
              options={(departmentsQuery.data ?? []).map((d) => ({
                label: d.name,
                value: d.id,
              }))}
              onChange={(e) =>
                setForm((p) => ({ ...p, departmentId: e.value ?? null }))
              }
              showClear
              placeholder="Genel (tüm departmanlar)"
              className="w-full"
            />
          </FormField>
          <FormField label="Hesap Kodu (örn: 770.01)" required error={errors.accountCode}>
            <InputText
              value={form.accountCode}
              onChange={(e) => updateField("accountCode", e.target.value)}
              className="w-full font-mono"
            />
          </FormField>
          <FormField label="Hesap Adı" required error={errors.accountName}>
            <InputText
              value={form.accountName}
              onChange={(e) => updateField("accountName", e.target.value)}
              className="w-full"
            />
          </FormField>
          <div className="flex items-center gap-2">
            <Checkbox
              inputId="map-act"
              checked={form.isActive}
              onChange={(e) =>
                setForm((p) => ({ ...p, isActive: Boolean(e.checked) }))
              }
            />
            <label htmlFor="map-act" className="text-sm">Aktif</label>
          </div>
        </div>
      </DetailDrawer>
    </>
  );
}

