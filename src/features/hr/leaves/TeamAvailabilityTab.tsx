"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { Tag } from "primereact/tag";
import { showGlobalToast } from "@/app/providers";
import { ErpDataTable } from "@/components/shared/ErpDataTable";
import type { ErpColumnDef } from "@/components/shared/ErpDataTable";
import { FormField } from "@/components/shared/FormField";
import { getHrEmployees } from "@/features/hr/employees/api";
import {
  getHrEmployeeLeaveBalances,
  getHrEntitlementPreview,
  getHrTeamAvailability,
  syncHrEmployeeLeaveBalance,
} from "@/features/hr/leaves/api";
import { getHrDepartments } from "@/features/hr/organization/api";
import { showApiErrorToast } from "@/lib/errors";
import { formatDate, fromApiDate, toApiDate } from "@/lib/formatters";
import { APPROVAL_STATUS_META } from "@/lib/hrConstants";
import type { HrLeaveBalanceDto, HrTeamOverlappingLeaveDto } from "@/types/hr";

export function TeamAvailabilityTab({
  canManagePolicies,
}: {
  canManagePolicies: boolean;
}) {
  const queryClient = useQueryClient();
  const [departmentId, setDepartmentId] = useState<string>("");
  const [startDate, setStartDate] = useState("2026-01-01");
  const [endDate, setEndDate] = useState("2026-01-31");

  const [employeeId, setEmployeeId] = useState<string>("");
  const [year, setYear] = useState(2026);

  const departmentsQuery = useQuery({
    queryKey: ["hr", "departments", { branchFilter: null }],
    queryFn: () => getHrDepartments(),
  });

  const employeesQuery = useQuery({
    queryKey: ["hr", "employees", "dropdown"],
    queryFn: () => getHrEmployees({ pageNumber: 1, pageSize: 200 }),
  });

  const availabilityQuery = useQuery({
    queryKey: [
      "hr",
      "leaves",
      "team-availability",
      departmentId,
      startDate,
      endDate,
    ],
    queryFn: () =>
      getHrTeamAvailability({ departmentId, startDate, endDate }),
    enabled: Boolean(departmentId && startDate && endDate),
  });

  const previewQuery = useQuery({
    queryKey: ["hr", "leaves", "entitlement", employeeId],
    queryFn: () => getHrEntitlementPreview(employeeId),
    enabled: Boolean(employeeId),
  });

  const balancesQuery = useQuery({
    queryKey: ["hr", "leaves", "balances", employeeId, year],
    queryFn: () => getHrEmployeeLeaveBalances(employeeId, year),
    enabled: Boolean(employeeId),
  });

  const syncMutation = useMutation({
    mutationFn: () => syncHrEmployeeLeaveBalance(employeeId, year),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["hr", "leaves", "balances", employeeId, year],
      });
      showGlobalToast({
        severity: "success",
        summary: "Bakiye Senkronize Edildi",
        detail: `${year} yılı yıllık izin bakiyesi güncellendi.`,
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const overlapCols: ErpColumnDef<HrTeamOverlappingLeaveDto>[] = [
    { field: "employeeFullName", header: "Personel" },
    { field: "positionTitle", header: "Pozisyon" },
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

  const balanceCols: ErpColumnDef<HrLeaveBalanceDto>[] = [
    { field: "leaveTypeName", header: "İzin Türü" },
    { field: "entitledDays", header: "Hak Ediş", align: "right" },
    { field: "carriedOverDays", header: "Devir", align: "right" },
    { field: "usedDays", header: "Kullanılan", align: "right" },
    { field: "pendingDays", header: "Bekleyen", align: "right" },
    {
      field: "remainingDays",
      header: "Kalan",
      align: "right",
      body: (r) => (
        <span className="font-semibold text-emerald-700">{r.remainingDays}</span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <section className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
        <h3 className="m-0 text-sm font-semibold text-slate-900">
          Ekip Uygunluğu Kontrolü
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <FormField label="Departman">
            <Dropdown
              value={departmentId}
              options={(departmentsQuery.data ?? []).map((d) => ({
                label: d.name,
                value: d.id,
              }))}
              onChange={(e) => setDepartmentId(e.value ?? "")}
              placeholder="Departman seçin"
              className="w-full"
            />
          </FormField>
          <FormField label="Başlangıç">
            <Calendar
              value={fromApiDate(startDate)}
              onChange={(e) =>
                setStartDate(toApiDate(e.value as Date | null) ?? startDate)
              }
              dateFormat="dd.mm.yy"
              showIcon
              className="w-full"
            />
          </FormField>
          <FormField label="Bitiş">
            <Calendar
              value={fromApiDate(endDate)}
              onChange={(e) =>
                setEndDate(toApiDate(e.value as Date | null) ?? endDate)
              }
              dateFormat="dd.mm.yy"
              showIcon
              className="w-full"
            />
          </FormField>
        </div>

        {availabilityQuery.data ? (
          <div className="space-y-3 pt-2">
            <div className="flex flex-wrap gap-3 text-xs">
              <Tag
                value={`Departman Toplamı: ${availabilityQuery.data.totalDepartmentEmployees} kişi`}
                severity="info"
              />
              <Tag
                value={`Çakışan İzin: ${availabilityQuery.data.overlappingLeaveCount}`}
                severity={
                  availabilityQuery.data.overlappingLeaveCount > 0
                    ? "warning"
                    : "success"
                }
              />
            </div>
            <ErpDataTable
              data={availabilityQuery.data.overlappingLeaves}
              columns={overlapCols}
              dataKey="employeeId"
              enableExport={false}
              enableColumnFilter={false}
              emptyMessage="Seçili tarih aralığında çakışan izin bulunmuyor."
            />
          </div>
        ) : null}
      </section>

      <section className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="m-0 text-sm font-semibold text-slate-900">
            Personel Hak Ediş Önizleme & Bakiye Senkronizasyonu
          </h3>
          {canManagePolicies && employeeId ? (
            <Button
              type="button"
              label="Bakiyeyi Senkronize Et"
              icon="pi pi-sync"
              size="small"
              loading={syncMutation.isPending}
              onClick={() => syncMutation.mutate()}
            />
          ) : null}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <FormField label="Personel" className="sm:col-span-2">
            <Dropdown
              value={employeeId}
              options={(employeesQuery.data?.items ?? []).map((e) => ({
                label: `${e.employeeNumber} — ${e.fullName}`,
                value: e.id,
              }))}
              onChange={(e) => setEmployeeId(e.value ?? "")}
              filter
              placeholder="Personel seçin"
              className="w-full"
            />
          </FormField>
          <FormField label="Yıl">
            <InputNumber
              value={year}
              onValueChange={(e) => setYear(e.value ?? 2026)}
              useGrouping={false}
              className="w-full"
            />
          </FormField>
        </div>

        {previewQuery.data ? (
          <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900">
            <strong>
              {previewQuery.data.employeeFullName} —{" "}
              {previewQuery.data.entitledDays} gün
            </strong>{" "}
            ({previewQuery.data.policyName})
            <div className="mt-0.5 text-blue-800">
              {previewQuery.data.explanation} · Kıdem:{" "}
              {previewQuery.data.seniorityYears} yıl
              {previewQuery.data.age !== null
                ? ` · Yaş: ${previewQuery.data.age}`
                : ""}
            </div>
          </div>
        ) : null}

        {employeeId ? (
          <ErpDataTable
            data={balancesQuery.data ?? []}
            columns={balanceCols}
            dataKey="leaveTypeId"
            loading={balancesQuery.isLoading}
            enableExport={false}
            enableColumnFilter={false}
            emptyMessage="Bakiye kaydı bulunamadı."
          />
        ) : null}
      </section>
    </div>
  );
}

