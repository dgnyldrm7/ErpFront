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
  createHrDepartment,
  getHrBranches,
  getHrDepartments,
  updateHrDepartment,
} from "@/features/hr/organization/api";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { hrDepartmentSchema } from "@/lib/hrZod";
import { clearFieldError, validateWithZod } from "@/lib/zod";
import type { HrDepartmentDto } from "@/types/hr";

const EMPTY = {
  code: "",
  name: "",
  branchId: "",
  parentDepartmentId: null as string | null,
  managerEmployeeId: null as string | null,
  costCenterCode: "",
  expenseAccountCode: "",
  isActive: true,
};

export function DepartmentsTab({ canManage }: { canManage: boolean }) {
  const queryClient = useQueryClient();
  const [branchFilter, setBranchFilter] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<HrDepartmentDto | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const branchesQuery = useQuery({
    queryKey: ["hr", "branches", { includeInactive: false }],
    queryFn: () => getHrBranches(false),
  });

  const departmentsQuery = useQuery({
    queryKey: ["hr", "departments", { branchFilter }],
    queryFn: () => getHrDepartments(branchFilter ?? undefined),
  });

  const branchOptions = (branchesQuery.data ?? []).map((b) => ({
    label: `${b.code} — ${b.name}`,
    value: b.id,
  }));

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        name: form.name.trim(),
        branchId: form.branchId,
        parentDepartmentId: form.parentDepartmentId || null,
        managerEmployeeId: form.managerEmployeeId || null,
        costCenterCode: form.costCenterCode.trim() || null,
        expenseAccountCode: form.expenseAccountCode.trim() || null,
        isActive: form.isActive,
      };
      return editing
        ? updateHrDepartment(editing.id, payload)
        : createHrDepartment({
            code: form.code.trim().toUpperCase(),
            ...payload,
          });
    },
    onSuccess: () => {
      setDrawerOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["hr", "departments"] });
      showGlobalToast({
        severity: "success",
        summary: editing ? "Departman Güncellendi" : "Departman Eklendi",
        detail: "Departman kaydedildi.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const columns: ErpColumnDef<HrDepartmentDto>[] = [
    { field: "code", header: "Kod", width: "7rem" },
    { field: "name", header: "Departman Adı", width: "14rem" },
    { field: "branchName", header: "Şube" },
    { field: "costCenterCode", header: "Maliyet Merkezi" },
    { field: "expenseAccountCode", header: "Gider Hesap Kodu" },
    {
      field: "isActive",
      header: "Durum",
      align: "center",
      body: (r) => <StatusTag status={r.isActive ? "active" : "passive"} />,
    },
  ];

  if (departmentsQuery.isError) {
    return (
      <QueryErrorState
        error={departmentsQuery.error}
        entityName="Departmanlar"
        onRetry={() => void departmentsQuery.refetch()}
      />
    );
  }

  return (
    <>
      <ErpDataTable
        data={departmentsQuery.data ?? []}
        columns={columns}
        dataKey="id"
        loading={departmentsQuery.isLoading}
        exportFilename="ik-departmanlar"
        searchPlaceholder="Departman ara..."
        hasExternalFilters={Boolean(branchFilter)}
        onClearFilters={() => setBranchFilter(null)}
        filterBar={
          <Dropdown
            value={branchFilter}
            options={branchOptions}
            onChange={(e) => setBranchFilter(e.value ?? null)}
            placeholder="Şube Filtresi"
            showClear
            className="w-60"
          />
        }
        headerActions={
          canManage ? (
            <Button
              type="button"
              label="Yeni Departman"
              icon="pi pi-plus"
              size="small"
              onClick={() => {
                setEditing(null);
                setForm({
                  ...EMPTY,
                  branchId: branchesQuery.data?.[0]?.id ?? "",
                });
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
                      branchId: row.branchId,
                      parentDepartmentId: row.parentDepartmentId,
                      managerEmployeeId: row.managerEmployeeId,
                      costCenterCode: row.costCenterCode ?? "",
                      expenseAccountCode: row.expenseAccountCode ?? "",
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
        title={editing ? "Departman Düzenle" : "Yeni Departman"}
        saving={saveMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrDepartmentSchema, form);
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
          <FormField label="Departman Kodu" required error={errors.code}>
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
          <FormField label="Şube" required error={errors.branchId}>
            <Dropdown
              value={form.branchId}
              options={branchOptions}
              onChange={(e) => {
                setForm((p) => ({ ...p, branchId: e.value }));
                setErrors((p) => clearFieldError(p, "branchId"));
              }}
              placeholder="Şube seçin"
              className="w-full"
            />
          </FormField>
          <FormField
            label="Departman Adı"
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
          <FormField label="Maliyet Merkezi Kodu">
            <InputText
              value={form.costCenterCode}
              onChange={(e) =>
                setForm((p) => ({ ...p, costCenterCode: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Gider Hesap Kodu (örn: 770.01)">
            <InputText
              value={form.expenseAccountCode}
              onChange={(e) =>
                setForm((p) => ({ ...p, expenseAccountCode: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Üst Departman" className="sm:col-span-2">
            <Dropdown
              value={form.parentDepartmentId}
              options={(departmentsQuery.data ?? [])
                .filter((d) => d.id !== editing?.id)
                .map((d) => ({ label: d.name, value: d.id }))}
              onChange={(e) =>
                setForm((p) => ({ ...p, parentDepartmentId: e.value ?? null }))
              }
              showClear
              placeholder="Opsiyonel"
              className="w-full"
            />
          </FormField>
          <div className="flex items-center gap-2 sm:col-span-2">
            <Checkbox
              inputId="dep-active"
              checked={form.isActive}
              onChange={(e) =>
                setForm((p) => ({ ...p, isActive: Boolean(e.checked) }))
              }
            />
            <label htmlFor="dep-active" className="text-sm text-slate-700">
              Aktif
            </label>
          </div>
        </div>
      </DetailDrawer>
    </>
  );
}

