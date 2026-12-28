"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputTextarea } from "primereact/inputtextarea";
import { Tag } from "primereact/tag";
import { showGlobalToast } from "@/app/providers";
import {
  HrPill,
  HrSpotlightCard,
} from "@/components/hr/HrUiPrimitives";
import type { HrTone } from "@/components/hr/HrUiPrimitives";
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
import {
  approveHrTimesheet,
  getHrTimesheetById,
  getHrTimesheets,
  rebuildHrTimesheets,
} from "@/features/hr/timesheets/api";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { formatDate, formatNumber } from "@/lib/formatters";
import {
  TIMESHEET_STATUS_META,
  TR_MONTH_OPTIONS,
} from "@/lib/hrConstants";
import type {
  HrTimesheetDayDto,
  HrTimesheetSummaryDto,
} from "@/types/hr";

function getDayCellClass(day: HrTimesheetDayDto): string {
  if (day.hasException || day.dayType === "Absent" || day.dayType === "UnpaidLeave") {
    return "bg-rose-100 text-rose-800 border-rose-200";
  }
  if (day.overtimeHours > 0) {
    return "bg-sky-500 text-white border-sky-600 font-semibold";
  }
  if (day.dayType === "PaidLeave" || day.dayType === "SickLeave") {
    return "bg-emerald-500 text-white border-emerald-600 font-semibold";
  }
  if (day.dayType === "PublicHoliday" || day.dayType === "HalfDayHoliday") {
    return "bg-violet-100 text-violet-800 border-violet-200 font-semibold";
  }
  if (day.dayType === "Weekend") {
    return "bg-slate-50 text-slate-400 border-slate-100";
  }
  return "bg-slate-100/90 text-slate-700 border-slate-200/80";
}

function getStatusTone(status: HrTimesheetSummaryDto["status"]): HrTone {
  if (status === "Approved") return "emerald";
  if (status === "Locked") return "slate";
  if (status === "Reviewed") return "amber";
  return "sky";
}

