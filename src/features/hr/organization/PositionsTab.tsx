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
  createHrPosition,
  getHrDepartments,
  getHrPositions,
  updateHrPosition,
} from "@/features/hr/organization/api";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { hrPositionSchema } from "@/lib/hrZod";
import { clearFieldError, validateWithZod } from "@/lib/zod";
import type { HrPositionDto } from "@/types/hr";

const EMPTY = {
  code: "",
  title: "",
  departmentId: "",
  gradeLevel: "",
  description: "",
  defaultResponsibilities: "",
  requiredCompetenciesJson: "",
  isActive: true,
};

export function PositionsTab({ canManage }: { canManage: boolean }) {
  const queryClient = useQueryClient();
  const [departmentFilter, setDepartmentFilter] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<HrPositionDto | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const departmentsQuery = useQuery({
    queryKey: ["hr", "departments", { branchFilter: null }],
    queryFn: () => getHrDepartments(),
  });

  const positionsQuery = useQuery({
    queryKey: ["hr", "positions", { departmentFilter }],
    queryFn: () => getHrPositions(departmentFilter ?? undefined),
  });

  const deptOptions = (departmentsQuery.data ?? []).map((d) => ({
    label: `${d.code} — ${d.name}`,
    value: d.id,
  }));

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        title: form.title.trim(),
        departmentId: form.departmentId,
        gradeLevel: form.gradeLevel.trim() || null,
        description: form.description.trim() || null,
        defaultResponsibilities: form.defaultResponsibilities.trim() || null,
        requiredCompetenciesJson: form.requiredCompetenciesJson.trim() || null,
        isActive: form.isActive,
      };
      return editing
        ? updateHrPosition(editing.id, payload)
        : createHrPosition({
            code: form.code.trim().toUpperCase(),
            ...payload,
          });
    },
    onSuccess: () => {
      setDrawerOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["hr", "positions"] });
      showGlobalToast({
        severity: "success",
        summary: editing ? "Pozisyon Güncellendi" : "Pozisyon Eklendi",
        detail: "Pozisyon kaydedildi.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const columns: ErpColumnDef<HrPositionDto>[] = [
    { field: "code", header: "Kod", width: "8rem" },
    { field: "title", header: "Pozisyon Ünvanı", width: "16rem" },
    { field: "departmentName", header: "Departman" },
    { field: "gradeLevel", header: "Seviye", align: "center", width: "7rem" },
    {
      field: "isActive",
      header: "Durum",
      align: "center",
      body: (r) => <StatusTag status={r.isActive ? "active" : "passive"} />,
    },
  ];

  if (positionsQuery.isError) {
    return (
      <QueryErrorState
        error={positionsQuery.error}
        entityName="Pozisyonlar"
        onRetry={() => void positionsQuery.refetch()}
      />
    );
  }

  return (
    <>
      <ErpDataTable
        data={positionsQuery.data ?? []}
        columns={columns}
        dataKey="id"
        loading={positionsQuery.isLoading}
        exportFilename="ik-pozisyonlar"
        searchPlaceholder="Pozisyon ara..."
        hasExternalFilters={Boolean(departmentFilter)}
        onClearFilters={() => setDepartmentFilter(null)}
        filterBar={
          <Dropdown
            value={departmentFilter}
            options={deptOptions}
            onChange={(e) => setDepartmentFilter(e.value ?? null)}
            placeholder="Departman Filtresi"
            showClear
            className="w-60"
          />
        }
        headerActions={
          canManage ? (
            <Button
              type="button"
              label="Yeni Pozisyon"
              icon="pi pi-plus"
              size="small"
              onClick={() => {
                setEditing(null);
                setForm({
                  ...EMPTY,
                  departmentId: departmentsQuery.data?.[0]?.id ?? "",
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
                      title: row.title,
                      departmentId: row.departmentId,
                      gradeLevel: row.gradeLevel ?? "",
                      description: row.description ?? "",
                      defaultResponsibilities: row.defaultResponsibilities ?? "",
                      requiredCompetenciesJson:
                        row.requiredCompetenciesJson ?? "",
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
        title={editing ? "Pozisyon Düzenle" : "Yeni Pozisyon"}
        saving={saveMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrPositionSchema, form);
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
          <FormField label="Pozisyon Kodu" required error={errors.code}>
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
          <FormField label="Seviye / Grade">
            <InputText
              value={form.gradeLevel}
              placeholder="P4, M2..."
              onChange={(e) =>
                setForm((p) => ({ ...p, gradeLevel: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField
            label="Pozisyon Ünvanı"
            required
            error={errors.title}
            className="sm:col-span-2"
          >
            <InputText
              value={form.title}
              onChange={(e) => {
                setForm((p) => ({ ...p, title: e.target.value }));
                setErrors((p) => clearFieldError(p, "title"));
              }}
              className="w-full"
            />
          </FormField>
          <FormField
            label="Departman"
            required
            error={errors.departmentId}
            className="sm:col-span-2"
          >
            <Dropdown
              value={form.departmentId}
              options={deptOptions}
              onChange={(e) => {
                setForm((p) => ({ ...p, departmentId: e.value }));
                setErrors((p) => clearFieldError(p, "departmentId"));
              }}
              className="w-full"
            />
          </FormField>
          <FormField label="Açıklama" className="sm:col-span-2">
            <InputTextarea
              value={form.description}
              onChange={(e) =>
                setForm((p) => ({ ...p, description: e.target.value }))
              }
              rows={2}
              className="w-full"
            />
          </FormField>
          <FormField label="Sorumluluklar" className="sm:col-span-2">
            <InputTextarea
              value={form.defaultResponsibilities}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  defaultResponsibilities: e.target.value,
                }))
              }
              rows={2}
              className="w-full"
            />
          </FormField>
          <FormField
            label="Gerekli Yetkinlikler (JSON)"
            hint='Örn: ["C#",".NET 8","SQL Server"]'
            className="sm:col-span-2"
          >
            <InputText
              value={form.requiredCompetenciesJson}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  requiredCompetenciesJson: e.target.value,
                }))
              }
              className="w-full font-mono text-xs"
            />
          </FormField>
          <div className="flex items-center gap-2 sm:col-span-2">
            <Checkbox
              inputId="pos-active"
              checked={form.isActive}
              onChange={(e) =>
                setForm((p) => ({ ...p, isActive: Boolean(e.checked) }))
              }
            />
            <label htmlFor="pos-active" className="text-sm text-slate-700">
              Aktif
            </label>
          </div>
        </div>
      </DetailDrawer>
    </>
  );
}

