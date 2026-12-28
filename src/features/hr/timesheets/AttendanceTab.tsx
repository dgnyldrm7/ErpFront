"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Checkbox } from "primereact/checkbox";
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
  adjustHrAttendanceRecord,
  createHrAttendanceRecord,
  getHrAttendanceRecords,
} from "@/features/hr/timesheets/api";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { formatDate, formatTime, fromApiDate, toApiDate, toApiTime } from "@/lib/formatters";
import {
  ATTENDANCE_STATUS_META,
  ATTENDANCE_STATUS_OPTIONS,
} from "@/lib/hrConstants";
import { hrAttendanceAdjustSchema, hrAttendanceSchema } from "@/lib/hrZod";
import { clearFieldError, validateFieldWithZod, validateWithZod } from "@/lib/zod";
import type { AttendanceStatus, HrAttendanceRecordDto } from "@/types/hr";

export function AttendanceTab({ canManage }: { canManage: boolean }) {
  const queryClient = useQueryClient();
  const [startDate, setStartDate] = useState("2026-01-01");
  const [endDate, setEndDate] = useState("2026-01-31");
  const [employeeId, setEmployeeId] = useState<string | null>(null);
  const [onlyExceptions, setOnlyExceptions] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [adjusting, setAdjusting] = useState<HrAttendanceRecordDto | null>(null);

  const [form, setForm] = useState({
    employeeId: "",
    workDate: "2026-01-05",
    checkInTime: "08:30",
    checkOutTime: "18:30",
    status: "Present" as AttendanceStatus,
    breakMinutes: 60,
    sgkMissingDayCode: "",
    isExceptionFlagged: false,
    exceptionNote: "",
  });

  const [adjustForm, setAdjustForm] = useState({
    checkInTime: "08:30",
    checkOutTime: "18:30",
    workedMinutes: 540,
    status: "Present" as AttendanceStatus,
    adjustmentReason: "",
    sgkMissingDayCode: "",
    resolveException: true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [adjustErrors, setAdjustErrors] = useState<Record<string, string>>({});

  const updateFormField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    const next = { ...form, [key]: value };
    setForm(next);
    if (errors[key] || errors._form) {
      const msg = validateFieldWithZod(hrAttendanceSchema, next, key);
      setErrors((prev) => {
        const cleaned = clearFieldError(prev, key);
        return msg ? { ...cleaned, [key]: msg } : cleaned;
      });
    }
  };

  const updateAdjustField = <K extends keyof typeof adjustForm>(
    key: K,
    value: (typeof adjustForm)[K],
  ) => {
    const next = { ...adjustForm, [key]: value };
    setAdjustForm(next);
    if (adjustErrors[key] || adjustErrors._form) {
      const msg = validateFieldWithZod(hrAttendanceAdjustSchema, next, key);
      setAdjustErrors((prev) => {
        const cleaned = clearFieldError(prev, key);
        return msg ? { ...cleaned, [key]: msg } : cleaned;
      });
    }
  };

  const employeesQuery = useQuery({
    queryKey: ["hr", "employees", "dropdown"],
    queryFn: () => getHrEmployees({ pageNumber: 1, pageSize: 200 }),
  });

  const attendanceQuery = useQuery({
    queryKey: [
      "hr",
      "attendance",
      { startDate, endDate, employeeId, onlyExceptions },
    ],
    queryFn: () =>
      getHrAttendanceRecords({
        startDate,
        endDate,
        employeeId: employeeId ?? undefined,
        onlyExceptions,
      }),
  });

  const empOptions = (employeesQuery.data?.items ?? []).map((e) => ({
    label: `${e.employeeNumber} — ${e.fullName}`,
    value: e.id,
  }));

  const createMutation = useMutation({
    mutationFn: () =>
      createHrAttendanceRecord({
        employeeId: form.employeeId,
        workDate: form.workDate,
        checkInTime: toApiTime(form.checkInTime),
        checkOutTime: toApiTime(form.checkOutTime),
        status: form.status,
        breakMinutes: form.breakMinutes,
        sgkMissingDayCode: form.sgkMissingDayCode.trim() || null,
        isExceptionFlagged: form.isExceptionFlagged,
        exceptionNote: form.exceptionNote.trim() || null,
      }),
    onSuccess: () => {
      setCreateOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["hr", "attendance"] });
      showGlobalToast({
        severity: "success",
        summary: "Devam Kaydı Eklendi",
        detail: "Günlük devam kaydı oluşturuldu.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const adjustMutation = useMutation({
    mutationFn: () =>
      adjustHrAttendanceRecord(adjusting!.id, {
        checkInTime: toApiTime(adjustForm.checkInTime),
        checkOutTime: toApiTime(adjustForm.checkOutTime),
        workedMinutes: adjustForm.workedMinutes,
        status: adjustForm.status,
        adjustmentReason: adjustForm.adjustmentReason.trim(),
        sgkMissingDayCode: adjustForm.sgkMissingDayCode.trim() || null,
        resolveException: adjustForm.resolveException,
      }),
    onSuccess: () => {
      setAdjusting(null);
      void queryClient.invalidateQueries({ queryKey: ["hr", "attendance"] });
      showGlobalToast({
        severity: "success",
        summary: "Kayıt Düzeltildi",
        detail: "Manuel düzeltme kaydedildi.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setAdjustErrors(mapValidationErrors(apiErr));
    },
  });

  const columns: ErpColumnDef<HrAttendanceRecordDto>[] = [
    {
      field: "workDate",
      header: "Tarih",
      body: (r) => formatDate(r.workDate),
    },
    { field: "employeeFullName", header: "Personel" },
    {
      field: "checkInTime",
      header: "Giriş",
      align: "center",
      body: (r) => formatTime(r.checkInTime),
    },
    {
      field: "checkOutTime",
      header: "Çıkış",
      align: "center",
      body: (r) => formatTime(r.checkOutTime),
    },
    { field: "workedMinutes", header: "Çalışma (dk)", align: "right" },
    {
      field: "status",
      header: "Durum",
      align: "center",
      body: (r) => (
        <Tag
          value={ATTENDANCE_STATUS_META[r.status].label}
          severity={ATTENDANCE_STATUS_META[r.status].severity}
        />
      ),
    },
    {
      field: "isExceptionFlagged",
      header: "İstisna",
      align: "center",
      body: (r) =>
        r.isExceptionFlagged ? (
          <Tag value="İstisna" severity="danger" />
        ) : r.isManualAdjustment ? (
          <Tag value="Düzeltildi" severity="info" />
        ) : (
          <span className="text-slate-400">-</span>
        ),
    },
  ];

  if (attendanceQuery.isError) {
    return (
      <QueryErrorState
        error={attendanceQuery.error}
        entityName="Devam Kayıtları"
        onRetry={() => void attendanceQuery.refetch()}
      />
    );
  }

  return (
    <>
      <ErpDataTable
        data={attendanceQuery.data ?? []}
        columns={columns}
        dataKey="id"
        loading={attendanceQuery.isLoading}
        exportFilename="ik-devam-kayitlari"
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
              value={employeeId}
              options={empOptions}
              onChange={(e) => setEmployeeId(e.value ?? null)}
              placeholder="Personel"
              filter
              showClear
              className="w-56"
            />
            <div className="flex items-center gap-2">
              <Checkbox
                inputId="only-exc"
                checked={onlyExceptions}
                onChange={(e) => setOnlyExceptions(Boolean(e.checked))}
              />
              <label htmlFor="only-exc" className="text-xs text-slate-700">
                Sadece istisnalar
              </label>
            </div>
          </>
        }
        headerActions={
          canManage ? (
            <Button
              type="button"
              label="Devam Kaydı Ekle"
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
                  label="Düzelt"
                  icon="pi pi-pencil"
                  text
                  size="small"
                  onClick={() => {
                    setAdjusting(row);
                    setAdjustErrors({});
                    setAdjustForm({
                      checkInTime: row.checkInTime?.slice(0, 5) ?? "08:30",
                      checkOutTime: row.checkOutTime?.slice(0, 5) ?? "18:30",
                      workedMinutes: row.workedMinutes,
                      status: row.status,
                      adjustmentReason: row.adjustmentReason ?? "",
                      sgkMissingDayCode: row.sgkMissingDayCode ?? "",
                      resolveException: true,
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
        title="Devam Kaydı Ekle"
        saving={createMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrAttendanceSchema, form);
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
              onChange={(e) => updateFormField("employeeId", e.value ?? "")}
              filter
              placeholder="Personel seçin"
              className="w-full"
            />
          </FormField>
          <FormField label="Tarih" required error={errors.workDate}>
            <Calendar
              value={fromApiDate(form.workDate)}
              onChange={(e) =>
                updateFormField("workDate", toApiDate(e.value as Date | null) ?? "")
              }
              dateFormat="dd.mm.yy"
              showIcon
              className="w-full"
            />
          </FormField>
          <FormField label="Durum">
            <Dropdown
              value={form.status}
              options={ATTENDANCE_STATUS_OPTIONS}
              onChange={(e) => setForm((p) => ({ ...p, status: e.value }))}
              className="w-full"
            />
          </FormField>
          <FormField label="Giriş Saati">
            <InputText
              type="time"
              value={form.checkInTime}
              onChange={(e) =>
                setForm((p) => ({ ...p, checkInTime: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Çıkış Saati">
            <InputText
              type="time"
              value={form.checkOutTime}
              onChange={(e) =>
                setForm((p) => ({ ...p, checkOutTime: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Mola (dk)" error={errors.breakMinutes}>
            <InputNumber
              value={form.breakMinutes}
              onValueChange={(e) => updateFormField("breakMinutes", e.value ?? 0)}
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
          <div className="flex items-center gap-2 sm:col-span-2">
            <Checkbox
              inputId="att-exc"
              checked={form.isExceptionFlagged}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  isExceptionFlagged: Boolean(e.checked),
                }))
              }
            />
            <label htmlFor="att-exc" className="text-sm text-slate-700">
              İstisna olarak işaretle
            </label>
          </div>
          <FormField label="İstisna Notu" className="sm:col-span-2">
            <InputTextarea
              value={form.exceptionNote}
              onChange={(e) =>
                setForm((p) => ({ ...p, exceptionNote: e.target.value }))
              }
              rows={2}
              className="w-full"
            />
          </FormField>
        </div>
      </DetailDrawer>

      <DetailDrawer
        visible={Boolean(adjusting)}
        onHide={() => setAdjusting(null)}
        title="Manuel Devam Düzeltmesi"
        subtitle={
          adjusting
            ? `${adjusting.employeeFullName ?? ""} · ${formatDate(adjusting.workDate)}`
            : undefined
        }
        saving={adjustMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrAttendanceAdjustSchema, adjustForm);
          if (!check.success) {
            setAdjustErrors(check.fieldErrors);
            return;
          }
          setAdjustErrors({});
          adjustMutation.mutate();
        }}
      >
        <FormErrorSummary errors={adjustErrors} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Giriş Saati">
            <InputText
              type="time"
              value={adjustForm.checkInTime}
              onChange={(e) =>
                setAdjustForm((p) => ({ ...p, checkInTime: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Çıkış Saati">
            <InputText
              type="time"
              value={adjustForm.checkOutTime}
              onChange={(e) =>
                setAdjustForm((p) => ({ ...p, checkOutTime: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Çalışılan Dakika" error={adjustErrors.workedMinutes}>
            <InputNumber
              value={adjustForm.workedMinutes}
              onValueChange={(e) => updateAdjustField("workedMinutes", e.value ?? 0)}
              className="w-full"
            />
          </FormField>
          <FormField label="Durum">
            <Dropdown
              value={adjustForm.status}
              options={ATTENDANCE_STATUS_OPTIONS}
              onChange={(e) =>
                setAdjustForm((p) => ({ ...p, status: e.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField
            label="Düzeltme Gerekçesi"
            required
            error={adjustErrors.adjustmentReason}
            hint="En az 3 karakter."
            className="sm:col-span-2"
          >
            <InputTextarea
              value={adjustForm.adjustmentReason}
              onChange={(e) =>
                updateAdjustField("adjustmentReason", e.target.value)
              }
              rows={2}
              className="w-full"
            />
          </FormField>
          <div className="flex items-center gap-2 sm:col-span-2">
            <Checkbox
              inputId="att-res-exc"
              checked={adjustForm.resolveException}
              onChange={(e) =>
                setAdjustForm((p) => ({
                  ...p,
                  resolveException: Boolean(e.checked),
                }))
              }
            />
            <label htmlFor="att-res-exc" className="text-sm text-slate-700">
              İstisna bayrağını kapat
            </label>
          </div>
        </div>
      </DetailDrawer>
    </>
  );
}

