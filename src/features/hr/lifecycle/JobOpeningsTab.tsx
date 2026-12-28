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
import {
  createHrJobOpening,
  getHrJobOpenings,
} from "@/features/hr/lifecycle/api";
import { getHrLeavePolicies } from "@/features/hr/leaves/api";
import {
  getHrBranches,
  getHrDepartments,
  getHrPositions,
  getHrWorkSchedules,
} from "@/features/hr/organization/api";
import { CURRENCY_OPTIONS } from "@/lib/constants";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { formatCurrency } from "@/lib/formatters";
import {
  JOB_OPENING_STATUS_META,
  JOB_OPENING_STATUS_OPTIONS,
} from "@/lib/hrConstants";
import { hrJobOpeningSchema } from "@/lib/hrZod";
import { validateWithZod } from "@/lib/zod";
import type { HrJobOpeningDto, JobOpeningStatus } from "@/types/hr";

export function JobOpeningsTab({ canManage }: { canManage: boolean }) {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<JobOpeningStatus | null>(
    null,
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    openingCode: "",
    title: "",
    branchId: "",
    departmentId: "",
    positionId: "",
    headcount: 1,
    proposedWorkScheduleTemplateId: null as string | null,
    proposedLeavePolicyId: null as string | null,
    salaryRangeMin: null as number | null,
    salaryRangeMax: null as number | null,
    currency: "TRY",
    requiredQualifications: "",
    agreedWorkingConditions: "",
  });

  const openingsQuery = useQuery({
    queryKey: ["hr", "lifecycle", "job-openings", { statusFilter }],
    queryFn: () => getHrJobOpenings(statusFilter ?? undefined),
  });

  const branchesQuery = useQuery({
    queryKey: ["hr", "branches", { includeInactive: false }],
    queryFn: () => getHrBranches(false),
    enabled: createOpen,
  });
  const departmentsQuery = useQuery({
    queryKey: ["hr", "departments", { branchFilter: form.branchId || null }],
    queryFn: () => getHrDepartments(form.branchId || undefined),
    enabled: createOpen,
  });
  const positionsQuery = useQuery({
    queryKey: ["hr", "positions", { departmentFilter: form.departmentId || null }],
    queryFn: () => getHrPositions(form.departmentId || undefined),
    enabled: createOpen,
  });
  const schedulesQuery = useQuery({
    queryKey: ["hr", "work-schedules", "TR"],
    queryFn: () => getHrWorkSchedules("TR"),
    enabled: createOpen,
  });
  const policiesQuery = useQuery({
    queryKey: ["hr", "leaves", "policies", "TR"],
    queryFn: () => getHrLeavePolicies("TR"),
    enabled: createOpen,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createHrJobOpening({
        ...form,
        openingCode: form.openingCode.trim().toUpperCase(),
        title: form.title.trim(),
        requiredQualifications: form.requiredQualifications.trim() || null,
        agreedWorkingConditions: form.agreedWorkingConditions.trim() || null,
      }),
    onSuccess: () => {
      setCreateOpen(false);
      void queryClient.invalidateQueries({
        queryKey: ["hr", "lifecycle", "job-openings"],
      });
      showGlobalToast({
        severity: "success",
        summary: "İlan Oluşturuldu",
        detail: "Yeni iş ilanı açıldı.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const columns: ErpColumnDef<HrJobOpeningDto>[] = [
    { field: "openingCode", header: "İlan Kodu", width: "9rem" },
    { field: "title", header: "Başlık", width: "16rem" },
    { field: "branchName", header: "Şube" },
    { field: "departmentName", header: "Departman" },
    { field: "headcount", header: "Kontenjan", align: "center" },
    {
      field: "salaryRangeMin",
      header: "Ücret Aralığı",
      align: "right",
      body: (r) =>
        r.salaryRangeMin || r.salaryRangeMax
          ? `${r.salaryRangeMin ? formatCurrency(r.salaryRangeMin, "TRY", 0) : "-"} – ${r.salaryRangeMax ? formatCurrency(r.salaryRangeMax, "TRY", 0) : "-"}`
          : "-",
    },
    {
      field: "status",
      header: "Durum",
      align: "center",
      body: (r) => (
        <Tag
          value={JOB_OPENING_STATUS_META[r.status].label}
          severity={JOB_OPENING_STATUS_META[r.status].severity}
        />
      ),
    },
  ];

  if (openingsQuery.isError) {
    return (
      <QueryErrorState
        error={openingsQuery.error}
        entityName="İş İlanları"
        onRetry={() => void openingsQuery.refetch()}
      />
    );
  }

  return (
    <>
      <ErpDataTable
        data={openingsQuery.data ?? []}
        columns={columns}
        dataKey="id"
        loading={openingsQuery.isLoading}
        exportFilename="ik-is-ilanlari"
        filterBar={
          <Dropdown
            value={statusFilter}
            options={JOB_OPENING_STATUS_OPTIONS}
            onChange={(e) => setStatusFilter(e.value ?? null)}
            placeholder="Durum"
            showClear
            className="w-44"
          />
        }
        headerActions={
          canManage ? (
            <Button
              type="button"
              label="Yeni İlan"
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
        title="Yeni İş İlanı"
        widthClassName="w-full sm:w-[680px]"
        saving={createMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrJobOpeningSchema, form);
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
          <FormField label="İlan Kodu" required error={errors.openingCode}>
            <InputText
              value={form.openingCode}
              placeholder="ILAN-2026-01"
              onChange={(e) =>
                setForm((p) => ({ ...p, openingCode: e.target.value }))
              }
              className="w-full uppercase"
            />
          </FormField>
          <FormField label="Kontenjan" required error={errors.headcount}>
            <InputNumber
              value={form.headcount}
              onValueChange={(e) =>
                setForm((p) => ({ ...p, headcount: e.value ?? 1 }))
              }
              min={1}
              showButtons
              className="w-full"
            />
          </FormField>
          <FormField
            label="İlan Başlığı"
            required
            error={errors.title}
            className="sm:col-span-2"
          >
            <InputText
              value={form.title}
              onChange={(e) =>
                setForm((p) => ({ ...p, title: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Şube" required error={errors.branchId}>
            <Dropdown
              value={form.branchId}
              options={(branchesQuery.data ?? []).map((b) => ({
                label: b.name,
                value: b.id,
              }))}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  branchId: e.value ?? "",
                  departmentId: "",
                  positionId: "",
                }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Departman" required error={errors.departmentId}>
            <Dropdown
              value={form.departmentId}
              options={(departmentsQuery.data ?? []).map((d) => ({
                label: d.name,
                value: d.id,
              }))}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  departmentId: e.value ?? "",
                  positionId: "",
                }))
              }
              className="w-full"
            />
          </FormField>
          <FormField
            label="Pozisyon"
            required
            error={errors.positionId}
            className="sm:col-span-2"
          >
            <Dropdown
              value={form.positionId}
              options={(positionsQuery.data ?? []).map((pos) => ({
                label: pos.title,
                value: pos.id,
              }))}
              onChange={(e) =>
                setForm((p) => ({ ...p, positionId: e.value ?? "" }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Min Maaş">
            <InputNumber
              value={form.salaryRangeMin}
              onValueChange={(e) =>
                setForm((p) => ({ ...p, salaryRangeMin: e.value ?? null }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Maks Maaş">
            <InputNumber
              value={form.salaryRangeMax}
              onValueChange={(e) =>
                setForm((p) => ({ ...p, salaryRangeMax: e.value ?? null }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Para Birimi">
            <Dropdown
              value={form.currency}
              options={CURRENCY_OPTIONS}
              onChange={(e) => setForm((p) => ({ ...p, currency: e.value }))}
              className="w-full"
            />
          </FormField>
          <FormField label="Önerilen Çalışma Şablonu">
            <Dropdown
              value={form.proposedWorkScheduleTemplateId}
              options={(schedulesQuery.data ?? []).map((w) => ({
                label: w.name,
                value: w.id,
              }))}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  proposedWorkScheduleTemplateId: e.value ?? null,
                }))
              }
              showClear
              className="w-full"
            />
          </FormField>
          <FormField label="Önerilen İzin Politikası" className="sm:col-span-2">
            <Dropdown
              value={form.proposedLeavePolicyId}
              options={(policiesQuery.data ?? []).map((lp) => ({
                label: lp.name,
                value: lp.id,
              }))}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  proposedLeavePolicyId: e.value ?? null,
                }))
              }
              showClear
              className="w-full"
            />
          </FormField>
          <FormField label="Aranan Nitelikler" className="sm:col-span-2">
            <InputTextarea
              value={form.requiredQualifications}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  requiredQualifications: e.target.value,
                }))
              }
              rows={2}
              className="w-full"
            />
          </FormField>
          <FormField label="Çalışma Koşulları" className="sm:col-span-2">
            <InputTextarea
              value={form.agreedWorkingConditions}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  agreedWorkingConditions: e.target.value,
                }))
              }
              rows={2}
              className="w-full"
            />
          </FormField>
        </div>
      </DetailDrawer>
    </>
  );
}

