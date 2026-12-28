"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Checkbox } from "primereact/checkbox";
import { confirmDialog } from "primereact/confirmdialog";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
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
  completeHrOffboarding,
  getHrChecklistTemplates,
  getHrOffboardingProcesses,
  startHrOffboarding,
} from "@/features/hr/lifecycle/api";
import {
  extractApiError,
  mapValidationErrors,
  showApiErrorToast,
} from "@/lib/errors";
import { formatCurrency, formatDate, fromApiDate, toApiDate } from "@/lib/formatters";
import {
  OFFBOARDING_REASON_LABELS,
  OFFBOARDING_REASON_OPTIONS,
  OFFBOARDING_STATUS_META,
  OFFBOARDING_STATUS_OPTIONS,
} from "@/lib/hrConstants";
import { hrOffboardingStartSchema } from "@/lib/hrZod";
import { validateWithZod } from "@/lib/zod";
import type {
  HrOffboardingProcessDto,
  OffboardingReason,
  OffboardingStatus,
} from "@/types/hr";

export function OffboardingTab({ canManage }: { canManage: boolean }) {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<OffboardingStatus | null>(
    null,
  );
  const [startOpen, setStartOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    employeeId: "",
    noticeDate: toApiDate(new Date()) ?? "",
    lastWorkingDay: toApiDate(new Date()) ?? "",
    reason: "Resignation" as OffboardingReason,
    reasonDetails: "",
    offboardingChecklistTemplateId: null as string | null,
    severancePayAmount: 0,
    noticePayAmount: 0,
    queueFinalPayrollItems: true,
  });

  const employeesQuery = useQuery({
    queryKey: ["hr", "employees", "dropdown"],
    queryFn: () => getHrEmployees({ pageNumber: 1, pageSize: 200 }),
    enabled: startOpen,
  });

  const templatesQuery = useQuery({
    queryKey: ["hr", "lifecycle", "templates", "Offboarding"],
    queryFn: () => getHrChecklistTemplates("Offboarding"),
    enabled: startOpen,
  });

  const offboardingQuery = useQuery({
    queryKey: ["hr", "lifecycle", "offboarding", { statusFilter }],
    queryFn: () => getHrOffboardingProcesses(statusFilter ?? undefined),
  });

  const startMutation = useMutation({
    mutationFn: () =>
      startHrOffboarding({
        ...form,
        reasonDetails: form.reasonDetails.trim() || null,
      }),
    onSuccess: () => {
      setStartOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["hr", "lifecycle"] });
      void queryClient.invalidateQueries({ queryKey: ["hr", "assets"] });
      showGlobalToast({
        severity: "success",
        summary: "Çıkış Süreci Başlatıldı",
        detail: "Zimmetler kontrol bekliyor durumuna alındı.",
        life: 3000,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const completeMutation = useMutation({
    mutationFn: (payload: {
      processId: string;
      forceCompleteWithPendingItems: boolean;
    }) =>
      completeHrOffboarding(payload.processId, {
        forceCompleteWithPendingItems: payload.forceCompleteWithPendingItems,
        exitSurveyResponseId: null,
        notes: payload.forceCompleteWithPendingItems
          ? "Eksik maddeler yönetici onayıyla zorunlu kapatıldı."
          : "Tüm iadeler ve çıkış evrakları eksiksiz.",
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["hr", "lifecycle"] });
      void queryClient.invalidateQueries({ queryKey: ["hr", "employees"] });
      showGlobalToast({
        severity: "success",
        summary: "Çıkış Tamamlandı",
        detail: "Personel ayrıldı durumuna alındı ve sözleşme kapatıldı.",
        life: 3000,
      });
    },
    onError: (err, variables) => {
      const apiErr = extractApiError(err);
      if (apiErr.status === 409 && !variables.forceCompleteWithPendingItems) {
        confirmDialog({
          header: "Eksik İade / Kontrol Maddesi Uyarısı",
          message: `${apiErr.detail} Yine de zorunlu olarak çıkışı kapatmak istiyor musunuz?`,
          acceptLabel: "Zorunlu Kapat",
          rejectLabel: "Vazgeç",
          acceptClassName: "p-button-danger",
          accept: () =>
            completeMutation.mutate({
              processId: variables.processId,
              forceCompleteWithPendingItems: true,
            }),
        });
        return;
      }
      showApiErrorToast(err);
    },
  });

  const columns: ErpColumnDef<HrOffboardingProcessDto>[] = [
    { field: "employeeFullName", header: "Personel", width: "13rem" },
    {
      field: "reason",
      header: "Sebep",
      body: (r) => OFFBOARDING_REASON_LABELS[r.reason],
    },
    {
      field: "lastWorkingDay",
      header: "Son Çalışma Günü",
      body: (r) => formatDate(r.lastWorkingDay),
    },
    {
      field: "pendingAssetCount",
      header: "Bekleyen Zimmet",
      align: "center",
      body: (r) =>
        r.pendingAssetCount > 0 ? (
          <Tag value={`${r.pendingAssetCount} adet`} severity="danger" />
        ) : (
          <Tag value="Tamam" severity="success" />
        ),
    },
    {
      field: "unusedLeavePayoutAmount",
      header: "İzin Ücreti",
      align: "right",
      body: (r) => formatCurrency(r.unusedLeavePayoutAmount, "TRY"),
    },
    {
      field: "status",
      header: "Durum",
      align: "center",
      body: (r) => (
        <Tag
          value={OFFBOARDING_STATUS_META[r.status].label}
          severity={OFFBOARDING_STATUS_META[r.status].severity}
        />
      ),
    },
  ];

  if (offboardingQuery.isError) {
    return (
      <QueryErrorState
        error={offboardingQuery.error}
        entityName="İşten Çıkış Süreçleri"
        onRetry={() => void offboardingQuery.refetch()}
      />
    );
  }

  return (
    <>
      <ErpDataTable
        data={offboardingQuery.data ?? []}
        columns={columns}
        dataKey="id"
        loading={offboardingQuery.isLoading}
        exportFilename="ik-offboarding"
        filterBar={
          <Dropdown
            value={statusFilter}
            options={OFFBOARDING_STATUS_OPTIONS}
            onChange={(e) => setStatusFilter(e.value ?? null)}
            placeholder="Durum"
            showClear
            className="w-48"
          />
        }
        headerActions={
          canManage ? (
            <Button
              type="button"
              label="Çıkış Süreci Başlat"
              icon="pi pi-sign-out"
              size="small"
              onClick={() => {
                setErrors({});
                setStartOpen(true);
              }}
            />
          ) : null
        }
        rowActions={
          canManage
            ? (row) =>
                row.status !== "Completed" && row.status !== "Cancelled" ? (
                  <Button
                    type="button"
                    label="Tamamla"
                    icon="pi pi-check"
                    severity="success"
                    size="small"
                    loading={completeMutation.isPending}
                    onClick={() =>
                      completeMutation.mutate({
                        processId: row.id,
                        forceCompleteWithPendingItems: false,
                      })
                    }
                  />
                ) : null
            : undefined
        }
      />

      <DetailDrawer
        visible={startOpen}
        onHide={() => setStartOpen(false)}
        title="İşten Çıkış Süreci Başlat"
        subtitle="Aktif zimmet ve araçlar otomatik Kontrol Bekliyor durumuna alınır."
        saving={startMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrOffboardingStartSchema, form);
          if (!check.success) {
            setErrors(check.fieldErrors);
            return;
          }
          setErrors({});
          startMutation.mutate();
        }}
      >
        <FormErrorSummary errors={errors} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            label="Personel"
            required
            error={errors.employeeId}
            className="sm:col-span-2"
          >
            <Dropdown
              value={form.employeeId}
              options={(employeesQuery.data?.items ?? []).map((e) => ({
                label: `${e.employeeNumber} — ${e.fullName}`,
                value: e.id,
              }))}
              onChange={(e) =>
                setForm((p) => ({ ...p, employeeId: e.value ?? "" }))
              }
              filter
              className="w-full"
            />
          </FormField>
          <FormField label="Bildirim Tarihi" required error={errors.noticeDate}>
            <Calendar
              value={fromApiDate(form.noticeDate)}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  noticeDate: toApiDate(e.value as Date | null) ?? "",
                }))
              }
              dateFormat="dd.mm.yy"
              showIcon
              className="w-full"
            />
          </FormField>
          <FormField
            label="Son Çalışma Günü"
            required
            error={errors.lastWorkingDay}
          >
            <Calendar
              value={fromApiDate(form.lastWorkingDay)}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  lastWorkingDay: toApiDate(e.value as Date | null) ?? "",
                }))
              }
              dateFormat="dd.mm.yy"
              showIcon
              className="w-full"
            />
          </FormField>
          <FormField label="Ayrılma Sebebi" className="sm:col-span-2">
            <Dropdown
              value={form.reason}
              options={OFFBOARDING_REASON_OPTIONS}
              onChange={(e) => setForm((p) => ({ ...p, reason: e.value }))}
              className="w-full"
            />
          </FormField>
          <FormField label="Kıdem Tazminatı">
            <InputNumber
              value={form.severancePayAmount}
              onValueChange={(e) =>
                setForm((p) => ({ ...p, severancePayAmount: e.value ?? 0 }))
              }
              minFractionDigits={2}
              className="w-full"
            />
          </FormField>
          <FormField label="İhbar Tazminatı">
            <InputNumber
              value={form.noticePayAmount}
              onValueChange={(e) =>
                setForm((p) => ({ ...p, noticePayAmount: e.value ?? 0 }))
              }
              minFractionDigits={2}
              className="w-full"
            />
          </FormField>
          <FormField label="Offboarding Şablonu" className="sm:col-span-2">
            <Dropdown
              value={form.offboardingChecklistTemplateId}
              options={(templatesQuery.data ?? []).map((t) => ({
                label: t.name,
                value: t.id,
              }))}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  offboardingChecklistTemplateId: e.value ?? null,
                }))
              }
              showClear
              placeholder="Otomatik eşleştir"
              className="w-full"
            />
          </FormField>
          <FormField label="Detay / Açıklama" className="sm:col-span-2">
            <InputTextarea
              value={form.reasonDetails}
              onChange={(e) =>
                setForm((p) => ({ ...p, reasonDetails: e.target.value }))
              }
              rows={2}
              className="w-full"
            />
          </FormField>
          <div className="flex items-center gap-2 sm:col-span-2">
            <Checkbox
              inputId="off-queue"
              checked={form.queueFinalPayrollItems}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  queueFinalPayrollItems: Boolean(e.checked),
                }))
              }
            />
            <label htmlFor="off-queue" className="text-sm">
              İzin/kıdem/ihbar kalemlerini son bordroya otomatik aktar
            </label>
          </div>
        </div>
      </DetailDrawer>
    </>
  );
}