export function MonthlyTimesheetsTab({
  canManage,
  canApprove,
}: {
  canManage: boolean;
  canApprove: boolean;
}) {
  const queryClient = useQueryClient();
  const [year, setYear] = useState(2026);
  const [month, setMonth] = useState(8);
  const [branchId, setBranchId] = useState<string | null>(null);
  const [departmentId, setDepartmentId] = useState<string | null>(null);

  const [rebuildOpen, setRebuildOpen] = useState(false);
  const [rebuildEmpId, setRebuildEmpId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [approving, setApproving] = useState<HrTimesheetSummaryDto | null>(null);
  const [approveNote, setApproveNote] = useState("");
  const [rebuildErrors, setRebuildErrors] = useState<Record<string, string>>({});
  const [approveErrors, setApproveErrors] = useState<Record<string, string>>({});

  const branchesQuery = useQuery({
    queryKey: ["hr", "branches", { includeInactive: false }],
    queryFn: () => getHrBranches(false),
  });
  const departmentsQuery = useQuery({
    queryKey: ["hr", "departments", { branchFilter: branchId }],
    queryFn: () => getHrDepartments(branchId ?? undefined),
  });
  const employeesQuery = useQuery({
    queryKey: ["hr", "employees", "dropdown"],
    queryFn: () => getHrEmployees({ pageNumber: 1, pageSize: 200 }),
    enabled: rebuildOpen,
  });

  const timesheetsQuery = useQuery({
    queryKey: ["hr", "timesheets", { year, month, branchId, departmentId }],
    queryFn: () =>
      getHrTimesheets({
        year,
        month,
        branchId: branchId ?? undefined,
        departmentId: departmentId ?? undefined,
      }),
  });

  const rows = useMemo(() => timesheetsQuery.data ?? [], [timesheetsQuery.data]);
  const activeId = selectedId && rows.some((r) => r.id === selectedId)
    ? selectedId
    : (rows[0]?.id ?? null);

  const detailQuery = useQuery({
    queryKey: ["hr", "timesheets", "detail", activeId],
    queryFn: () => getHrTimesheetById(activeId!),
    enabled: Boolean(activeId),
  });

  const rebuildMutation = useMutation({
    mutationFn: () =>
      rebuildHrTimesheets({
        year,
        month,
        employeeId: rebuildEmpId || null,
        branchId: branchId || null,
      }),
    onSuccess: (list) => {
      setRebuildOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["hr", "timesheets"] });
      showGlobalToast({
        severity: "success",
        summary: "Puantaj Yeniden Hesaplandı",
        detail: `${list.length} personel puantajı güncellendi (kilitli kayıtlar korunur).`,
        life: 3000,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setRebuildErrors(mapValidationErrors(apiErr));
    },
  });

  const approveMutation = useMutation({
    mutationFn: () =>
      approveHrTimesheet(approving!.id, { notes: approveNote.trim() || null }),
    onSuccess: () => {
      setApproving(null);
      setApproveNote("");
      void queryClient.invalidateQueries({ queryKey: ["hr", "timesheets"] });
      showGlobalToast({
        severity: "success",
        summary: "Puantaj Onaylandı",
        detail: "Puantaj onay durumuna alındı.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setApproveErrors(mapValidationErrors(apiErr));
    },
  });

  const monthLabel =
    TR_MONTH_OPTIONS.find((m) => m.value === month)?.label ?? String(month);

  const columns: ErpColumnDef<HrTimesheetSummaryDto>[] = [
    { field: "employeeNumber", header: "Sicil", width: "6.5rem" },
    { field: "employeeFullName", header: "Personel", width: "12rem" },
    { field: "sgkWorkedDays", header: "SGK", align: "right" },
    { field: "sgkMissingDays", header: "Eksik", align: "right" },
    {
      field: "weekdayOvertimeHours",
      header: "FM (s)",
      align: "right",
      body: (r) =>
        formatNumber(
          r.weekdayOvertimeHours +
            r.weekendOvertimeHours +
            r.holidayOvertimeHours +
            r.nightOvertimeHours,
          1,
        ),
    },
    {
      field: "status",
      header: "Durum",
      align: "center",
      body: (r) => (
        <Tag
          value={TIMESHEET_STATUS_META[r.status].label}
          severity={TIMESHEET_STATUS_META[r.status].severity}
        />
      ),
    },
  ];

  const activeSummary = detailQuery.data?.summary;
  const activeDays = useMemo(() => detailQuery.data?.days ?? [], [detailQuery.data]);
  const overtimeDays = useMemo(
    () => activeDays.filter((d) => d.overtimeHours > 0),
    [activeDays],
  );
  const holidayDays = useMemo(
    () =>
      activeDays.filter(
        (d) =>
          d.dayType === "PublicHoliday" || d.dayType === "HalfDayHoliday",
      ),
    [activeDays],
  );
  const totalOt = activeSummary
    ? activeSummary.weekdayOvertimeHours +
      activeSummary.weekendOvertimeHours +
      activeSummary.holidayOvertimeHours +
      activeSummary.nightOvertimeHours
    : 0;

  if (timesheetsQuery.isError) {
    return (
      <QueryErrorState
        error={timesheetsQuery.error}
        entityName="Aylık Puantaj"
        onRetry={() => void timesheetsQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Üst Dönem Şeridi (Referans 3) */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="m-0 text-xl font-semibold tracking-tight text-slate-900">
            {monthLabel} {year}
          </h2>
          <HrPill tone="sky" icon="pi pi-sync">
            {rows.length} personel puantajı
          </HrPill>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <InputNumber
            value={year}
            onValueChange={(e) => setYear(e.value ?? 2026)}
            useGrouping={false}
            min={2020}
            max={2100}
            className="w-24"
          />
          <Dropdown
            value={month}
            options={TR_MONTH_OPTIONS}
            onChange={(e) => setMonth(e.value)}
            className="w-36"
          />
          <Dropdown
            value={branchId}
            options={(branchesQuery.data ?? []).map((b) => ({
              label: b.name,
              value: b.id,
            }))}
            onChange={(e) => {
              setBranchId(e.value ?? null);
              setDepartmentId(null);
            }}
            placeholder="Şube"
            showClear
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
            className="w-40"
          />
          {canManage ? (
            <Button
              type="button"
              label="Yeniden Hesapla"
              icon="pi pi-sync"
              size="small"
              onClick={() => {
                setRebuildEmpId(null);
                setRebuildOpen(true);
              }}
            />
          ) : null}
        </div>
      </div>

      {/* Ana Split Görünüm: Tablo + Degrade Kenarlıklı Spotlight Kartı */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-7">
          <ErpDataTable
            data={rows}
            columns={columns}
            dataKey="id"
            loading={timesheetsQuery.isLoading}
            exportFilename={`ik-puantaj-${year}-${month}`}
            searchPlaceholder="Personel ara..."
            onRowClick={(row) => setSelectedId(row.id)}
            rowActions={(row) => (
              <>
                <Button
                  type="button"
                  icon="pi pi-eye"
                  tooltip="Detayı Göster"
                  text
                  rounded
                  size="small"
                  onClick={() => setSelectedId(row.id)}
                />
                {canApprove &&
                row.status !== "Approved" &&
                row.status !== "Locked" ? (
                  <Button
                    type="button"
                    icon="pi pi-check-circle"
                    tooltip="Onayla"
                    severity="success"
                    text
                    rounded
                    size="small"
                    onClick={() => {
                      setApproving(row);
                      setApproveNote("");
                    }}
                  />
                ) : null}
              </>
            )}
          />

          {/* Seçili Personel 1–31 Günlük Takvim Şeridi */}
          {activeDays.length > 0 ? (
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700">
                  {activeSummary?.employeeFullName} — Günlük Takvim Şeridi
                </span>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-slate-300" />
                    Çalışılan
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-sky-500" />
                    Fazla mesai
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    İzin / Rapor
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-violet-400" />
                    Tatil
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-rose-400" />
                    Eksik / İstisna
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-11 lg:grid-cols-16">
                {activeDays.map((day) => {
                  const dayNum = Number(day.workDate.split("-")[2]);
                  return (
                    <div
                      key={day.id}
                      title={`${formatDate(day.workDate)} — ${day.sourceSummary ?? day.dayType} (${day.actualWorkedHours} sa${day.overtimeHours > 0 ? ` + ${day.overtimeHours} sa FM` : ""})`}
                      className={`flex h-9 items-center justify-center rounded-lg border text-xs tabular-nums transition-transform hover:scale-105 ${getDayCellClass(
                        day,
                      )}`}
                    >
                      {dayNum}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>

        {/* Sağ Degrade Kenarlıklı Puantaj Spotlight Kartı (Referans 3) */}
        <div className="xl:col-span-5">
          {activeSummary ? (
            <HrSpotlightCard
              icon="pi pi-calendar"
              title={`${activeSummary.employeeFullName ?? "Personel"} · ${monthLabel} ${year}`}
              headerRight={
                <HrPill tone={getStatusTone(activeSummary.status)} size="xs">
                  {TIMESHEET_STATUS_META[activeSummary.status].label}
                </HrPill>
              }
            >
              <div className="divide-y divide-slate-100 text-[13px]">
                <div className="flex items-center justify-between gap-2 py-2.5">
                  <div className="flex items-center gap-2 text-slate-700">
                    <i className="pi pi-id-card text-xs text-slate-400" />
                    <span>
                      Normal çalışma · {activeSummary.actualWorkedDays} gün ·{" "}
                      {formatNumber(activeSummary.normalWorkedHours, 1)} sa
                    </span>
                  </div>
                  <span className="font-mono text-xs text-slate-400">
                    {activeSummary.employeeNumber}
                  </span>
                </div>

                {overtimeDays.slice(0, 4).map((od) => (
                  <div
                    key={od.id}
                    className="flex items-center justify-between gap-2 py-2.5"
                  >
                    <div className="flex items-center gap-2 text-slate-700">
                      <i className="pi pi-clock text-xs text-slate-400" />
                      <span>
                        Fazla mesai · {formatDate(od.workDate)} ·{" "}
                        {formatNumber(od.overtimeHours, 1)} sa
                      </span>
                    </div>
                    <HrPill tone="sky" size="xs">
                      FM
                    </HrPill>
                  </div>
                ))}

                {holidayDays.slice(0, 3).map((hd) => (
                  <div
                    key={hd.id}
                    className="flex items-center justify-between gap-2 py-2.5"
                  >
                    <div className="flex items-center gap-2 text-slate-700">
                      <i className="pi pi-flag text-xs text-slate-400" />
                      <span className="truncate">
                        {hd.sourceSummary || "Resmî tatil"} ·{" "}
                        {formatDate(hd.workDate)}
                      </span>
                    </div>
                    <HrPill tone="violet" size="xs">
                      Tatil
                    </HrPill>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <HrPill tone="emerald">
                  SGK günü {activeSummary.sgkWorkedDays}
                </HrPill>
                <HrPill tone="slate">
                  Eksik gün {activeSummary.sgkMissingDays}
                </HrPill>
                <HrPill tone="sky">
                  Fazla mesai {formatNumber(totalOt, 1)} sa
                </HrPill>
              </div>

              <p className="m-0 mt-4 text-xs leading-relaxed text-slate-500">
                Her saat sözleşme kurallarından, çalışma saatlerinden, resmî
                tatillerden, onaylı izin ve fazla mesaiden yeniden kurulur.
              </p>

              {canApprove &&
              activeSummary.status !== "Approved" &&
              activeSummary.status !== "Locked" ? (
                <div className="mt-4 flex justify-end">
                  <Button
                    type="button"
                    label="Puantajı Onayla"
                    icon="pi pi-check"
                    size="small"
                    onClick={() => {
                      setApproving(activeSummary);
                      setApproveNote("");
                    }}
                  />
                </div>
              ) : null}
            </HrSpotlightCard>
          ) : (
            <div className="flex h-full min-h-[260px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/50 p-8 text-center">
              <i className="pi pi-calendar mb-2 text-2xl text-slate-300" />
              <p className="m-0 text-sm text-slate-500">
                Puantaj detayını görmek için listeden bir personel seçin veya
                dönemi yeniden hesaplayın.
              </p>
            </div>
          )}
        </div>
      </div>

      <DetailDrawer
        visible={rebuildOpen}
        onHide={() => {
          setRebuildErrors({});
          setRebuildOpen(false);
        }}
        title="Puantaj Yeniden Hesapla"
        subtitle={`${year} / ${monthLabel} dönemi için sözleşme, vardiya, tatil, izin ve devam kayıtları birleştirilir.`}
        saveLabel="Hesapla"
        saving={rebuildMutation.isPending}
        onSave={() => {
          setRebuildErrors({});
          rebuildMutation.mutate();
        }}
      >
        <div className="space-y-4">
          <FormErrorSummary errors={rebuildErrors} />
          <FormField
            label="Belirli Personel (Opsiyonel)"
            hint="Boş bırakılırsa seçili şubedeki veya tüm aktif personeller yeniden hesaplanır."
          >
            <Dropdown
              value={rebuildEmpId}
              options={(employeesQuery.data?.items ?? []).map((e) => ({
                label: `${e.employeeNumber} — ${e.fullName}`,
                value: e.id,
              }))}
              onChange={(e) => setRebuildEmpId(e.value ?? null)}
              filter
              showClear
              placeholder="Tüm personeller"
              className="w-full"
            />
          </FormField>
        </div>
      </DetailDrawer>

      <DetailDrawer
        visible={Boolean(approving)}
        onHide={() => {
          setApproveErrors({});
          setApproving(null);
        }}
        title="Puantaj Onayla"
        subtitle={approving?.employeeFullName ?? undefined}
        saveLabel="Onayla"
        saving={approveMutation.isPending}
        onSave={() => {
          setApproveErrors({});
          approveMutation.mutate();
        }}
      >
        <FormErrorSummary errors={approveErrors} />
        <FormField label="Onay Notu">
          <InputTextarea
            value={approveNote}
            onChange={(e) => setApproveNote(e.target.value)}
            rows={3}
            placeholder="İK kontrolü tamamlandı..."
            className="w-full"
          />
        </FormField>
      </DetailDrawer>
    </div>
  );
}
