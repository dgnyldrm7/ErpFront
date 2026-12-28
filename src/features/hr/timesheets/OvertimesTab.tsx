"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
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
  createHrOvertimeRequest,
  getHrOvertimeRequests,
  reviewHrOvertimeRequest,
} from "@/features/hr/timesheets/api";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { formatDate, fromApiDate, toApiDate } from "@/lib/formatters";
import {
  APPROVAL_STATUS_META,
  APPROVAL_STATUS_OPTIONS,
  OVERTIME_TYPE_LABELS,
  OVERTIME_TYPE_OPTIONS,
} from "@/lib/hrConstants";
import { hrOvertimeSchema } from "@/lib/hrZod";
import { validateWithZod } from "@/lib/zod";
import type {
  ApprovalStatus,
  HrOvertimeRequestDto,
  OvertimeType,
} from "@/types/hr";

export function OvertimesTab({
  canManage,
  canApprove,
}: {
  canManage: boolean;
  canApprove: boolean;
}) {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<ApprovalStatus | null>(null);
  const [employeeFilter, setEmployeeFilter] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [reviewing, setReviewing] = useState<HrOvertimeRequestDto | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    employeeId: "",
    workDate: toApiDate(new Date()) ?? "",
    requestedHours: 2,
    overtimeType: "Weekday" as OvertimeType,
    reason: "",
  });

  const [reviewForm, setReviewForm] = useState({
    decision: "Approved" as ApprovalStatus,
    approvedHours: 2,
    comment: "",
  });

  const employeesQuery = useQuery({
    queryKey: ["hr", "employees", "dropdown"],
    queryFn: () => getHrEmployees({ pageNumber: 1, pageSize: 200 }),
  });

  const overtimesQuery = useQuery({
    queryKey: ["hr", "overtimes", { employeeFilter, statusFilter }],
    queryFn: () =>
      getHrOvertimeRequests({
        employeeId: employeeFilter ?? undefined,
        status: statusFilter ?? undefined,
      }),
  });

  const empOptions = (employeesQuery.data?.items ?? []).map((e) => ({
    label: `${e.employeeNumber} — ${e.fullName}`,
    value: e.id,
  }));

  const createMutation = useMutation({
    mutationFn: () => createHrOvertimeRequest(form),
    onSuccess: () => {
      setCreateOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["hr", "overtimes"] });
      showGlobalToast({
        severity: "success",
        summary: "Fazla Mesai Oluşturuldu",
        detail: "Talep onaya gönderildi.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const reviewMutation = useMutation({
    mutationFn: () =>
      reviewHrOvertimeRequest(reviewing!.id, {
        decision: reviewForm.decision,
        approvedHours:
          reviewForm.decision === "Approved" ? reviewForm.approvedHours : 0,
        comment: reviewForm.comment.trim() || null,
      }),
    onSuccess: () => {
      setReviewing(null);
      void queryClient.invalidateQueries({ queryKey: ["hr", "overtimes"] });
      showGlobalToast({
        severity: "success",
        summary: "Talep Değerlendirildi",
        detail: "Fazla mesai kararı kaydedildi.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const columns: ErpColumnDef<HrOvertimeRequestDto>[] = [
    {
      field: "workDate",
      header: "Tarih",
      body: (r) => formatDate(r.workDate),
    },
    { field: "employeeFullName", header: "Personel" },
    {
      field: "overtimeType",
      header: "Tür",
      body: (r) => OVERTIME_TYPE_LABELS[r.overtimeType],
    },
    { field: "requestedHours", header: "Talep (s)", align: "right" },
    { field: "approvedHours", header: "Onay (s)", align: "right" },
    {
      field: "multiplier",
      header: "Çarpan",
      align: "center",
      body: (r) => `x${r.multiplier}`,
    },
    { field: "reason", header: "Gerekçe" },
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

  if (overtimesQuery.isError) {
    return (
      <QueryErrorState
        error={overtimesQuery.error}
        entityName="Fazla Mesai Talepleri"
        onRetry={() => void overtimesQuery.refetch()}
      />
    );
  }

  return (
    <>
      <ErpDataTable
        data={overtimesQuery.data ?? []}
        columns={columns}
        dataKey="id"
        loading={overtimesQuery.isLoading}
        exportFilename="ik-fazla-mesai"
        hasExternalFilters={Boolean(employeeFilter || statusFilter)}
        onClearFilters={() => {
          setEmployeeFilter(null);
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
          canManage ? (
            <Button
              type="button"
              label="Fazla Mesai Talebi"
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
                      setReviewForm({
                        decision: "Approved",
                        approvedHours: row.requestedHours,
                        comment: "",
                      });
                    }}
                  />
                ) : null
            : undefined
        }
      />

      <DetailDrawer
        visible={createOpen}
        onHide={() => setCreateOpen(false)}
        title="Yeni Fazla Mesai Talebi"
        saving={createMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrOvertimeSchema, form);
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
          <FormField label="Çalışma Tarihi" required error={errors.workDate}>
            <Calendar
              value={fromApiDate(form.workDate)}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  workDate: toApiDate(e.value as Date | null) ?? "",
                }))
              }
              dateFormat="dd.mm.yy"
              showIcon
              className="w-full"
            />
          </FormField>
          <FormField label="Fazla Mesai Türü">
            <Dropdown
              value={form.overtimeType}
              options={OVERTIME_TYPE_OPTIONS}
              onChange={(e) =>
                setForm((p) => ({ ...p, overtimeType: e.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField
            label="Talep Edilen Saat"
            required
            error={errors.requestedHours}
          >
            <InputNumber
              value={form.requestedHours}
              onValueChange={(e) =>
                setForm((p) => ({ ...p, requestedHours: e.value ?? 0 }))
              }
              minFractionDigits={0}
              maxFractionDigits={2}
              className="w-full"
            />
          </FormField>
          <FormField label="Gerekçe" required error={errors.reason}>
            <InputTextarea
              value={form.reason}
              onChange={(e) =>
                setForm((p) => ({ ...p, reason: e.target.value }))
              }
              rows={3}
              className="w-full"
            />
          </FormField>
        </div>
      </DetailDrawer>

      <DetailDrawer
        visible={Boolean(reviewing)}
        onHide={() => setReviewing(null)}
        title="Fazla Mesai Değerlendirme"
        subtitle={
          reviewing
            ? `${reviewing.employeeFullName ?? ""} · ${formatDate(reviewing.workDate)} (${reviewing.requestedHours} saat)`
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
          {reviewForm.decision === "Approved" ? (
            <FormField label="Onaylanan Saat">
              <InputNumber
                value={reviewForm.approvedHours}
                onValueChange={(e) =>
                  setReviewForm((p) => ({ ...p, approvedHours: e.value ?? 0 }))
                }
                minFractionDigits={0}
                maxFractionDigits={2}
                className="w-full"
              />
            </FormField>
          ) : null}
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

