"use client";

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Skeleton } from "primereact/skeleton";
import { PermissionGate } from "@/components/auth/PermissionGate";
import {
  HrFeatureCard,
  HrKpiStrip,
  HrLifecycleRow,
  HrPill,
  HrSegmentedControl,
} from "@/components/hr/HrUiPrimitives";
import type { HrKpiStripItem } from "@/components/hr/HrUiPrimitives";
import { useSmoothNavigate } from "@/components/layout/NavigationProgress";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { useAuth } from "@/features/auth/AuthContext";
import { getHrDashboard } from "@/features/hr/dashboard/api";
import { getHrExpiringItems } from "@/features/hr/employees/api";
import { getHrPayrollPeriods } from "@/features/hr/payroll/api";
import { PERMISSIONS } from "@/lib/constants";
import {
  formatCurrency,
  formatDate,
  formatNumber,
  formatPercent,
} from "@/lib/formatters";
import { TR_MONTH_OPTIONS } from "@/lib/hrConstants";

function HrDashboardContent() {
  const navigate = useSmoothNavigate();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const [selectedBranchId, setSelectedBranchId] = useState<string>("all");

  const canViewEmployees = can(PERMISSIONS.HrEmployeesView);
  const canViewPayroll = can(PERMISSIONS.HrPayrollView);

  const dashboardQuery = useQuery({
    queryKey: ["hr", "dashboard"],
    queryFn: getHrDashboard,
  });

  const expiringQuery = useQuery({
    queryKey: ["hr", "employees", "expiring-items", 30],
    queryFn: () => getHrExpiringItems(30),
    enabled: canViewEmployees,
  });

  const periodsQuery = useQuery({
    queryKey: ["hr", "payroll", "periods", { year: 2026 }],
    queryFn: () => getHrPayrollPeriods({ year: 2026 }),
    enabled: canViewPayroll,
  });

  const data = dashboardQuery.data;

  const branchOptions = useMemo(() => {
    const base = [{ value: "all", label: "Tüm şubeler" }];
    if (!data) return base;
    return [
      ...base,
      ...(data.headcountByBranch ?? []).map((b) => ({
        value: b.branchId,
        label: b.branchName,
      })),
    ];
  }, [data]);

  const displayedHeadcount = useMemo(() => {
    if (!data) return 0;
    if (selectedBranchId === "all") return data.totalActiveEmployees;
    return (
      (data.headcountByBranch ?? []).find((b) => b.branchId === selectedBranchId)
        ?.activeEmployees ?? data.totalActiveEmployees
    );
  }, [data, selectedBranchId]);

  const kpiItems = useMemo<HrKpiStripItem[]>(() => {
    if (!data) return [];
    const enpsFormatted =
      data.latestEnpsScore === null
        ? "-"
        : `${data.latestEnpsScore > 0 ? "+" : ""}${formatNumber(data.latestEnpsScore, 1)}`;
    const pendingApprovals =
      data.pendingLeaveRequests + data.pendingOvertimeRequests;
    const riskCount =
      data.pendingAssetReturns + data.expiringDocumentsOrCertificatesNext30Days;

    return [
      {
        key: "headcount",
        label: "Çalışan sayısı",
        value: formatNumber(displayedHeadcount, 0),
        sublabel: `+${data.onboardingEmployees} işe başlama`,
        icon: "pi pi-users",
        tone: "sky",
        onClick: canViewEmployees
          ? () => navigate("/hr/employees", "Personel Listesi")
          : undefined,
      },
      {
        key: "turnover",
        label: "Devir oranı, 12 ay",
        value: formatPercent(data.turnoverRatePercent, 1),
        sublabel: `${data.terminatedLast12Months} ayrılan personel`,
        icon: "pi pi-refresh",
        tone: "amber",
        onClick: () => navigate("/hr/lifecycle", "İşe Alım & Yaşam Döngüsü"),
      },
      {
        key: "absenteeism",
        label: "Devamsızlık oranı",
        value: formatPercent(data.absenteeismRatePercent, 1),
        sublabel: "planlı saatlerin",
        icon: "pi pi-calendar-times",
        tone: "violet",
        onClick: () => navigate("/hr/timesheets", "Puantaj & Vardiya"),
      },
      {
        key: "enps",
        label: "eNPS",
        value: enpsFormatted,
        sublabel: "çalışan bağlılık skoru",
        icon: "pi pi-check-circle",
        tone: "emerald",
        onClick: () => navigate("/hr/engagement", "Performans & Anketler"),
      },
      {
        key: "approvals",
        label: "Bekleyen onay",
        value: pendingApprovals,
        sublabel: `${data.pendingLeaveRequests} izin · ${data.pendingOvertimeRequests} mesai`,
        icon: "pi pi-clock",
        tone: "blue",
        onClick: () => navigate("/hr/leaves", "İzin Yönetimi"),
      },
      {
        key: "risks",
        label: "Zimmet & süre",
        value: riskCount,
        sublabel: `${data.pendingAssetReturns} iade · ${data.expiringDocumentsOrCertificatesNext30Days} belge`,
        icon: "pi pi-exclamation-triangle",
        tone: "rose",
        valueTone: riskCount > 0 ? "rose" : "emerald",
        onClick: () => navigate("/hr/assets", "Zimmet & Araç Takibi"),
      },
    ];
  }, [canViewEmployees, data, displayedHeadcount, navigate]);

  const maxDeptCount = useMemo(
    () =>
      Math.max(
        1,
        ...(data?.headcountByDepartment ?? []).map((d) => d.activeEmployees),
      ),
    [data],
  );

  const totalDeptCount = useMemo(
    () =>
      (data?.headcountByDepartment ?? []).reduce(
        (sum, d) => sum + d.activeEmployees,
        0,
      ) || 1,
    [data],
  );

  const chartData = useMemo(() => {
    const periods = (periodsQuery.data ?? [])
      .filter((p) => p.status !== "Cancelled")
      .sort((a, b) => a.month - b.month);

    if (periods.length > 0) {
      const maxVal = Math.max(1, ...periods.map((p) => p.totalEmployerCost));
      return {
        mode: "payroll" as const,
        maxVal,
        bars: periods.map((p) => ({
          key: p.id,
          label:
            TR_MONTH_OPTIONS.find((m) => m.value === p.month)?.label.slice(
              0,
              3,
            ) ?? String(p.month),
          primary: p.totalNetPayable,
          secondary: Math.max(0, p.totalEmployerCost - p.totalNetPayable),
          total: p.totalEmployerCost,
          tooltip: `${p.periodCode}: Net ${formatCurrency(p.totalNetPayable, "TRY", 0)} · Maliyet ${formatCurrency(p.totalEmployerCost, "TRY", 0)}`,
        })),
      };
    }

    const branches = data?.headcountByBranch ?? [];
    const maxVal = Math.max(1, ...branches.map((b) => b.activeEmployees));
    return {
      mode: "branch" as const,
      maxVal,
      bars: branches.map((b) => ({
        key: b.branchId,
        label: b.branchName,
        primary: b.activeEmployees,
        secondary: 0,
        total: b.activeEmployees,
        tooltip: `${b.branchName}: ${b.activeEmployees} aktif personel`,
      })),
    };
  }, [data, periodsQuery.data]);

  const nowQuarter = Math.floor(new Date().getMonth() / 3) + 1;
  const nowYear = new Date().getFullYear();

  if (dashboardQuery.isError) {
    return (
      <QueryErrorState
        error={dashboardQuery.error}
        entityName="İK Analitiği"
        onRetry={() => void dashboardQuery.refetch()}
        retrying={dashboardQuery.isFetching}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Üst Başlık ve Şube Segmented Filtre */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="m-0 text-[26px] font-semibold tracking-tight text-slate-900">
              İş gücü
            </h1>
            <span className="text-lg font-normal text-slate-500">
              {nowYear} {nowQuarter}. çeyrek
            </span>
            <HrPill tone="emerald" dot>
              Canlı
            </HrPill>
          </div>
          {data ? (
            <p className="m-0 mt-1 text-[13px] text-slate-500">
              <strong className="font-semibold text-slate-800">
                {data.totalActiveEmployees}
              </strong>{" "}
              personel · Son dönem{" "}
              <strong className="font-medium text-slate-700">
                {data.latestPayrollPeriodCode ?? "—"}
              </strong>
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {branchOptions.length > 1 ? (
            <HrSegmentedControl
              size="sm"
              options={branchOptions}
              value={selectedBranchId}
              onChange={setSelectedBranchId}
              ariaLabel="Şube filtresi"
            />
          ) : null}
          <Button
            type="button"
            icon="pi pi-refresh"
            severity="secondary"
            outlined
            rounded
            size="small"
            aria-label="Yenile"
            loading={dashboardQuery.isFetching}
            onClick={() => {
              void queryClient.invalidateQueries({ queryKey: ["hr", "dashboard"] });
              if (canViewEmployees) {
                void queryClient.invalidateQueries({
                  queryKey: ["hr", "employees", "expiring-items"],
                });
              }
              if (canViewPayroll) {
                void queryClient.invalidateQueries({
                  queryKey: ["hr", "payroll", "periods"],
                });
              }
            }}
          />
          {can(PERMISSIONS.HrPayrollSimulate) ? (
            <Button
              type="button"
              label="Bordro Simülatörü"
              icon="pi pi-calculator"
              size="small"
              onClick={() =>
                navigate("/hr/payroll/simulator", "2026 Bordro Simülatörü")
              }
            />
          ) : null}
        </div>
      </div>

      {dashboardQuery.isLoading || !data ? (
        <div className="space-y-4">
          <Skeleton height="7.5rem" borderRadius="16px" />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <Skeleton height="19rem" borderRadius="16px" className="lg:col-span-7" />
            <Skeleton height="19rem" borderRadius="16px" className="lg:col-span-5" />
          </div>
        </div>
      ) : (
        <>
          {/* 6 Sütunlu Tek Parça Üst Renkli KPI Şeridi */}
          <HrKpiStrip items={kpiItems} />

          {/* Orta Bento: Grafik + Yaşam Döngüsü */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="hr-card flex flex-col justify-between p-5 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11.5px] font-semibold uppercase tracking-[0.07em] text-slate-500">
                  {chartData.mode === "payroll"
                    ? "AYLIK BORDRO VE İŞVEREN MALİYETİ"
                    : "ŞUBE BAZLI PERSONEL DAĞILIMI"}
                </span>
                <div className="flex items-center gap-3 text-[11.5px] text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    {chartData.mode === "payroll" ? "Net ücret" : "Aktif çalışan"}
                  </span>
                  {chartData.mode === "payroll" ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-rose-400" />
                      Vergi & SGK
                    </span>
                  ) : null}
                </div>
              </div>

              {chartData.bars.length === 0 ? (
                <div className="flex h-44 items-center justify-center text-sm text-slate-400">
                  Henüz grafik verisi bulunmuyor.
                </div>
              ) : (
                <div className="mt-6 flex h-44 items-end gap-2.5 px-1 sm:gap-3.5">
                  {chartData.bars.map((bar, idx) => {
                    const isRecent = idx >= chartData.bars.length - 3;
                    const primaryPct = Math.max(
                      10,
                      Math.round((bar.primary / chartData.maxVal) * 100),
                    );
                    const secondaryPct =
                      bar.secondary > 0
                        ? Math.max(
                            8,
                            Math.round((bar.secondary / chartData.maxVal) * 100),
                          )
                        : 0;
                    return (
                      <div
                        key={bar.key}
                        title={bar.tooltip}
                        className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                      >
                        <div className="flex w-full max-w-[44px] flex-1 flex-col items-stretch justify-end gap-1">
                          <div
                            className={`w-full rounded-md transition-all ${
                              isRecent
                                ? "bg-emerald-500 group-hover:bg-emerald-600"
                                : "bg-emerald-300/80 group-hover:bg-emerald-400"
                            }`}
                            style={{ height: `${Math.min(primaryPct, 65)}%` }}
                          />
                          {secondaryPct > 0 ? (
                            <div
                              className={`w-full rounded-md transition-all ${
                                isRecent
                                  ? "bg-rose-500 group-hover:bg-rose-600"
                                  : "bg-rose-300/80 group-hover:bg-rose-400"
                              }`}
                              style={{ height: `${Math.min(secondaryPct, 32)}%` }}
                            />
                          ) : null}
                        </div>
                        <span
                          className={`max-w-full truncate text-[11px] ${
                            isRecent
                              ? "font-semibold text-slate-900"
                              : "text-slate-400"
                          }`}
                        >
                          {bar.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Son Bordro Kompakt Şerit */}
              <div className="mt-5 grid grid-cols-3 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs">
                <div>
                  <span className="block text-slate-500">Son Bordro Brüt</span>
                  <strong className="mt-0.5 block text-sm font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(data.latestPayrollGrossTotal, "TRY", 0)}
                  </strong>
                </div>
                <div>
                  <span className="block text-slate-500">Net Ödenecek</span>
                  <strong className="mt-0.5 block text-sm font-semibold text-emerald-700 tabular-nums">
                    {formatCurrency(data.latestPayrollNetTotal, "TRY", 0)}
                  </strong>
                </div>
                <div>
                  <span className="block text-slate-500">İşveren Maliyeti</span>
                  <strong className="mt-0.5 block text-sm font-semibold text-blue-700 tabular-nums">
                    {formatCurrency(data.latestPayrollEmployerCostTotal, "TRY", 0)}
                  </strong>
                </div>
              </div>
            </div>

            <div className="hr-card p-5 lg:col-span-5">
              <div className="mb-3.5 text-[11.5px] font-semibold uppercase tracking-[0.07em] text-slate-500">
                YAŞAM DÖNGÜSÜ ŞU AN
              </div>
              <div className="space-y-2.5">
                <HrLifecycleRow
                  title="İşe alım"
                  count={data.openJobOpenings}
                  countLabel="açık pozisyon"
                  tone="sky"
                  meta={
                    <>
                      <strong className="font-semibold text-sky-700">
                        {data.pendingCandidates}
                      </strong>{" "}
                      aday süreçte
                    </>
                  }
                  onClick={() =>
                    navigate("/hr/lifecycle", "İşe Alım & Yaşam Döngüsü")
                  }
                />
                <HrLifecycleRow
                  title="İşe başlama"
                  count={data.onboardingEmployees}
                  countLabel="süren"
                  tone="emerald"
                  progressPercent={
                    data.totalActiveEmployees > 0
                      ? Math.min(
                          100,
                          Math.max(
                            18,
                            Math.round(
                              (data.onboardingEmployees /
                                Math.max(1, data.onboardingEmployees + 4)) *
                                100,
                            ),
                          ),
                        )
                      : 0
                  }
                  meta="Onboarding kontrol listeleri aktif"
                  onClick={
                    canViewEmployees
                      ? () => navigate("/hr/employees", "Personel Listesi")
                      : undefined
                  }
                />
                <HrLifecycleRow
                  title="İhbar sürecinde"
                  count={data.noticePeriodEmployees}
                  countLabel="personel"
                  tone="amber"
                  meta={`Son 12 ay ayrılan: ${data.terminatedLast12Months} kişi`}
                  onClick={() =>
                    navigate("/hr/lifecycle", "İşe Alım & Yaşam Döngüsü")
                  }
                />
                <HrLifecycleRow
                  title="Zimmet & belge takibi"
                  count={data.pendingAssetReturns}
                  countLabel="iade bekleyen"
                  tone="rose"
                  meta={
                    <>
                      <strong className="font-semibold text-rose-600">
                        {data.expiringDocumentsOrCertificatesNext30Days}
                      </strong>{" "}
                      belge / sertifika 30 gün içinde doluyor
                    </>
                  }
                  onClick={() => navigate("/hr/assets", "Zimmet & Araç Takibi")}
                />
              </div>
            </div>
          </div>

          {/* Departman Dağılım Tablosu */}
          <div className="hr-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <h2 className="m-0 text-[13px] font-semibold text-slate-900">
                Departman Dağılımı
              </h2>
              <HrPill tone="slate" size="xs">
                {(data.headcountByDepartment ?? []).length} departman
              </HrPill>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-slate-100 text-[11.5px] font-medium text-slate-500">
                    <th className="px-5 py-2.5">Departman</th>
                    <th className="px-4 py-2.5 text-right">Kişi</th>
                    <th className="px-4 py-2.5">Şirket Payı</th>
                    <th className="px-5 py-2.5 text-right">Yoğunluk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(data.headcountByDepartment ?? []).length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-5 py-6 text-center text-sm text-slate-400"
                      >
                        Departman verisi bulunmuyor.
                      </td>
                    </tr>
                  ) : (
                    (data.headcountByDepartment ?? []).map((dept) => {
                      const sharePct = Math.round(
                        (dept.activeEmployees / totalDeptCount) * 100,
                      );
                      const relPct = Math.round(
                        (dept.activeEmployees / maxDeptCount) * 100,
                      );
                      return (
                        <tr
                          key={dept.departmentId}
                          className="transition-colors hover:bg-slate-50/70"
                        >
                          <td className="px-5 py-3 font-medium text-slate-900">
                            {dept.departmentName}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-slate-800 tabular-nums">
                            {dept.activeEmployees}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex max-w-xs items-center gap-2.5">
                              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className={`h-full rounded-full ${
                                    sharePct >= 35
                                      ? "bg-rose-400"
                                      : sharePct >= 20
                                        ? "bg-sky-500"
                                        : "bg-emerald-500"
                                  }`}
                                  style={{ width: `${Math.max(4, relPct)}%` }}
                                />
                              </div>
                              <span className="w-10 text-xs font-medium text-slate-600 tabular-nums">
                                %{sharePct}
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-3 text-right">
                            <HrPill
                              tone={
                                sharePct >= 35
                                  ? "rose"
                                  : sharePct >= 20
                                    ? "sky"
                                    : "emerald"
                              }
                              size="xs"
                            >
                              {sharePct >= 35
                                ? "Yüksek"
                                : sharePct >= 20
                                  ? "Orta"
                                  : "Dengeli"}
                            </HrPill>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Süresi Yaklaşanlar (varsa kompakt uyarı kartı) */}
          {canViewEmployees && (expiringQuery.data ?? []).length > 0 ? (
            <div className="hr-card p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="m-0 text-[13px] font-semibold text-slate-900">
                  Yaklaşan Belge & Sertifika Süreleri
                </h2>
                <Button
                  type="button"
                  label="Tümünü gör"
                  text
                  size="small"
                  onClick={() => navigate("/hr/employees", "Personel Listesi")}
                />
              </div>
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
                {(expiringQuery.data ?? []).slice(0, 6).map((item) => (
                  <button
                    key={`${item.itemType}-${item.itemId}`}
                    type="button"
                    onClick={() =>
                      navigate(
                        `/hr/employees/${item.employeeId}`,
                        item.employeeFullName,
                      )
                    }
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-amber-200/70 bg-amber-50/50 px-3.5 py-2.5 text-left transition-colors hover:bg-amber-50"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-slate-900">
                        {item.title}
                      </div>
                      <div className="truncate text-[11px] text-slate-600">
                        {item.employeeFullName} · {formatDate(item.expiryDate)}
                      </div>
                    </div>
                    <HrPill
                      tone={item.daysRemaining <= 7 ? "rose" : "amber"}
                      size="xs"
                    >
                      {item.daysRemaining} gün
                    </HrPill>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {/* Modül Hızlı Erişim Izgarası (Referans 9 Stili) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <HrFeatureCard
              icon="pi pi-file-edit"
              title="Organizasyon & şablonlar"
              description="Şubeler, departmanlar, pozisyonlar, çalışma saatleri ve resmî tatiller."
              onClick={() => navigate("/hr/organization", "Organizasyon Yapısı")}
            />
            <HrFeatureCard
              icon="pi pi-clock"
              title="Puantaj & fazla mesai"
              description="Aylık SGK puantajı, vardiya planları, devam istisnaları ve onaylar."
              onClick={() => navigate("/hr/timesheets", "Puantaj & Vardiya")}
            />
            <HrFeatureCard
              icon="pi pi-calendar-minus"
              title="İzin & hak ediş"
              description="4857 uyumlu yaş/kıdem kuralları, bakiye ve ekip uygunluğu kontrolü."
              onClick={() => navigate("/hr/leaves", "İzin Yönetimi")}
            />
            <HrFeatureCard
              icon="pi pi-wallet"
              title="Bordro & kesintiler"
              description="Dönemlik hesaplama, icra/avans kesintileri, PDF pusula ve Excel özet."
              onClick={() => navigate("/hr/payroll", "Bordro & Kesintiler")}
            />
            <HrFeatureCard
              icon="pi pi-building-columns"
              title="Finans & yevmiye"
              description="Dengeli muhasebe fişleri, şube giderleri ve IBAN ödeme listeleri."
              onClick={() => navigate("/hr/finance", "Finans & Muhasebe")}
            />
            <HrFeatureCard
              icon="pi pi-star"
              title="Anket & eNPS"
              description="Departman bazlı anonim koşullu nabız ve bağlılık anketleri."
              onClick={() => navigate("/hr/engagement", "Performans & Anketler")}
            />
          </div>
        </>
      )}
    </div>
  );
}

export default function HrDashboardPage() {
  return (
    <PermissionGate permission={PERMISSIONS.HrDashboardView} pageLevel>
      <HrDashboardContent />
    </PermissionGate>
  );
}
