"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Checkbox } from "primereact/checkbox";
import { Dropdown } from "primereact/dropdown";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { Tag } from "primereact/tag";
import { showGlobalToast } from "@/app/providers";
import {
  HrPill,
  HrSpotlightCard,
} from "@/components/hr/HrUiPrimitives";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { ErpDataTable } from "@/components/shared/ErpDataTable";
import type { ErpColumnDef } from "@/components/shared/ErpDataTable";
import { FormErrorSummary } from "@/components/shared/FormErrorSummary";
import { FormField } from "@/components/shared/FormField";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { getHrEmployees } from "@/features/hr/employees/api";
import {
  createHrLeaveRequest,
  getHrEntitlementPreview,
  getHrLeaveRequests,
  getHrLeaveTypes,
  getHrTeamAvailability,
  reviewHrLeaveRequest,
} from "@/features/hr/leaves/api";
import { getHrDepartments } from "@/features/hr/organization/api";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { formatDate, fromApiDate, toApiDate } from "@/lib/formatters";
import {
  APPROVAL_STATUS_META,
  APPROVAL_STATUS_OPTIONS,
} from "@/lib/hrConstants";
import { hrLeaveRequestSchema } from "@/lib/hrZod";
import { validateWithZod } from "@/lib/zod";
import type { ApprovalStatus, HrLeaveRequestDto } from "@/types/hr";

