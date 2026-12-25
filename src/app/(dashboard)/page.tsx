"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { ProgressBar } from "primereact/progressbar";
import { Skeleton } from "primereact/skeleton";
import { TabPanel, TabView } from "primereact/tabview";
import { Tag } from "primereact/tag";
import { PermissionGate } from "@/components/auth/PermissionGate";
import { useSmoothNavigate } from "@/components/layout/NavigationProgress";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import {
  getDashboardAlerts,
  getDashboardSummary,
} from "@/features/export/dashboard/api";
import {
  ALERT_SEVERITY_META,
  ORDER_STATUS_META,
  PERMISSIONS,
} from "@/lib/constants";
import { formatCurrency, formatDate } from "@/lib/formatters";
import type { AlertItemDto } from "@/types/api";

function resolveAlertRoute(alert: AlertItemDto): string {
  switch (alert.category) {
    case "RiskLimit":
      return "/export/customers";
    case "IbkbDeadline":
      return "/export/ibkb";
    default:
      return `/export/orders/${alert.referenceId}`;
  }
}

function AlertsList({
  items,
  emptyText,
  onNavigate,
}: {
  items: AlertItemDto[];
  emptyText: string;
  onNavigate: (href: string) => void;
}) {
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/70 py-10 text-center">
        <i className="pi pi-check-circle mb-2 text-xl text-emerald-500" />
        <p className="m-0 text-sm text-slate-600">{emptyText}</p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-slate-100">
      {items.map((alert, idx) => (
        <div
          key={`${alert.category}-${alert.referenceId}-${idx}`}
          className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-blue-700">
                {alert.referenceCode}
              </span>
              <Tag
                value={ALERT_SEVERITY_META[alert.severity].label}
                severity={ALERT_SEVERITY_META[alert.severity].severity}
                className="text-[10px]"
              />
              {alert.dueDate ? (
                <span className="text-[11px] text-slate-400 tabular-nums">
                  Vade / Tarih: {formatDate(alert.dueDate)}
                </span>
              ) : null}
            </div>
            <p className="m-0 text-sm font-medium text-slate-800">
              {alert.title}
            </p>
            <p className="m-0 text-xs text-slate-500">{alert.message}</p>
          </div>
          <Button
            type="button"
            label="İncele"
            icon="pi pi-arrow-right"
            iconPos="right"
            size="small"
            severity="secondary"
            outlined
            onClick={() => onNavigate(resolveAlertRoute(alert))}
            className="shrink-0 self-start sm:self-center"
          />
        </div>
      ))}
    </div>
  );
}

