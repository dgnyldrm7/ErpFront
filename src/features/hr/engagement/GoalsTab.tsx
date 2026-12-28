"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { ProgressBar } from "primereact/progressbar";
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
  createHrEmployeeGoal,
  getHrEmployeeGoals,
  getHrPerformanceCycles,
  updateHrEmployeeGoal,
} from "@/features/hr/engagement/api";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { formatDate, fromApiDate, toApiDate } from "@/lib/formatters";
import { GOAL_STATUS_META, GOAL_STATUS_OPTIONS } from "@/lib/hrConstants";
import { hrGoalSchema, hrGoalUpdateSchema } from "@/lib/hrZod";
import { clearFieldError, validateFieldWithZod, validateWithZod } from "@/lib/zod";
import type { GoalStatus, HrEmployeeGoalDto } from "@/types/hr";

export function GoalsTab({ canManage }: { canManage: boolean }) {
  const queryClient = useQueryClient();
  const [employeeFilter, setEmployeeFilter] = useState<string | null>(null);
  const [cycleFilter, setCycleFilter] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<HrEmployeeGoalDto | null>(null);

  const [form, setForm] = useState({
    employeeId: "",
    cycleId: "",
    title: "",
    description: "",
    targetMetric: "",
    weightPercent: 25,
    dueDate: null as string | null,
  });

  const [updateForm, setUpdateForm] = useState({
    progressPercent: 0,
    actualResult: "",
    status: "Active" as GoalStatus,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [updateErrors, setUpdateErrors] = useState<Record<string, string>>({});

  const updateField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    const next = { ...form, [key]: value };
    setForm(next);
    if (errors[key] || errors._form) {
      const msg = validateFieldWithZod(hrGoalSchema, next, key);
      setErrors((prev) => {
        const cleaned = clearFieldError(prev, key);
        return msg ? { ...cleaned, [key]: msg } : cleaned;
      });
    }
  };

  const employeesQuery = useQuery({
    queryKey: ["hr", "employees", "dropdown"],
    queryFn: () => getHrEmployees({ pageNumber: 1, pageSize: 200 }),
  });

  const cyclesQuery = useQuery({
    queryKey: ["hr", "engagement", "cycles"],
    queryFn: getHrPerformanceCycles,
  });

  const goalsQuery = useQuery({
    queryKey: ["hr", "engagement", "goals", { employeeFilter, cycleFilter }],
    queryFn: () =>
      getHrEmployeeGoals({
        employeeId: employeeFilter ?? undefined,
        cycleId: cycleFilter ?? undefined,
      }),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createHrEmployeeGoal({
        ...form,
        title: form.title.trim(),
        description: form.description.trim() || null,
        targetMetric: form.targetMetric.trim() || null,
      }),
    onSuccess: () => {
      setCreateOpen(false);
      void queryClient.invalidateQueries({
        queryKey: ["hr", "engagement", "goals"],
      });
      showGlobalToast({
        severity: "success",
        summary: "Hedef Oluşturuldu",
        detail: "Personel hedefi kaydedildi.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      updateHrEmployeeGoal(editing!.id, {
        progressPercent: updateForm.progressPercent,
        actualResult: updateForm.actualResult.trim() || null,
        status: updateForm.status,
      }),
    onSuccess: () => {
      setEditing(null);
      void queryClient.invalidateQueries({
        queryKey: ["hr", "engagement", "goals"],
      });
      showGlobalToast({
        severity: "success",
        summary: "Hedef Güncellendi",
        detail: "İlerleme ve durum kaydedildi.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setUpdateErrors(mapValidationErrors(apiErr));
    },
  });

  const empOptions = (employeesQuery.data?.items ?? []).map((e) => ({
    label: `${e.employeeNumber} — ${e.fullName}`,
    value: e.id,
  }));

  const columns: ErpColumnDef<HrEmployeeGoalDto>[] = [
    { field: "employeeFullName", header: "Personel", width: "12rem" },
    { field: "cycleName", header: "Dönem" },
    { field: "title", header: "Hedef", width: "15rem" },
    {
      field: "weightPercent",
      header: "Ağırlık",
      align: "center",
      body: (r) => `%${r.weightPercent}`,
    },
    {
      field: "progressPercent",
      header: "İlerleme",
      width: "9rem",
      body: (r) => (
        <ProgressBar value={r.progressPercent} className="h-3 text-[10px]" />
      ),
    },
    {
      field: "dueDate",
      header: "Termin",
      body: (r) => formatDate(r.dueDate),
    },
    {
      field: "status",
      header: "Durum",
      align: "center",
      body: (r) => (
        <Tag
          value={GOAL_STATUS_META[r.status].label}
          severity={GOAL_STATUS_META[r.status].severity}
        />
      ),
    },
  ];

  if (goalsQuery.isError) {
    return (
      <QueryErrorState
        error={goalsQuery.error}
        entityName="Hedefler"
        onRetry={() => void goalsQuery.refetch()}
      />
    );
  }

  return (
    <>
      <ErpDataTable
        data={goalsQuery.data ?? []}
        columns={columns}
        dataKey="id"
        loading={goalsQuery.isLoading}
        exportFilename="ik-hedefler"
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
              value={cycleFilter}
              options={(cyclesQuery.data ?? []).map((c) => ({
                label: c.name,
                value: c.id,
              }))}
              onChange={(e) => setCycleFilter(e.value ?? null)}
              placeholder="Dönem"
              showClear
              className="w-56"
            />
          </>
        }
        headerActions={
          canManage ? (
            <Button
              type="button"
              label="Yeni Hedef"
              icon="pi pi-plus"
              size="small"
              onClick={() => {
                setErrors({});
                setCreateOpen(true);
              }}
            />
          ) : null
        }
        rowActions={
          canManage
            ? (row) => (
                <Button
                  type="button"
                  label="Güncelle"
                  icon="pi pi-pencil"
                  text
                  size="small"
                  onClick={() => {
                    setEditing(row);
                    setUpdateErrors({});
                    setUpdateForm({
                      progressPercent: row.progressPercent,
                      actualResult: row.actualResult ?? "",
                      status: row.status,
                    });
                  }}
                />
              )
            : undefined
        }
      />

      <DetailDrawer
        visible={createOpen}
        onHide={() => setCreateOpen(false)}
        title="Yeni Personel Hedefi"
        saving={createMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrGoalSchema, form);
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
          <FormField label="Personel" required error={errors.employeeId} className="sm:col-span-2">
            <Dropdown
              value={form.employeeId}
              options={empOptions}
              onChange={(e) => updateField("employeeId", e.value ?? "")}
              filter
              className="w-full"
            />
          </FormField>
          <FormField label="Dönem" required error={errors.cycleId} className="sm:col-span-2">
            <Dropdown
              value={form.cycleId}
              options={(cyclesQuery.data ?? []).map((c) => ({
                label: c.name,
                value: c.id,
              }))}
              onChange={(e) => updateField("cycleId", e.value ?? "")}
              className="w-full"
            />
          </FormField>
          <FormField label="Hedef Başlığı" required error={errors.title} className="sm:col-span-2">
            <InputText
              value={form.title}
              onChange={(e) => updateField("title", e.target.value)}
              className="w-full"
            />
          </FormField>
          <FormField label="Hedef Metrik">
            <InputText
              value={form.targetMetric}
              onChange={(e) =>
                setForm((p) => ({ ...p, targetMetric: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Ağırlık (%)" required error={errors.weightPercent} hint="1 ile 100 arasında olmalıdır.">
            <InputNumber
              value={form.weightPercent}
              onValueChange={(e) => updateField("weightPercent", e.value ?? 0)}
              min={0}
              max={100}
              suffix="%"
              className="w-full"
            />
          </FormField>
          <FormField label="Termin Tarihi" className="sm:col-span-2">
            <Calendar
              value={fromApiDate(form.dueDate)}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  dueDate: toApiDate(e.value as Date | null),
                }))
              }
              dateFormat="dd.mm.yy"
              showIcon
              showButtonBar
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
        </div>
      </DetailDrawer>

      <DetailDrawer
        visible={Boolean(editing)}
        onHide={() => setEditing(null)}
        title="Hedef İlerlemesini Güncelle"
        subtitle={editing?.title}
        saving={updateMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrGoalUpdateSchema, updateForm);
          if (!check.success) {
            setUpdateErrors(check.fieldErrors);
            return;
          }
          setUpdateErrors({});
          updateMutation.mutate();
        }}
      >
        <div className="space-y-4">
          <FormErrorSummary errors={updateErrors} />
          <FormField label="İlerleme (%)" error={updateErrors.progressPercent}>
            <InputNumber
              value={updateForm.progressPercent}
              onValueChange={(e) => {
                setUpdateForm((p) => ({ ...p, progressPercent: e.value ?? 0 }));
                setUpdateErrors((p) => clearFieldError(p, "progressPercent"));
              }}
              min={0}
              max={100}
              suffix="%"
              className="w-full"
            />
          </FormField>
          <FormField label="Durum">
            <Dropdown
              value={updateForm.status}
              options={GOAL_STATUS_OPTIONS}
              onChange={(e) =>
                setUpdateForm((p) => ({ ...p, status: e.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Gerçekleşen Sonuç">
            <InputTextarea
              value={updateForm.actualResult}
              onChange={(e) =>
                setUpdateForm((p) => ({ ...p, actualResult: e.target.value }))
              }
              rows={3}
              className="w-full"
            />
          </FormField>
        </div>
      </DetailDrawer>
    </>
  );
}