export function LeaveRequestsTab({
  canRequest,
  canApprove,
}: {
  canRequest: boolean;
  canApprove: boolean;
}) {
  const queryClient = useQueryClient();
  const [employeeFilter, setEmployeeFilter] = useState<string | null>(null);
  const [departmentFilter, setDepartmentFilter] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<ApprovalStatus | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [reviewing, setReviewing] = useState<HrLeaveRequestDto | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    employeeId: "",
    leaveTypeId: "",
    startDate: toApiDate(new Date()) ?? "",
    endDate: toApiDate(new Date()) ?? "",
    isHalfDay: false,
    reason: "",
    documentReference: "",
  });

  const [reviewForm, setReviewForm] = useState({
    decision: "Approved" as ApprovalStatus,
    comment: "",
  });

  const employeesQuery = useQuery({
    queryKey: ["hr", "employees", "dropdown"],
    queryFn: () => getHrEmployees({ pageNumber: 1, pageSize: 200 }),
  });

  const departmentsQuery = useQuery({
    queryKey: ["hr", "departments", { branchFilter: null }],
    queryFn: () => getHrDepartments(),
  });

  const leaveTypesQuery = useQuery({
    queryKey: ["hr", "leaves", "types"],
    queryFn: getHrLeaveTypes,
  });

  const requestsQuery = useQuery({
    queryKey: [
      "hr",
      "leaves",
      "requests",
      { employeeFilter, departmentFilter, statusFilter },
    ],
    queryFn: () =>
      getHrLeaveRequests({
        employeeId: employeeFilter ?? undefined,
        departmentId: departmentFilter ?? undefined,
        status: statusFilter ?? undefined,
      }),
  });

  const selectedEmployee = (employeesQuery.data?.items ?? []).find(
    (e) => e.id === form.employeeId,
  );

  // Canlı yaş/kıdem hak ediş önizleme
  const previewQuery = useQuery({
    queryKey: ["hr", "leaves", "preview", form.employeeId, form.startDate],
    queryFn: () => getHrEntitlementPreview(form.employeeId, form.startDate),
    enabled: createOpen && Boolean(form.employeeId),
  });

  // Canlı ekip uygunluğu kontrolü
  const availabilityQuery = useQuery({
    queryKey: [
      "hr",
      "leaves",
      "availability",
      selectedEmployee?.departmentId,
      form.startDate,
      form.endDate,
    ],
    queryFn: () =>
      getHrTeamAvailability({
        departmentId: selectedEmployee!.departmentId,
        startDate: form.startDate,
        endDate: form.endDate,
      }),
    enabled:
      createOpen &&
      Boolean(selectedEmployee?.departmentId && form.startDate && form.endDate && form.endDate >= form.startDate),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createHrLeaveRequest({
        ...form,
        reason: form.reason.trim() || null,
        documentReference: form.documentReference.trim() || null,
      }),
    onSuccess: (created) => {
      setCreateOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["hr", "leaves"] });
      showGlobalToast({
        severity: "success",
        summary: "İzin Talebi Oluşturuldu",
        detail: `${created.requestedDays} iş günü izin talebi onaya gönderildi.`,
        life: 3000,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const reviewMutation = useMutation({
    mutationFn: () =>
      reviewHrLeaveRequest(reviewing!.id, {
        decision: reviewForm.decision,
        comment: reviewForm.comment.trim() || null,
      }),
    onSuccess: () => {
      setReviewing(null);
      void queryClient.invalidateQueries({ queryKey: ["hr", "leaves"] });
      showGlobalToast({
        severity: "success",
        summary: "Talep Değerlendirildi",
        detail: "İzin talebi kararı kaydedildi.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const columns: ErpColumnDef<HrLeaveRequestDto>[] = [
    { field: "employeeFullName", header: "Personel", width: "13rem" },
    { field: "departmentName", header: "Departman" },
    { field: "leaveTypeName", header: "İzin Türü" },
    {
      field: "startDate",
      header: "Başlangıç",
      body: (r) => formatDate(r.startDate),
    },
    {
      field: "endDate",
      header: "Bitiş",
      body: (r) => formatDate(r.endDate),
    },
    { field: "requestedDays", header: "Gün", align: "right" },
    {
      field: "status",
      header: "Durum",
      align: "center",
      body: (r) => (
        <Tag
          value={APPROVAL_STATUS_META[r.status].label}
          severity={APPROVAL_STATUS_META[r.status].severity}
        />
      ),
    },
  ];

  if (requestsQuery.isError) {
    return (
      <QueryErrorState
        error={requestsQuery.error}
        entityName="İzin Talepleri"
        onRetry={() => void requestsQuery.refetch()}
      />
    );
  }

  const selectedLeaveType = (leaveTypesQuery.data ?? []).find(
    (t) => t.id === form.leaveTypeId,
  );

  const estimatedDays = (() => {
    const s = fromApiDate(form.startDate);
    const e = fromApiDate(form.endDate);
    if (!s || !e || e < s) return 0;
    if (form.isHalfDay) return 0.5;
    let count = 0;
    const cursor = new Date(s);
    while (cursor <= e) {
      const dow = cursor.getDay();
      if (dow !== 0 && dow !== 6) count += 1;
      cursor.setDate(cursor.getDate() + 1);
    }
    return count;
  })();

  const empOptions = (employeesQuery.data?.items ?? []).map((e) => ({
    label: `${e.employeeNumber} — ${e.fullName}`,
    value: e.id,
  }));

  return (
    <>
      <ErpDataTable
        data={requestsQuery.data ?? []}
        columns={columns}
        dataKey="id"
        loading={requestsQuery.isLoading}
        exportFilename="ik-izin-talepleri"
        hasExternalFilters={Boolean(
          employeeFilter || departmentFilter || statusFilter,
        )}
        onClearFilters={() => {
          setEmployeeFilter(null);
          setDepartmentFilter(null);
          setStatusFilter(null);
        }}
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
              value={departmentFilter}
              options={(departmentsQuery.data ?? []).map((d) => ({
                label: d.name,
                value: d.id,
              }))}
              onChange={(e) => setDepartmentFilter(e.value ?? null)}
              placeholder="Departman"
              showClear
              className="w-44"
            />
            <Dropdown
              value={statusFilter}
              options={APPROVAL_STATUS_OPTIONS}
              onChange={(e) => setStatusFilter(e.value ?? null)}
              placeholder="Durum"
              showClear
              className="w-44"
            />
          </>
        }
        headerActions={
          canRequest ? (
            <Button
              type="button"
              label="Yeni İzin Talebi"
              icon="pi pi-plus"
              size="small"
              onClick={() => {
                setErrors({});
                setForm({
                  employeeId: employeesQuery.data?.items[0]?.id ?? "",
                  leaveTypeId: leaveTypesQuery.data?.[0]?.id ?? "",
                  startDate: toApiDate(new Date()) ?? "",
                  endDate: toApiDate(new Date()) ?? "",
                  isHalfDay: false,
                  reason: "",
                  documentReference: "",
                });
                setCreateOpen(true);
              }}
            />
          ) : null
        }
        rowActions={
          canApprove
            ? (row) =>
                row.status === "Pending" ? (
                  <Button
                    type="button"
                    label="Değerlendir"
                    icon="pi pi-check-square"
                    text
                    size="small"
                    onClick={() => {
                      setReviewing(row);
                      setReviewForm({ decision: "Approved", comment: "" });
                    }}
                  />
                ) : null
            : undefined
        }
      />

      <DetailDrawer
        visible={createOpen}
        onHide={() => setCreateOpen(false)}
        title="Yeni İzin Talebi"
        subtitle="Sistem kayıt öncesinde hafta sonu/resmî tatilleri düşer, çakışmaları ve bakiye/hak edişi doğrular."
        saving={createMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrLeaveRequestSchema, form);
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
          <FormField label="Personel" required error={errors.employeeId}>
            <Dropdown
              value={form.employeeId}
              options={empOptions}
              onChange={(e) =>
                setForm((p) => ({ ...p, employeeId: e.value ?? "" }))
              }
              filter
              placeholder="Personel seçin"
              className="w-full"
            />
          </FormField>

          {previewQuery.data ? (
            <HrSpotlightCard
              icon="pi pi-umbrella"
              title="İzin talebi önizlemesi"
              bodyClassName="p-4"
            >
              <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-xs">
                <span className="truncate font-medium text-slate-700">
                  {previewQuery.data.employeeFullName} ·{" "}
                  {selectedLeaveType?.name ?? "İzin"}
                </span>
                <span className="shrink-0 font-semibold text-slate-900 tabular-nums">
                  {formatDate(form.startDate)} – {formatDate(form.endDate)} ·{" "}
                  {estimatedDays} gün
                </span>
              </div>

              <div className="mt-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">
                    Tahmini kalan hak ediş
                  </span>
                  <span className="font-semibold text-emerald-700 tabular-nums">
                    {Math.max(0, previewQuery.data.entitledDays - estimatedDays)}{" "}
                    / {previewQuery.data.entitledDays} gün
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(
                          6,
                          Math.round(
                            (Math.max(
                              0,
                              previewQuery.data.entitledDays - estimatedDays,
                            ) /
                              Math.max(1, previewQuery.data.entitledDays)) *
                              100,
                          ),
                        ),
                      )}%`,
                    }}
                  />
                </div>
              </div>

              <div className="mt-3 divide-y divide-slate-100 text-xs">
                <div className="flex items-center justify-between py-2">
                  <span className="text-slate-700">
                    <i className="pi pi-check mr-1.5 text-[10px] text-slate-400" />
                    {previewQuery.data.policyName}
                  </span>
                  <HrPill tone="emerald" size="xs">
                    Tamam
                  </HrPill>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-slate-700">
                    <i className="pi pi-check mr-1.5 text-[10px] text-slate-400" />
                    Hak ediş {previewQuery.data.entitledDays} gün ·{" "}
                    {previewQuery.data.seniorityYears} yıl kıdem
                  </span>
                  <HrPill tone="emerald" size="xs">
                    Tamam
                  </HrPill>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-slate-700">
                    <i className="pi pi-users mr-1.5 text-[10px] text-slate-400" />
                    Ekip uygunluğu{" "}
                    {availabilityQuery.data
                      ? `(${availabilityQuery.data.overlappingLeaveCount} / ${availabilityQuery.data.totalDepartmentEmployees} çakışma)`
                      : ""}
                  </span>
                  <HrPill
                    tone={
                      (availabilityQuery.data?.overlappingLeaveCount ?? 0) > 0
                        ? "amber"
                        : "emerald"
                    }
                    size="xs"
                  >
                    {(availabilityQuery.data?.overlappingLeaveCount ?? 0) > 0
                      ? "Uyarı"
                      : "Tamam"}
                  </HrPill>
                </div>
              </div>

              <div className="mt-3">
                <HrPill tone="sky" size="xs">
                  Birim yöneticisi onayına iletilir
                </HrPill>
              </div>
            </HrSpotlightCard>
          ) : null}

          <FormField label="İzin Türü" required error={errors.leaveTypeId}>
            <Dropdown
              value={form.leaveTypeId}
              options={(leaveTypesQuery.data ?? []).map((t) => ({
                label: `${t.name} (${t.isPaid ? "Ücretli" : "Ücretsiz"})`,
                value: t.id,
              }))}
              onChange={(e) =>
                setForm((p) => ({ ...p, leaveTypeId: e.value ?? "" }))
              }
              placeholder="İzin türü seçin"
              className="w-full"
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Başlangıç Tarihi" required error={errors.startDate}>
              <Calendar
                value={fromApiDate(form.startDate)}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    startDate: toApiDate(e.value as Date | null) ?? "",
                  }))
                }
                dateFormat="dd.mm.yy"
                showIcon
                className="w-full"
              />
            </FormField>
            <FormField label="Bitiş Tarihi" required error={errors.endDate}>
              <Calendar
                value={fromApiDate(form.endDate)}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    endDate: toApiDate(e.value as Date | null) ?? "",
                  }))
                }
                dateFormat="dd.mm.yy"
                showIcon
                className="w-full"
              />
            </FormField>
          </div>

          {availabilityQuery.data &&
          availabilityQuery.data.overlappingLeaveCount > 0 ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <div className="font-semibold">
                <i className="pi pi-exclamation-triangle mr-1.5" />
                Ekip Uygunluğu Uyarısı:{" "}
                {availabilityQuery.data.overlappingLeaveCount} /{" "}
                {availabilityQuery.data.totalDepartmentEmployees} çalışan bu
                tarihlerde izinli.
              </div>
              <ul className="m-0 mt-1.5 list-disc pl-4">
                {availabilityQuery.data.overlappingLeaves.map((ol) => (
                  <li key={`${ol.employeeId}-${ol.startDate}`}>
                    {ol.employeeFullName} ({formatDate(ol.startDate)} –{" "}
                    {formatDate(ol.endDate)})
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex items-center gap-2">
            <Checkbox
              inputId="lr-half"
              checked={form.isHalfDay}
              onChange={(e) =>
                setForm((p) => ({ ...p, isHalfDay: Boolean(e.checked) }))
              }
            />
            <label htmlFor="lr-half" className="text-sm text-slate-700">
              Yarım gün izin
            </label>
          </div>

          <FormField label="Açıklama / Gerekçe">
            <InputTextarea
              value={form.reason}
              onChange={(e) =>
                setForm((p) => ({ ...p, reason: e.target.value }))
              }
              rows={2}
              className="w-full"
            />
          </FormField>
          <FormField label="Belge Referansı (Rapor vb.)">
            <InputText
              value={form.documentReference}
              onChange={(e) =>
                setForm((p) => ({ ...p, documentReference: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
        </div>
      </DetailDrawer>

      <DetailDrawer
        visible={Boolean(reviewing)}
        onHide={() => setReviewing(null)}
        title="İzin Talebi Değerlendirme"
        subtitle={
          reviewing
            ? `${reviewing.employeeFullName} · ${reviewing.leaveTypeName} (${reviewing.requestedDays} gün)`
            : undefined
        }
        saveLabel="Kararı Kaydet"
        saving={reviewMutation.isPending}
        onSave={() => reviewMutation.mutate()}
      >
        <div className="space-y-4">
          <FormField label="Karar">
            <Dropdown
              value={reviewForm.decision}
              options={APPROVAL_STATUS_OPTIONS.filter(
                (o) => o.value === "Approved" || o.value === "Rejected",
              )}
              onChange={(e) =>
                setReviewForm((p) => ({ ...p, decision: e.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Yorum">
            <InputTextarea
              value={reviewForm.comment}
              onChange={(e) =>
                setReviewForm((p) => ({ ...p, comment: e.target.value }))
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

