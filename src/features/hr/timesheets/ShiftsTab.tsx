"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { showGlobalToast } from "@/app/providers";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { ErpDataTable } from "@/components/shared/ErpDataTable";
import type { ErpColumnDef } from "@/components/shared/ErpDataTable";
import { FormErrorSummary } from "@/components/shared/FormErrorSummary";
import { FormField } from "@/components/shared/FormField";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { getHrEmployees } from "@/features/hr/employees/api";
import {
  getHrBranches,
  getHrDepartments,
} from "@/features/hr/organization/api";
import { createHrShift, getHrShifts } from "@/features/hr/timesheets/api";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { formatDate, formatTime, fromApiDate, toApiDate, toApiTime } from "@/lib/formatters";
import { hrShiftSchema } from "@/lib/hrZod";
import { clearFieldError, validateFieldWithZod, validateWithZod } from "@/lib/zod";
import type { HrShiftPlanDto } from "@/types/hr";

export function ShiftsTab({ canManage }: { canManage: boolean }) {
  const queryClient = useQueryClient();
  const [startDate, setStartDate] = useState("2026-01-01");
  const [endDate, setEndDate] = useState("2026-01-31");
  const [departmentId, setDepartmentId] = useState<string | null>(null);
  const [employeeId, setEmployeeId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [form, setForm] = useState({
    branchId: null as string | null,
    departmentId: null as string | null,
    employeeId: "",
    shiftDate: "2026-01-05",
    shiftName: "Gündüz Vardiyası",
    plannedStartTime: "08:30",
    plannedEndTime: "18:30",
    breakMinutes: 60,
    notes: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const updateField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    const next = { ...form, [key]: value };
    setForm(next);
    if (errors[key] || errors._form) {
      const msg = validateFieldWithZod(hrShiftSchema, next, key);
      setErrors((prev) => {
        const cleaned = clearFieldError(prev, key);
        return msg ? { ...cleaned, [key]: msg } : cleaned;
      });
    }
  };

  const branchesQuery = useQuery({
    queryKey: ["hr", "branches", { includeInactive: false }],
    queryFn: () => getHrBranches(false),
    enabled: createOpen,
  });
  const departmentsQuery = useQuery({
    queryKey: ["hr", "departments", { branchFilter: null }],
    queryFn: () => getHrDepartments(),
  });
  const employeesQuery = useQuery({
    queryKey: ["hr", "employees", "dropdown"],
    queryFn: () => getHrEmployees({ pageNumber: 1, pageSize: 200 }),
  });

  const shiftsQuery = useQuery({
    queryKey: ["hr", "shifts", { startDate, endDate, departmentId, employeeId }],
    queryFn: () =>
      getHrShifts({
        startDate,
        endDate,
        departmentId: departmentId ?? undefined,
        employeeId: employeeId ?? undefined,
      }),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createHrShift({
        ...form,
        plannedStartTime: toApiTime(form.plannedStartTime) ?? "08:30:00",
        plannedEndTime: toApiTime(form.plannedEndTime) ?? "18:30:00",
        notes: form.notes.trim() || null,
      }),
    onSuccess: () => {
      setCreateOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["hr", "shifts"] });
      showGlobalToast({
        severity: "success",
        summary: "Vardiya Eklendi",
        detail: "Vardiya planı kaydedildi.",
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

  const columns: ErpColumnDef<HrShiftPlanDto>[] = [
    {
      field: "shiftDate",
      header: "Tarih",
      body: (r) => formatDate(r.shiftDate),
    },
    { field: "employeeFullName", header: "Personel" },
    { field: "shiftName", header: "Vardiya" },
    {
      field: "plannedStartTime",
      header: "Başlangıç",
      align: "center",
      body: (r) => formatTime(r.plannedStartTime),
    },
    {
      field: "plannedEndTime",
      header: "Bitiş",
      align: "center",
      body: (r) => formatTime(r.plannedEndTime),
    },
    { field: "breakMinutes", header: "Mola (dk)", align: "right" },
    { field: "plannedHours", header: "Planlanan (s)", align: "right" },
  ];

  if (shiftsQuery.isError) {
    return (
      <QueryErrorState
        error={shiftsQuery.error}
        entityName="Vardiya Planları"
        onRetry={() => void shiftsQuery.refetch()}
      />
    );
  }

  return (
    <>
      <ErpDataTable
        data={shiftsQuery.data ?? []}
        columns={columns}
        dataKey="id"
        loading={shiftsQuery.isLoading}
        exportFilename="ik-vardiya-planlari"
        filterBar={
          <>
            <Calendar
              value={fromApiDate(startDate)}
              onChange={(e) =>
                setStartDate(toApiDate(e.value as Date | null) ?? startDate)
              }
              dateFormat="dd.mm.yy"
              showIcon
              className="w-40"
            />
            <Calendar
              value={fromApiDate(endDate)}
              onChange={(e) =>
                setEndDate(toApiDate(e.value as Date | null) ?? endDate)
              }
              dateFormat="dd.mm.yy"
              showIcon
              className="w-40"
            />
            <Dropdown
              value={departmentId}
              options={(departmentsQuery.data ?? []).map((d) => ({
                label: d.name,
                value: d.id,
              }))}
              onChange={(e) => setDepartmentId(e.value ?? null)}
              placeholder="Departman"
              showClear
              className="w-44"
            />
            <Dropdown
              value={employeeId}
              options={empOptions}
              onChange={(e) => setEmployeeId(e.value ?? null)}
              placeholder="Personel"
              filter
              showClear
              className="w-56"
            />
          </>
        }
        headerActions={
          canManage ? (
            <Button
              type="button"
              label="Vardiya Planla"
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
        title="Yeni Vardiya Planı"
        saving={createMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrShiftSchema, form);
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
              placeholder="Personel seçin"
              className="w-full"
            />
          </FormField>
          <FormField label="Şube">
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
              className="w-full"
            />
          </FormField>
          <FormField label="Departman">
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
              className="w-full"
            />
          </FormField>
          <FormField label="Tarih" required error={errors.shiftDate}>
            <Calendar
              value={fromApiDate(form.shiftDate)}
              onChange={(e) =>
                updateField("shiftDate", toApiDate(e.value as Date | null) ?? "")
              }
              dateFormat="dd.mm.yy"
              showIcon
              className="w-full"
            />
          </FormField>
          <FormField label="Vardiya Adı" required error={errors.shiftName}>
            <InputText
              value={form.shiftName}
              onChange={(e) => updateField("shiftName", e.target.value)}
              className="w-full"
            />
          </FormField>
          <FormField label="Başlangıç Saati" required error={errors.plannedStartTime}>
            <InputText
              type="time"
              value={form.plannedStartTime}
              onChange={(e) => updateField("plannedStartTime", e.target.value)}
              className="w-full"
            />
          </FormField>
          <FormField label="Bitiş Saati" required error={errors.plannedEndTime}>
            <InputText
              type="time"
              value={form.plannedEndTime}
              onChange={(e) => updateField("plannedEndTime", e.target.value)}
              className="w-full"
            />
          </FormField>
          <FormField label="Mola (dk)" error={errors.breakMinutes}>
            <InputNumber
              value={form.breakMinutes}
              onValueChange={(e) => updateField("breakMinutes", e.value ?? 0)}
              className="w-full"
            />
          </FormField>
          <FormField label="Not" className="sm:col-span-2">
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
    </>
  );
}

