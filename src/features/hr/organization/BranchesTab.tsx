"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Checkbox } from "primereact/checkbox";
import { Dropdown } from "primereact/dropdown";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { showGlobalToast } from "@/app/providers";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { ErpDataTable } from "@/components/shared/ErpDataTable";
import type { ErpColumnDef } from "@/components/shared/ErpDataTable";
import { FormErrorSummary } from "@/components/shared/FormErrorSummary";
import { FormField } from "@/components/shared/FormField";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { StatusTag } from "@/components/shared/StatusTag";
import {
  createHrBranch,
  getHrBranches,
  updateHrBranch,
} from "@/features/hr/organization/api";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { SGK_INCENTIVE_LABELS, SGK_INCENTIVE_OPTIONS } from "@/lib/hrConstants";
import { hrBranchSchema } from "@/lib/hrZod";
import { clearFieldError, validateFieldWithZod, validateWithZod } from "@/lib/zod";
import type { HrBranchDto, SgkIncentiveType } from "@/types/hr";

const EMPTY = {
  code: "",
  name: "",
  countryCode: "TR",
  city: "",
  address: "",
  costCenterCode: "",
  defaultIncentiveType: "NonManufacturing2Point" as SgkIncentiveType,
  isActive: true,
};

export function BranchesTab({ canManage }: { canManage: boolean }) {
  const queryClient = useQueryClient();
  const [includeInactive, setIncludeInactive] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<HrBranchDto | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const branchesQuery = useQuery({
    queryKey: ["hr", "branches", { includeInactive }],
    queryFn: () => getHrBranches(includeInactive),
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        name: form.name.trim(),
        countryCode: form.countryCode.trim().toUpperCase(),
        city: form.city.trim() || null,
        address: form.address.trim() || null,
        costCenterCode: form.costCenterCode.trim() || null,
        defaultIncentiveType: form.defaultIncentiveType,
        isActive: form.isActive,
      };
      return editing
        ? updateHrBranch(editing.id, payload)
        : createHrBranch({ code: form.code.trim().toUpperCase(), ...payload });
    },
    onSuccess: () => {
      setDrawerOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["hr", "branches"] });
      showGlobalToast({
        severity: "success",
        summary: editing ? "Şube Güncellendi" : "Şube Eklendi",
        detail: "Şube bilgileri kaydedildi.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const columns: ErpColumnDef<HrBranchDto>[] = [
    { field: "code", header: "Kod", width: "7rem" },
    { field: "name", header: "Şube Adı", width: "14rem" },
    { field: "countryCode", header: "Ülke", align: "center", width: "6rem" },
    { field: "city", header: "Şehir" },
    { field: "costCenterCode", header: "Maliyet Merkezi" },
    {
      field: "defaultIncentiveType",
      header: "Varsayılan SGK Teşvik",
      body: (r) => SGK_INCENTIVE_LABELS[r.defaultIncentiveType],
    },
    {
      field: "isActive",
      header: "Durum",
      align: "center",
      body: (r) => <StatusTag status={r.isActive ? "active" : "passive"} />,
    },
  ];

  if (branchesQuery.isError) {
    return (
      <QueryErrorState
        error={branchesQuery.error}
        entityName="Şubeler"
        onRetry={() => void branchesQuery.refetch()}
      />
    );
  }

  return (
    <>
      <ErpDataTable
        data={branchesQuery.data ?? []}
        columns={columns}
        dataKey="id"
        loading={branchesQuery.isLoading}
        exportFilename="ik-subeler"
        searchPlaceholder="Şube ara..."
        filterBar={
          <div className="flex items-center gap-2">
            <Checkbox
              inputId="inc-inactive-br"
              checked={includeInactive}
              onChange={(e) => setIncludeInactive(Boolean(e.checked))}
            />
            <label htmlFor="inc-inactive-br" className="text-xs text-slate-600">
              Pasif şubeleri göster
            </label>
          </div>
        }
        headerActions={
          canManage ? (
            <Button
              type="button"
              label="Yeni Şube"
              icon="pi pi-plus"
              size="small"
              onClick={() => {
                setEditing(null);
                setForm(EMPTY);
                setErrors({});
                setDrawerOpen(true);
              }}
            />
          ) : null
        }
        rowActions={
          canManage
            ? (row) => (
                <Button
                  type="button"
                  icon="pi pi-pencil"
                  text
                  rounded
                  size="small"
                  aria-label="Düzenle"
                  onClick={() => {
                    setEditing(row);
                    setForm({
                      code: row.code,
                      name: row.name,
                      countryCode: row.countryCode,
                      city: row.city ?? "",
                      address: row.address ?? "",
                      costCenterCode: row.costCenterCode ?? "",
                      defaultIncentiveType: row.defaultIncentiveType,
                      isActive: row.isActive,
                    });
                    setErrors({});
                    setDrawerOpen(true);
                  }}
                />
              )
            : undefined
        }
      />

      <DetailDrawer
        visible={drawerOpen}
        onHide={() => setDrawerOpen(false)}
        title={editing ? "Şube Düzenle" : "Yeni Şube"}
        saving={saveMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrBranchSchema, form);
          if (!check.success) {
            setErrors(check.fieldErrors);
            return;
          }
          setErrors({});
          saveMutation.mutate();
        }}
      >
        <FormErrorSummary errors={errors} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Şube Kodu" required error={errors.code}>
            <InputText
              value={form.code}
              disabled={Boolean(editing)}
              onChange={(e) => {
                setForm((p) => ({ ...p, code: e.target.value }));
                setErrors((p) => clearFieldError(p, "code"));
              }}
              className="w-full"
            />
          </FormField>
          <FormField label="Ülke Kodu" required error={errors.countryCode} hint="2 harfli ISO kodu (örn: TR).">
            <InputText
              value={form.countryCode}
              maxLength={2}
              onChange={(e) => {
                const next = { ...form, countryCode: e.target.value };
                setForm(next);
                if (errors.countryCode || errors._form) {
                  const msg = validateFieldWithZod(hrBranchSchema, next, "countryCode");
                  setErrors((p) => {
                    const c = clearFieldError(p, "countryCode");
                    return msg ? { ...c, countryCode: msg } : c;
                  });
                }
              }}
              className="w-full uppercase"
            />
          </FormField>
          <FormField
            label="Şube Adı"
            required
            error={errors.name}
            className="sm:col-span-2"
          >
            <InputText
              value={form.name}
              onChange={(e) => {
                setForm((p) => ({ ...p, name: e.target.value }));
                setErrors((p) => clearFieldError(p, "name"));
              }}
              className="w-full"
            />
          </FormField>
          <FormField label="Şehir">
            <InputText
              value={form.city}
              onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
              className="w-full"
            />
          </FormField>
          <FormField label="Maliyet Merkezi Kodu">
            <InputText
              value={form.costCenterCode}
              onChange={(e) =>
                setForm((p) => ({ ...p, costCenterCode: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Varsayılan SGK Teşvik" className="sm:col-span-2">
            <Dropdown
              value={form.defaultIncentiveType}
              options={SGK_INCENTIVE_OPTIONS}
              onChange={(e) =>
                setForm((p) => ({ ...p, defaultIncentiveType: e.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Adres" className="sm:col-span-2">
            <InputTextarea
              value={form.address}
              onChange={(e) =>
                setForm((p) => ({ ...p, address: e.target.value }))
              }
              rows={2}
              className="w-full"
            />
          </FormField>
          <div className="flex items-center gap-2 sm:col-span-2">
            <Checkbox
              inputId="br-active"
              checked={form.isActive}
              onChange={(e) =>
                setForm((p) => ({ ...p, isActive: Boolean(e.checked) }))
              }
            />
            <label htmlFor="br-active" className="text-sm text-slate-700">
              Aktif
            </label>
          </div>
        </div>
      </DetailDrawer>
    </>
  );
}