function DashboardContent() {
  const navigate = useSmoothNavigate();

  const summaryQuery = useQuery({
    queryKey: ["export", "dashboard", "summary"],
    queryFn: getDashboardSummary,
  });

  const alertsQuery = useQuery({
    queryKey: ["export", "dashboard", "alerts"],
    queryFn: getDashboardAlerts,
  });

  const summary = summaryQuery.data;
  const alerts = alertsQuery.data;

  const [manualAlertTab, setManualAlertTab] = useState<number | null>(null);
  const [highlightToken, setHighlightToken] = useState(0);
  const highlightAlerts = highlightToken > 0;

  const firstNonEmptyTabIndex = useMemo(() => {
    if (!alerts) return 0;
    const counts = [
      alerts.missingDocuments.length,
      alerts.upcomingAndOverduePayments.length,
      alerts.ibkbDeadlines.length,
      alerts.riskLimitAlerts.length,
      alerts.loadingThisWeek.length,
      alerts.lcExpiryAlerts.length,
      alerts.expiringProformas.length,
    ];
    const idx = counts.findIndex((c) => c > 0);
    return idx === -1 ? 0 : idx;
  }, [alerts]);

  const activeAlertTab = manualAlertTab ?? firstNonEmptyTabIndex;

  const focusAlertsSection = useCallback(() => {
    setManualAlertTab(null);
    document
      .getElementById("critical-alerts-section")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
    setHighlightToken((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (highlightToken === 0) return;
    const timer = window.setTimeout(() => {
      setHighlightToken(0);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [highlightToken]);

  useEffect(() => {
    const handleFocusEvent = () => {
      focusAlertsSection();
    };

    window.addEventListener("erp:focus-alerts", handleFocusEvent);

    let mountTimer: number | null = null;
    if (window.location.hash === "#critical-alerts-section") {
      mountTimer = window.setTimeout(() => {
        focusAlertsSection();
      }, 80);
    }

    return () => {
      window.removeEventListener("erp:focus-alerts", handleFocusEvent);
      if (mountTimer !== null) {
        window.clearTimeout(mountTimer);
      }
    };
  }, [focusAlertsSection]);

  if (summaryQuery.isError && !summary) {
    return (
      <QueryErrorState
        error={summaryQuery.error}
        entityName="İhracat Özet"
        onRetry={() => {
          void summaryQuery.refetch();
          void alertsQuery.refetch();
        }}
        retrying={summaryQuery.isFetching || alertsQuery.isFetching}
      />
    );
  }

  const kpiCards = [
    {
      id: "active-orders",
      title: "Aktif Sipariş",
      value: summary?.totalActiveOrders ?? 0,
      icon: "pi pi-shopping-bag",
      tone: "bg-blue-50 text-blue-600",
      onClick: () => navigate("/export/orders", "Siparişler"),
    },
    {
      id: "closed-orders",
      title: "Kapalı Sipariş",
      value: summary?.totalClosedOrders ?? 0,
      icon: "pi pi-check-square",
      tone: "bg-emerald-50 text-emerald-600",
      onClick: () => navigate("/export/orders?status=Closed", "Siparişler"),
    },
    {
      id: "customers",
      title: "Müşteri Sayısı",
      value: summary?.totalCustomers ?? 0,
      icon: "pi pi-users",
      tone: "bg-indigo-50 text-indigo-600",
      onClick: () => navigate("/export/customers", "Müşteriler"),
    },
    {
      id: "open-samples",
      title: "Açık Numune",
      value: summary?.openSamplesCount ?? 0,
      icon: "pi pi-box",
      tone: "bg-violet-50 text-violet-600",
      onClick: () => navigate("/export/samples", "Numuneler"),
    },
    {
      id: "month-shipments",
      title: "Bu Ay Sevkiyat",
      value: summary?.thisMonthShipmentsCount ?? 0,
      icon: "pi pi-truck",
      tone: "bg-cyan-50 text-cyan-600",
      onClick: () => navigate("/export/kanban", "Kanban Panosu"),
    },
    {
      id: "critical-alerts",
      title: "Kritik Uyarı",
      value: summary?.criticalAlertsCount ?? 0,
      icon: "pi pi-exclamation-triangle",
      tone:
        (summary?.criticalAlertsCount ?? 0) > 0
          ? "bg-red-50 text-red-600"
          : "bg-slate-100 text-slate-500",
      onClick: () => {
        focusAlertsSection();
      },
    },
  ];

  const tabHeader = (title: string, count: number, danger = false) => (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium">
      <span>{title}</span>
      <span
        className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
          count > 0
            ? danger
              ? "bg-red-100 text-red-700"
              : "bg-amber-100 text-amber-800"
            : "bg-slate-100 text-slate-500"
        }`}
      >
        {count}
      </span>
    </span>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="m-0 text-xl font-semibold tracking-tight text-slate-900">
            İhracat Genel Özet
          </h1>
          <p className="m-0 mt-1 text-sm text-slate-500">
            Canlı sipariş hacimleri, Kanban aşama dağılımı ve kritik takip
            uyarıları.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            label="Kanban Panosu"
            icon="pi pi-objects-column"
            severity="secondary"
            outlined
            size="small"
            onClick={() => navigate("/export/kanban", "Kanban Panosu")}
          />
          <Button
            type="button"
            label="Yenile"
            icon="pi pi-refresh"
            severity="secondary"
            outlined
            size="small"
            loading={summaryQuery.isFetching || alertsQuery.isFetching}
            onClick={() => {
              void summaryQuery.refetch();
              void alertsQuery.refetch();
            }}
          />
        </div>
      </div>

      {/* KPI Kartları */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {kpiCards.map((card) => (
          <button
            key={card.id}
            type="button"
            onClick={card.onClick}
            className="flex cursor-pointer items-start justify-between rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-blue-300 hover:bg-slate-50/40"
          >
            <div className="min-w-0">
              <p className="m-0 text-[11px] font-medium uppercase tracking-wide text-slate-500">
                {card.title}
              </p>
              {summaryQuery.isLoading ? (
                <Skeleton width="3.5rem" height="1.75rem" className="mt-2" />
              ) : (
                <p className="m-0 mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                  {card.value}
                </p>
              )}
            </div>
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${card.tone}`}
            >
              <i className={`${card.icon} text-sm`} />
            </span>
          </button>
        ))}
      </section>

      {/* Döviz Bazlı Hacim Özeti */}
      <section className="space-y-3">
        <h2 className="m-0 text-base font-semibold text-slate-900">
          Döviz Bazlı Sipariş ve Tahsilat Hacmi
        </h2>

        {summaryQuery.isLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <Skeleton width="4rem" height="1.25rem" />
                <Skeleton width="100%" height="2.5rem" className="mt-3" />
              </div>
            ))}
          </div>
        ) : (summary?.volumeByCurrency?.length ?? 0) === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Henüz kayıtlı sipariş hacmi bulunmuyor.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {summary!.volumeByCurrency.map((vol) => {
              const collectedRatio =
                vol.totalOrderAmount > 0
                  ? Math.min(
                      100,
                      Math.round(
                        (vol.totalCollected / vol.totalOrderAmount) * 100,
                      ),
                    )
                  : 0;
              return (
                <div
                  key={vol.currency}
                  className="rounded-xl border border-slate-200 bg-white p-5"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                      {vol.currency}
                    </span>
                    <span className="text-xs font-medium text-emerald-700 tabular-nums">
                      %{collectedRatio} tahsil edildi
                    </span>
                  </div>
                  <p className="m-0 mt-3 text-xl font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(vol.totalOrderAmount, vol.currency)}
                  </p>
                  <ProgressBar
                    value={collectedRatio}
                    showValue={false}
                    style={{ height: "6px" }}
                    className="mt-3"
                  />
                  <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                    <span>
                      Tahsil:{" "}
                      <strong className="text-slate-700 tabular-nums">
                        {formatCurrency(vol.totalCollected, vol.currency)}
                      </strong>
                    </span>
                    <span>
                      Bekleyen:{" "}
                      <strong className="text-amber-700 tabular-nums">
                        {formatCurrency(vol.totalPending, vol.currency)}
                      </strong>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 8 Aşama Dağılımı */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="m-0 text-base font-semibold text-slate-900">
            Sipariş Aşama Dağılımı
          </h2>
          <Button
            type="button"
            label="Kanban Görünümü"
            text
            size="small"
            icon="pi pi-arrow-right"
            iconPos="right"
            onClick={() => navigate("/export/kanban", "Kanban Panosu")}
          />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
          {(summary?.ordersByStatus ?? []).map((st) => {
            const meta = ORDER_STATUS_META[st.status];
            return (
              <button
                key={st.status}
                type="button"
                onClick={() =>
                  navigate(`/export/orders?status=${st.status}`, st.title)
                }
                className={`cursor-pointer rounded-xl border border-slate-200 border-t-4 bg-white p-3.5 text-left transition-colors hover:border-blue-300 ${meta?.accentClass ?? ""}`}
              >
                <p className="m-0 truncate text-[11px] font-medium text-slate-500">
                  {st.title}
                </p>
                <p className="m-0 mt-1 text-xl font-semibold text-slate-900 tabular-nums">
                  {st.count}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Kritik Uyarı Merkezi */}
      <section
        id="critical-alerts-section"
        className={`scroll-mt-20 rounded-xl border bg-white p-5 transition-shadow duration-300 ${
          highlightAlerts
            ? "border-blue-300 ring-2 ring-blue-400/70"
            : "border-slate-200"
        }`}
      >
        <div className="mb-3">
          <h2 className="m-0 text-base font-semibold text-slate-900">
            Kritik Uyarı Merkezi
          </h2>
          <p className="m-0 mt-0.5 text-xs text-slate-500">
            Termin, eksik evrak, ödeme vadesi, müşteri risk limiti, 180 gün İBKB
            ve akreditif uyarıları.
          </p>
        </div>

        {alertsQuery.isLoading ? (
          <div className="space-y-2 py-4">
            <Skeleton height="2.5rem" />
            <Skeleton height="2.5rem" />
            <Skeleton height="2.5rem" />
          </div>
        ) : alerts ? (
          <TabView
            scrollable
            activeIndex={activeAlertTab}
            onTabChange={(e) => setManualAlertTab(e.index)}
          >
            <TabPanel
              header={tabHeader(
                "Eksik Evrak",
                alerts.missingDocuments.length,
                true,
              )}
            >
              <AlertsList
                items={alerts.missingDocuments}
                emptyText="Eksik evrak uyarısı olan sipariş yok."
                onNavigate={(href) => navigate(href, "Detay")}
              />
            </TabPanel>
            <TabPanel
              header={tabHeader(
                "Ödeme Vadesi",
                alerts.upcomingAndOverduePayments.length,
                true,
              )}
            >
              <AlertsList
                items={alerts.upcomingAndOverduePayments}
                emptyText="Yaklaşan veya gecikmiş ödeme bulunmuyor."
                onNavigate={(href) => navigate(href, "Detay")}
              />
            </TabPanel>
            <TabPanel
              header={tabHeader(
                "İBKB 180 Gün",
                alerts.ibkbDeadlines.length,
                true,
              )}
            >
              <AlertsList
                items={alerts.ibkbDeadlines}
                emptyText="30 gün içinde vadesi dolacak İBKB/DAB kaydı yok."
                onNavigate={(href) => navigate(href, "Detay")}
              />
            </TabPanel>
            <TabPanel
              header={tabHeader(
                "Risk Limiti",
                alerts.riskLimitAlerts.length,
                true,
              )}
            >
              <AlertsList
                items={alerts.riskLimitAlerts}
                emptyText="Risk limitine yaklaşan veya aşan müşteri yok."
                onNavigate={(href) => navigate(href, "Detay")}
              />
            </TabPanel>
            <TabPanel
              header={tabHeader(
                "Bu Hafta Yükleme",
                alerts.loadingThisWeek.length,
              )}
            >
              <AlertsList
                items={alerts.loadingThisWeek}
                emptyText="Önümüzdeki 7 gün içinde yüklenecek sipariş yok."
                onNavigate={(href) => navigate(href, "Detay")}
              />
            </TabPanel>
            <TabPanel
              header={tabHeader("L/C Vadesi", alerts.lcExpiryAlerts.length)}
            >
              <AlertsList
                items={alerts.lcExpiryAlerts}
                emptyText="14 gün içinde vadesi dolacak akreditif yok."
                onNavigate={(href) => navigate(href, "Detay")}
              />
            </TabPanel>
            <TabPanel
              header={tabHeader(
                "Proforma Süresi",
                alerts.expiringProformas.length,
              )}
            >
              <AlertsList
                items={alerts.expiringProformas}
                emptyText="5 gün içinde geçerliliği bitecek proforma yok."
                onNavigate={(href) => navigate(href, "Detay")}
              />
            </TabPanel>
          </TabView>
        ) : null}
      </section>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <PermissionGate permission={PERMISSIONS.ExportDashboardView} pageLevel>
      <DashboardContent />
    </PermissionGate>
  );
}
