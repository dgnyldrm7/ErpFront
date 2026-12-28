"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Checkbox } from "primereact/checkbox";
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
  createHrWorkSchedule,
  getHrWorkSchedules,
} from "@/features/hr/organization/api";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { toApiTime } from "@/lib/formatters";
import { TR_DAY_LABELS } from "@/lib/hrConstants";
import { hrWorkScheduleSchema } from "@/lib/hrZod";
import { clearFieldError, validateFieldWithZod, validateWithZod } from "@/lib/zod";
import type {
  HrWorkScheduleDayDto,
  HrWorkScheduleTemplateDto,
} from "@/types/hr";

const DEFAULT_DAYS: HrWorkScheduleDayDto[] = [
  { dayOfWeek: "Monday", isWorkingDay: true, startTime: "08:30", endTime: "18:30", standardHours: 9 },
  { dayOfWeek: "Tuesday", isWorkingDay: true, startTime: "08:30", endTime: "18:30", standardHours: 9 },
  { dayOfWeek: "Wednesday", isWorkingDay: true, startTime: "08:30", endTime: "18:30", standardHours: 9 },
  { dayOfWeek: "Thursday", isWorkingDay: true, startTime: "08:30", endTime: "18:30", standardHours: 9 },
  { dayOfWeek: "Friday", isWorkingDay: true, startTime: "08:30", endTime: "18:30", standardHours: 9 },
  { dayOfWeek: "Saturday", isWorkingDay: false, startTime: null, endTime: null, standardHours: 0 },
  { dayOfWeek: "Sunday", isWorkingDay: false, startTime: null, endTime: null, standardHours: 0 },
];

