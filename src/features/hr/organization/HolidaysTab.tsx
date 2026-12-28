"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Checkbox } from "primereact/checkbox";
import { confirmDialog } from "primereact/confirmdialog";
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
import {
  createHrPublicHoliday,
  deleteHrPublicHoliday,
  getHrPublicHolidays,
} from "@/features/hr/organization/api";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { formatDate, fromApiDate, toApiDate } from "@/lib/formatters";
import { hrHolidaySchema } from "@/lib/hrZod";
import { clearFieldError, validateWithZod } from "@/lib/zod";
import type { HrPublicHolidayDto } from "@/types/hr";

export function HolidaysTab({ canManage }: { canManage: boolean }) {
  const queryClient = useQueryClient();
  const [countryFilter, setCountryFilter] = useState("TR");
  const [yearFilter, setYearFilter] = useState<number>(2026);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [form, setForm] = useState({
    countryCode: "TR",
    date: "2026-01-01",
    name: "",
    isHalfDay: false,
    paidHours: 7.5,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const holidaysQuery = useQuery({
    queryKey: ["hr", "holidays", countryFilter, yearFilter],
    queryFn: () =>
      getHrPublicHolidays(
        countryFilter.trim().toUpperCase() || "TR",
        yearFilter,
      ),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createHrPublicHoliday({
        countryCode: form.countryCode.trim().toUpperCase(),
        date: form.date,
        name: form.name.trim(),
        isHalfDay: form.isHalfDay,
        paidHours: form.paidHours,
      }),
    onSuccess: () => {
      setDrawerOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["hr", "holidays"] });
      showGlobalToast({
        severity: "success",
        summary: "Tatil Eklendi",
        detail: "Resmî tatil kaydı oluşturuldu.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteHrPublicHoliday,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["hr", "holidays"] });
      showGlobalToast({
        severity: "success",
        summary: "Tatil Silindi",
        detail: "Resmî tatil kaydı kaldırıldı.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const columns: ErpColumnDef<HrPublicHolidayDto>[] = [
    {
      field: "date",
      header: "Tarih",
      width: "9rem",
      body: (r) => formatDate(r.date),
    },
    { field: "name", header: "Tatil Adı", width: "16rem" },
    { field: "countryCode", header: "Ülke", align: "center", width: "6rem" },
    {
      field: "isHalfDay",
      header: "Tür",
      align: "center",
      body: (r) => (
        <Tag
          value={r.isHalfDay ? "Yarım Gün" : "Tam Gün"}
          severity={r.isHalfDay ? "warning" : "info"}
        />
      ),
    },
    { field: "paidHours", header: "Ücretli Saat", align: "right" },
  ];

  if (holidaysQuery.isError) {
    return (
      <QueryErrorState
        error={holidaysQuery.error}
        entityName="Resmî Tatiller"
        onRetry={() => void holidaysQuery.refetch()}
      />
    );
  }

  return (
    <>
      <ErpDataTable
        data={holidaysQuery.data ?? []}
        columns={columns}
        dataKey="id"
        loading={holidaysQuery.isLoading}
        exportFilename={`ik-resmi-tatiller-${yearFilter}`}
        searchPlaceholder="Tatil ara..."
        filterBar={
          <div className="flex flex-wrap items-center gap-2">
            <InputText
              value={countryFilter}
              maxLength={2}
              onChange={(e) => setCountryFilter(e.target.value.toUpperCase())}
              placeholder="Ülke"
              className="w-24 uppercase"
            />
            <InputNumber
              value={yearFilter}
              onValueChange={(e) => setYearFilter(e.value ?? 2026)}
              useGrouping={false}
              min={2020}
              max={2100}
              className="w-28"
            />
          </div>
        }
        headerActions={
          canManage ? (
            <Button
              type="button"
              label="Yeni Tatil"
              icon="pi pi-plus"
              size="small"
              onClick={() => {
                setForm({
                  countryCode: countryFilter || "TR",
                  date: `${yearFilter}-01-01`,
                  name: "",
                  isHalfDay: false,
                  paidHours: 7.5,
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
                  icon="pi pi-trash"
                  text
                  rounded
                  severity="danger"
                  size="small"
                  aria-label="Sil"
                  loading={deleteMutation.isPending}
                  onClick={() =>
                    confirmDialog({
                      header: "Tatil Kaydını Sil",
                      message: `"${row.name}" (${formatDate(row.date)}) kaydını silmek istediğinize emin misiniz?`,
                      acceptLabel: "Sil",
                      rejectLabel: "Vazgeç",
                      acceptClassName: "p-button-danger",
                      accept: () => deleteMutation.mutate(row.id),
                    })
                  }
                />
              )
            : undefined
        }
      />

      <DetailDrawer
        visible={drawerOpen}
        onHide={() => setDrawerOpen(false)}
        title="Yeni Resmî Tatil"
        saving={createMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrHolidaySchema, form);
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
          <FormField label="Ülke Kodu" required error={errors.countryCode} hint="2 harfli ISO kodu (örn: TR).">
            <InputText
              value={form.countryCode}
              maxLength={2}
              onChange={(e) => {
                setForm((p) => ({ ...p, countryCode: e.target.value }));
                setErrors((p) => clearFieldError(p, "countryCode"));
              }}
              className="w-full uppercase"
            />
          </FormField>
          <FormField label="Tarih" required error={errors.date}>
            <Calendar
              value={fromApiDate(form.date)}
              onChange={(e) => {
                setForm((p) => ({
                  ...p,
                  date: toApiDate(e.value as Date | null) ?? "",
                }));
                setErrors((p) => clearFieldError(p, "date"));
              }}
              dateFormat="dd.mm.yy"
              showIcon
              className="w-full"
            />
          </FormField>
          <FormField label="Tatil Adı" required error={errors.name}>
            <InputText
              value={form.name}
              onChange={(e) => {
                setForm((p) => ({ ...p, name: e.target.value }));
                setErrors((p) => clearFieldError(p, "name"));
              }}
              placeholder="Cumhuriyet Bayramı"
              className="w-full"
            />
          </FormField>
          <div className="flex items-center gap-2">
            <Checkbox
              inputId="hol-half"
              checked={form.isHalfDay}
              onChange={(e) => {
                const half = Boolean(e.checked);
                setForm((p) => ({
                  ...p,
                  isHalfDay: half,
                  paidHours: half ? 4.5 : 7.5,
                }));
              }}
            />
            <label htmlFor="hol-half" className="text-sm text-slate-700">
              Yarım gün tatil (arife vb.)
            </label>
          </div>
          <FormField label="Ücretli Saat" error={errors.paidHours}>
            <InputNumber
              value={form.paidHours}
              onValueChange={(e) =>
                setForm((p) => ({ ...p, paidHours: e.value ?? 0 }))
              }
              minFractionDigits={0}
              maxFractionDigits={2}
              className="w-full"
            />
          </FormField>
        </div>
      </DetailDrawer>
    </>
  );
}