export function WorkSchedulesTab({ canManage }: { canManage: boolean }) {
  const queryClient = useQueryClient();
  const [countryFilter, setCountryFilter] = useState("TR");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [form, setForm] = useState({
    code: "",
    name: "",
    countryCode: "TR",
    timeZoneId: "Europe/Istanbul",
    weeklyHours: 45,
    dailyStandardHours: 9,
    breakMinutesPerDay: 60,
    isDefault: false,
    isActive: true,
    useCustomDays: false,
  });
  const [days, setDays] = useState<HrWorkScheduleDayDto[]>(DEFAULT_DAYS);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const updateField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    const next = { ...form, [key]: value };
    setForm(next);
    if (errors[key] || errors._form) {
      const fieldMsg = validateFieldWithZod(hrWorkScheduleSchema, next, key);
      setErrors((prev) => {
        const cleaned = clearFieldError(prev, key);
        return fieldMsg ? { ...cleaned, [key]: fieldMsg } : cleaned;
      });
    }
  };

  const schedulesQuery = useQuery({
    queryKey: ["hr", "work-schedules", countryFilter],
    queryFn: () => getHrWorkSchedules(countryFilter.trim().toUpperCase() || undefined),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createHrWorkSchedule({
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        countryCode: form.countryCode.trim().toUpperCase(),
        timeZoneId: form.timeZoneId.trim() || "Europe/Istanbul",
        weeklyHours: form.weeklyHours,
        dailyStandardHours: form.dailyStandardHours,
        breakMinutesPerDay: form.breakMinutesPerDay,
        workingDays: form.useCustomDays
          ? days.map((d) => ({
              ...d,
              startTime: d.isWorkingDay ? toApiTime(d.startTime) : null,
              endTime: d.isWorkingDay ? toApiTime(d.endTime) : null,
              standardHours: d.isWorkingDay ? d.standardHours : 0,
            }))
          : null,
        isDefault: form.isDefault,
        isActive: form.isActive,
      }),
    onSuccess: () => {
      setDrawerOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["hr", "work-schedules"] });
      showGlobalToast({
        severity: "success",
        summary: "Şablon Oluşturuldu",
        detail: "Çalışma şablonu kaydedildi.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const columns: ErpColumnDef<HrWorkScheduleTemplateDto>[] = [
    { field: "code", header: "Kod", width: "9rem" },
    { field: "name", header: "Şablon Adı", width: "16rem" },
    { field: "countryCode", header: "Ülke", align: "center", width: "6rem" },
    { field: "weeklyHours", header: "Haftalık Saat", align: "right" },
    { field: "dailyStandardHours", header: "Günlük Saat", align: "right" },
    { field: "breakMinutesPerDay", header: "Mola (dk)", align: "right" },
    {
      field: "isDefault",
      header: "Varsayılan",
      align: "center",
      body: (r) =>
        r.isDefault ? <Tag value="Varsayılan" severity="info" /> : "-",
    },
    {
      field: "isActive",
      header: "Durum",
      align: "center",
      body: (r) => <StatusTag status={r.isActive ? "active" : "passive"} />,
    },
  ];

  if (schedulesQuery.isError) {
    return (
      <QueryErrorState
        error={schedulesQuery.error}
        entityName="Çalışma Şablonları"
        onRetry={() => void schedulesQuery.refetch()}
      />
    );
  }

  return (
    <>
      <ErpDataTable
        data={schedulesQuery.data ?? []}
        columns={columns}
        dataKey="id"
        loading={schedulesQuery.isLoading}
        exportFilename="ik-calisma-sablonlari"
        searchPlaceholder="Şablon ara..."
        filterBar={
          <InputText
            value={countryFilter}
            maxLength={2}
            onChange={(e) => setCountryFilter(e.target.value.toUpperCase())}
            placeholder="Ülke (TR)"
            className="w-28 uppercase"
          />
        }
        headerActions={
          canManage ? (
            <Button
              type="button"
              label="Yeni Şablon"
              icon="pi pi-plus"
              size="small"
              onClick={() => {
                setForm({
                  code: "",
                  name: "",
                  countryCode: "TR",
                  timeZoneId: "Europe/Istanbul",
                  weeklyHours: 45,
                  dailyStandardHours: 9,
                  breakMinutesPerDay: 60,
                  isDefault: false,
                  isActive: true,
                  useCustomDays: false,
                });
                setDays(DEFAULT_DAYS);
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
        title="Yeni Çalışma Şablonu"
        subtitle="Özel gün planı seçilmezse Pzt-Cum 45 saatlik varsayılan şablon oluşturulur."
        widthClassName="w-full sm:w-[680px]"
        saving={createMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrWorkScheduleSchema, form);
          if (!check.success) {
            setErrors(check.fieldErrors);
            return;
          }
          setErrors({});
          createMutation.mutate();
        }}
      >
        <div className="space-y-4">
          <FormErrorSummary errors={errors} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              label="Şablon Kodu"
              required
              error={errors.code}
              hint="En fazla 40 karakter (örn: TR-STD-45)."
            >
              <InputText
                value={form.code}
                placeholder="TR-STD-45"
                onChange={(e) => updateField("code", e.target.value)}
                onBlur={() => {
                  const msg = validateFieldWithZod(hrWorkScheduleSchema, form, "code");
                  if (msg) setErrors((p) => ({ ...p, code: msg }));
                }}
                className="w-full"
              />
            </FormField>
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
                onBlur={() => {
                  const msg = validateFieldWithZod(hrWorkScheduleSchema, form, "countryCode");
                  if (msg) setErrors((p) => ({ ...p, countryCode: msg }));
                }}
                className="w-full uppercase"
              />
            </FormField>
            <FormField label="Şablon Adı" required error={errors.name} className="sm:col-span-2">
              <InputText
                value={form.name}
                onChange={(e) => updateField("name", e.target.value)}
                className="w-full"
              />
            </FormField>
            <FormField label="Haftalık Saat" required error={errors.weeklyHours}>
              <InputNumber
                value={form.weeklyHours}
                onValueChange={(e) => updateField("weeklyHours", e.value ?? 0)}
                className="w-full"
              />
            </FormField>
            <FormField label="Günlük Standart Saat" required error={errors.dailyStandardHours}>
              <InputNumber
                value={form.dailyStandardHours}
                onValueChange={(e) => updateField("dailyStandardHours", e.value ?? 0)}
                minFractionDigits={0}
                maxFractionDigits={2}
                className="w-full"
              />
            </FormField>
            <FormField label="Günlük Mola (dk)" error={errors.breakMinutesPerDay}>
              <InputNumber
                value={form.breakMinutesPerDay}
                onValueChange={(e) => updateField("breakMinutesPerDay", e.value ?? 0)}
                className="w-full"
              />
            </FormField>
            <FormField label="Zaman Dilimi" required error={errors.timeZoneId}>
              <InputText
                value={form.timeZoneId}
                onChange={(e) => updateField("timeZoneId", e.target.value)}
                className="w-full"
              />
            </FormField>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <div className="flex items-center gap-2">
              <Checkbox
                inputId="ws-default"
                checked={form.isDefault}
                onChange={(e) =>
                  setForm((p) => ({ ...p, isDefault: Boolean(e.checked) }))
                }
              />
              <label htmlFor="ws-default" className="text-sm text-slate-700">
                Varsayılan şablon
              </label>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                inputId="ws-custom"
                checked={form.useCustomDays}
                onChange={(e) =>
                  setForm((p) => ({ ...p, useCustomDays: Boolean(e.checked) }))
                }
              />
              <label htmlFor="ws-custom" className="text-sm text-slate-700">
                Günlük saatleri özel tanımla
              </label>
            </div>
          </div>

          {form.useCustomDays ? (
            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              {days.map((day, idx) => (
                <div
                  key={day.dayOfWeek}
                  className="grid grid-cols-12 items-center gap-2 text-xs"
                >
                  <div className="col-span-3 flex items-center gap-2">
                    <Checkbox
                      checked={day.isWorkingDay}
                      onChange={(e) =>
                        setDays((prev) =>
                          prev.map((d, i) =>
                            i === idx
                              ? { ...d, isWorkingDay: Boolean(e.checked) }
                              : d,
                          ),
                        )
                      }
                    />
                    <span className="font-medium text-slate-700">
                      {TR_DAY_LABELS[day.dayOfWeek] ?? day.dayOfWeek}
                    </span>
                  </div>
                  <div className="col-span-3">
                    <InputText
                      type="time"
                      disabled={!day.isWorkingDay}
                      value={day.startTime?.slice(0, 5) ?? "08:30"}
                      onChange={(e) =>
                        setDays((prev) =>
                          prev.map((d, i) =>
                            i === idx ? { ...d, startTime: e.target.value } : d,
                          ),
                        )
                      }
                      className="w-full text-xs"
                    />
                  </div>
                  <div className="col-span-3">
                    <InputText
                      type="time"
                      disabled={!day.isWorkingDay}
                      value={day.endTime?.slice(0, 5) ?? "18:30"}
                      onChange={(e) =>
                        setDays((prev) =>
                          prev.map((d, i) =>
                            i === idx ? { ...d, endTime: e.target.value } : d,
                          ),
                        )
                      }
                      className="w-full text-xs"
                    />
                  </div>
                  <div className="col-span-3">
                    <InputNumber
                      disabled={!day.isWorkingDay}
                      value={day.standardHours}
                      onValueChange={(e) =>
                        setDays((prev) =>
                          prev.map((d, i) =>
                            i === idx
                              ? { ...d, standardHours: e.value ?? 0 }
                              : d,
                          ),
                        )
                      }
                      suffix=" s"
                      className="w-full"
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </DetailDrawer>
    </>
  );
}

