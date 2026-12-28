"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { ProgressBar } from "primereact/progressbar";
import { Skeleton } from "primereact/skeleton";
import { TabPanel, TabView } from "primereact/tabview";
import { Tag } from "primereact/tag";
import { PermissionGate } from "@/components/auth/PermissionGate";
import { useSmoothNavigate } from "@/components/layout/NavigationProgress";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { useAuth } from "@/features/auth/AuthContext";
import {
  getDashboardAlerts,
  getDashboardSummary,
} from "@/features/export/dashboard/api";
import { CreateOrderDrawer } from "@/features/export/orders/CreateOrderDrawer";
import { ALERT_SEVERITY_META, PERMISSIONS } from "@/lib/constants";
import { formatCurrency, formatDate } from "@/lib/formatters";
import type { AlertItemDto, ExportOrderStatus } from "@/types/api";

interface PipelineStageMeta {
  icon: string;
  iconClass: string;
  hoverBorderClass: string;
}

const PIPELINE_STAGE_META: Record<ExportOrderStatus, PipelineStageMeta> = {
  Quote: {
    icon: "pi pi-file-edit",
    iconClass: "bg-sky-50 text-sky-600",
    hoverBorderClass: "hover:border-sky-300",
  },
  ConfirmedOrder: {
    icon: "pi pi-verified",
    iconClass: "bg-blue-50 text-blue-600",
    hoverBorderClass: "hover:border-blue-300",
  },
  InProductionOrWarehouse: {
    icon: "pi pi-box",
    iconClass: "bg-indigo-50 text-indigo-600",
    hoverBorderClass: "hover:border-indigo-300",
  },
  DocumentsReady: {
    icon: "pi pi-folder-open",
    iconClass: "bg-teal-50 text-teal-600",
    hoverBorderClass: "hover:border-teal-300",
  },
  InCustoms: {
    icon: "pi pi-building",
    iconClass: "bg-amber-50 text-amber-600",
    hoverBorderClass: "hover:border-amber-300",
  },
  InTransit: {
    icon: "pi pi-truck",
    iconClass: "bg-violet-50 text-violet-600",
    hoverBorderClass: "hover:border-violet-300",
  },
  AwaitingPayment: {
    icon: "pi pi-wallet",
    iconClass: "bg-orange-50 text-orange-600",
    hoverBorderClass: "hover:border-orange-300",
  },
  Closed: {
    icon: "pi pi-check-circle",
    iconClass: "bg-emerald-50 text-emerald-600",
    hoverBorderClass: "hover:border-emerald-300",
  },
};

const FALLBACK_STAGE_META: PipelineStageMeta = {
  icon: "pi pi-circle",
  iconClass: "bg-slate-100 text-slate-500",
  hoverBorderClass: "hover:border-slate-300",
};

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
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-emerald-200 bg-emerald-50/50 py-10 text-center">
        <i className="pi pi-check-circle mb-2 text-2xl text-emerald-600" />
        <p className="m-0 text-sm font-medium text-emerald-900">{emptyText}</p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-slate-100">
      {items.map((alert, idx) => (
        <div
          key={`${alert.category}-${alert.referenceId}-${idx}`}
          className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-blue-700">
                {alert.referenceCode}
              </span>
              <Tag
                value={ALERT_SEVERITY_META[alert.severity].label}
                severity={ALERT_SEVERITY_META[alert.severity].severity}
                className="text-[11px]"
              />
              {alert.dueDate ? (
                <span className="text-xs text-slate-500 tabular-nums">
                  Son Tarih: {formatDate(alert.dueDate)}
                </span>
              ) : null}
            </div>
            <p className="m-0 text-sm font-semibold text-slate-900">
              {alert.title}
            </p>
            <p className="m-0 text-sm text-slate-600">{alert.message}</p>
          </div>
          <Button
            type="button"
            label="Detaya Git"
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
  const queryClient = useQueryClient();
  const { can } = useAuth();

  const [createOpen, setCreateOpen] = useState(false);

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
        entityName="İhracat Özeti"
        onRetry={() => {
          void summaryQuery.refetch();
          void alertsQuery.refetch();
        }}
        retrying={summaryQuery.isFetching || alertsQuery.isFetching}
      />
    );
  }

  const canCreateOrder = can(PERMISSIONS.ExportOrdersCreate);

  const quickActions = [
    {
      id: "orders",
      title: "Siparişler",
      description: "Tüm siparişleri görüntüle ve düzenle",
      icon: "pi pi-shopping-bag",
      iconClass: "bg-blue-50 text-blue-700",
      href: "/export/orders",
      visible: can(PERMISSIONS.ExportOrdersView),
    },
    {
      id: "kanban",
      title: "Sipariş Takip Panosu",
      description: "Aşamalara göre sürükleyerek takip et",
      icon: "pi pi-objects-column",
      iconClass: "bg-indigo-50 text-indigo-700",
      href: "/export/kanban",
      visible: can(PERMISSIONS.ExportOrdersView),
    },
    {
      id: "customers",
      title: "Müşteriler",
      description: "Müşteri kartları ve risk limitleri",
      icon: "pi pi-users",
      iconClass: "bg-emerald-50 text-emerald-700",
      href: "/export/customers",
      visible: can(PERMISSIONS.ExportCustomersView),
    },
    {
      id: "samples",
      title: "Numuneler",
      description: "Numune takibi ve siparişe dönüştürme",
      icon: "pi pi-box",
      iconClass: "bg-violet-50 text-violet-700",
      href: "/export/samples",
      visible: can(PERMISSIONS.ExportSamplesView),
    },
  ].filter((item) => item.visible);

  const criticalCount = summary?.criticalAlertsCount ?? 0;

  const pipelineStages = summary?.ordersByStatus ?? [];
  const totalPipelineOrders = pipelineStages.reduce(
    (sum, item) => sum + item.count,
    0,
  );

  const summaryCards = [
    {
      id: "active-orders",
      title: "Devam Eden Sipariş",
      helper: "Hazırlanan ve yoldaki siparişler",
      value: summary?.totalActiveOrders ?? 0,
      icon: "pi pi-shopping-bag",
      tone: "bg-blue-50 text-blue-700",
      cardClass: "border-slate-200 bg-white hover:border-blue-300",
      onClick: () => navigate("/export/orders", "Siparişler"),
    },
    {
      id: "closed-orders",
      title: "Tamamlanan Sipariş",
      helper: "Kapanmış ve teslim edilmiş",
      value: summary?.totalClosedOrders ?? 0,
      icon: "pi pi-check-circle",
      tone: "bg-emerald-50 text-emerald-700",
      cardClass: "border-slate-200 bg-white hover:border-emerald-300",
      onClick: () => navigate("/export/orders?status=Closed", "Siparişler"),
    },
    {
      id: "customers",
      title: "Kayıtlı Müşteri",
      helper: "Aktif yurt dışı firmalar",
      value: summary?.totalCustomers ?? 0,
      icon: "pi pi-users",
      tone: "bg-indigo-50 text-indigo-700",
      cardClass: "border-slate-200 bg-white hover:border-indigo-300",
      onClick: () => navigate("/export/customers", "Müşteriler"),
    },
    {
      id: "open-samples",
      title: "Bekleyen Numune",
      helper: "Onay bekleyen numune kayıtları",
      value: summary?.openSamplesCount ?? 0,
      icon: "pi pi-box",
      tone: "bg-violet-50 text-violet-700",
      cardClass: "border-slate-200 bg-white hover:border-violet-300",
      onClick: () => navigate("/export/samples", "Numuneler"),
    },
    {
      id: "month-shipments",
      title: "Bu Ay Sevkiyat",
      helper: "Bu ay yola çıkan gönderiler",
      value: summary?.thisMonthShipmentsCount ?? 0,
      icon: "pi pi-truck",
      tone: "bg-cyan-50 text-cyan-700",
      cardClass: "border-slate-200 bg-white hover:border-cyan-300",
      onClick: () => navigate("/export/kanban", "Sipariş Takip Panosu"),
    },
    {
      id: "critical-alerts",
      title: "Dikkat Gerektirenler",
      helper:
        criticalCount > 0 ? "İnceleme bekleyen uyarılar" : "Her şey yolunda",
      value: criticalCount,
      icon:
        criticalCount > 0
          ? "pi pi-exclamation-triangle"
          : "pi pi-check-circle",
      tone:
        criticalCount > 0
          ? "bg-red-100 text-red-700"
          : "bg-emerald-100 text-emerald-700",
      cardClass:
        criticalCount > 0
          ? "border-red-200 bg-red-50/40 hover:border-red-300"
          : "border-emerald-200 bg-emerald-50/30 hover:border-emerald-300",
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
    <div className="space-y-8">
      {/* Üst Başlık ve Ana İşlem */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="m-0 text-2xl font-semibold tracking-tight text-slate-900">
            İhracat ve Satış Özeti
          </h1>
          <p className="m-0 mt-1 text-sm text-slate-600">
            Siparişleriniz, tahsilat durumunuz ve takip bekleyen işlemler.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canCreateOrder ? (
            <Button
              type="button"
              label="Yeni Sipariş"
              icon="pi pi-plus"
              onClick={() => setCreateOpen(true)}
            />
          ) : null}
          <Button
            type="button"
            label="Yenile"
            icon="pi pi-refresh"
            severity="secondary"
            outlined
            loading={summaryQuery.isFetching || alertsQuery.isFetching}
            onClick={() => {
              void summaryQuery.refetch();
              void alertsQuery.refetch();
            }}
          />
        </div>
      </div>

      {/* Hızlı İşlemler */}
      {quickActions.length > 0 ? (
        <section aria-label="Hızlı işlemler" className="space-y-3">
          <h2 className="m-0 text-sm font-semibold text-slate-500">
            Hızlı İşlemler
          </h2>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
            {quickActions.map((action) => (
              <button
                key={action.id}
                type="button"
                onClick={() => navigate(action.href, action.title)}
                className="group flex cursor-pointer items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition-all hover:border-blue-300 hover:shadow-sm"
              >
                <span
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${action.iconClass}`}
                >
                  <i className={`${action.icon} text-lg`} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="m-0 truncate text-sm font-semibold text-slate-900">
                    {action.title}
                  </p>
                  <p className="m-0 mt-0.5 line-clamp-2 text-xs text-slate-500">
                    {action.description}
                  </p>
                </div>
                <i className="pi pi-chevron-right shrink-0 text-xs text-slate-300 transition-colors group-hover:text-blue-600" />
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {/* Genel Sayılar (Ferah 3'lü Izgara) */}
      <section aria-label="Genel sayılar" className="space-y-3">
        <h2 className="m-0 text-sm font-semibold text-slate-500">
          Genel Durum
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {summaryCards.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={card.onClick}
              className={`flex cursor-pointer items-start justify-between gap-4 rounded-2xl border p-5 text-left shadow-xs transition-all ${card.cardClass}`}
            >
              <div className="min-w-0">
                <p className="m-0 text-sm font-medium text-slate-600">
                  {card.title}
                </p>
                {summaryQuery.isLoading ? (
                  <Skeleton width="4.5rem" height="2rem" className="mt-2" />
                ) : (
                  <p className="m-0 mt-1.5 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                    {card.value}
                  </p>
                )}
                <p className="m-0 mt-1 text-xs text-slate-500">{card.helper}</p>
              </div>
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${card.tone}`}
              >
                <i className={`${card.icon} text-lg`} />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Sipariş Aşama Dağılımı */}
      <section
        aria-label="Sipariş aşamaları"
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="m-0 text-lg font-semibold text-slate-900">
              Siparişler Hangi Aşamada?
            </h2>
            <p className="m-0 mt-1 text-sm text-slate-500">
              {!summaryQuery.isLoading
                ? `Toplam ${totalPipelineOrders} sipariş — görmek istediğiniz aşamaya tıklayın.`
                : "Görmek istediğiniz aşamaya tıklayın."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/export/kanban", "Sipariş Takip Panosu")}
            className="inline-flex cursor-pointer items-center gap-2 self-start rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition-colors hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 sm:self-center"
          >
            <span>Takip Panosu</span>
            <i className="pi pi-arrow-right text-xs" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {summaryQuery.isLoading
            ? Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-3.5 rounded-xl border border-slate-200/80 bg-slate-50/40 p-4"
                >
                  <Skeleton
                    width="2.75rem"
                    height="2.75rem"
                    borderRadius="0.75rem"
                    className="shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-2">
                    <Skeleton width="70%" height="0.95rem" />
                    <Skeleton width="45%" height="1.25rem" />
                  </div>
                </div>
              ))
            : pipelineStages.map((st) => {
                const meta =
                  PIPELINE_STAGE_META[st.status] ?? FALLBACK_STAGE_META;
                const hasOrders = st.count > 0;

                return (
                  <button
                    key={st.status}
                    type="button"
                    onClick={() =>
                      navigate(`/export/orders?status=${st.status}`, st.title)
                    }
                    className={`group flex cursor-pointer items-center gap-3.5 rounded-xl border p-4 text-left transition-all hover:bg-white hover:shadow-sm ${meta.hoverBorderClass} ${
                      hasOrders
                        ? "border-slate-200 bg-white shadow-2xs"
                        : "border-slate-200/70 bg-slate-50/70"
                    }`}
                  >
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-opacity ${meta.iconClass} ${
                        hasOrders
                          ? ""
                          : "opacity-65 group-hover:opacity-100"
                      }`}
                    >
                      <i className={`${meta.icon} text-lg`} />
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="m-0 truncate text-[15px] font-semibold text-slate-800">
                        {st.title}
                      </p>
                      {hasOrders ? (
                        <p className="m-0 mt-0.5 flex items-baseline gap-1.5">
                          <span className="text-xl font-bold text-slate-950 tabular-nums">
                            {st.count}
                          </span>
                          <span className="text-sm font-medium text-slate-500">
                            sipariş
                          </span>
                        </p>
                      ) : (
                        <p className="m-0 mt-0.5 text-sm font-medium text-slate-400">
                          Sipariş yok
                        </p>
                      )}
                    </div>

                    <i className="pi pi-chevron-right shrink-0 text-xs text-slate-300 transition-colors group-hover:text-slate-600" />
                  </button>
                );
              })}
        </div>
      </section>

      {/* Döviz Bazlı Satış ve Tahsilat Özeti */}
      <section aria-label="Satış ve tahsilat özeti" className="space-y-3">
        <h2 className="m-0 text-base font-semibold text-slate-900">
          Satış ve Tahsilat Özeti
        </h2>

        {summaryQuery.isLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="rounded-2xl border border-slate-200 bg-white p-5"
              >
                <Skeleton width="4rem" height="1.25rem" />
                <Skeleton width="100%" height="2.5rem" className="mt-3" />
              </div>
            ))}
          </div>
        ) : (summary?.volumeByCurrency?.length ?? 0) === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Henüz kayıtlı sipariş tutarı bulunmuyor.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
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
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                      {vol.currency}
                    </span>
                    <span className="text-xs font-semibold text-emerald-700 tabular-nums">
                      %{collectedRatio} tahsil edildi
                    </span>
                  </div>

                  <p className="m-0 mt-3 text-xs font-medium text-slate-500">
                    Toplam Sipariş
                  </p>
                  <p className="m-0 mt-0.5 text-2xl font-bold text-slate-900 tabular-nums">
                    {formatCurrency(vol.totalOrderAmount, vol.currency)}
                  </p>

                  <ProgressBar
                    value={collectedRatio}
                    showValue={false}
                    style={{ height: "7px" }}
                    className="mt-3.5 rounded-full"
                  />

                  <div className="mt-3.5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-xs">
                    <div>
                      <span className="block text-slate-500">Tahsil Edilen</span>
                      <strong className="mt-0.5 block text-sm text-emerald-700 tabular-nums">
                        {formatCurrency(vol.totalCollected, vol.currency)}
                      </strong>
                    </div>
                    <div className="text-right">
                      <span className="block text-slate-500">Kalan Alacak</span>
                      <strong className="mt-0.5 block text-sm text-amber-700 tabular-nums">
                        {formatCurrency(vol.totalPending, vol.currency)}
                      </strong>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Dikkat Edilmesi Gerekenler */}
      <section
        id="critical-alerts-section"
        className={`scroll-mt-20 rounded-2xl border bg-white p-6 shadow-xs transition-shadow duration-300 ${
          highlightAlerts
            ? "border-blue-300 ring-2 ring-blue-400/70"
            : "border-slate-200"
        }`}
      >
        <div className="mb-4">
          <h2 className="m-0 text-base font-semibold text-slate-900">
            Dikkat Edilmesi Gerekenler
          </h2>
          <p className="m-0 mt-0.5 text-sm text-slate-500">
            Eksik evrak, geciken ödeme, döviz kapatma ve müşteri limit
            uyarıları.
          </p>
        </div>

        {alertsQuery.isLoading ? (
          <div className="space-y-2.5 py-4">
            <Skeleton height="2.75rem" borderRadius="10px" />
            <Skeleton height="2.75rem" borderRadius="10px" />
            <Skeleton height="2.75rem" borderRadius="10px" />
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
                emptyText="Eksik evrakı olan sipariş bulunmuyor."
                onNavigate={(href) => navigate(href, "Sipariş Detayı")}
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
                onNavigate={(href) => navigate(href, "Sipariş Detayı")}
              />
            </TabPanel>
            <TabPanel
              header={tabHeader(
                "Döviz Kapatma (180 Gün)",
                alerts.ibkbDeadlines.length,
                true,
              )}
            >
              <AlertsList
                items={alerts.ibkbDeadlines}
                emptyText="30 gün içinde süresi dolacak döviz kapatma kaydı yok."
                onNavigate={(href) => navigate(href, "Döviz Kapatma")}
              />
            </TabPanel>
            <TabPanel
              header={tabHeader(
                "Müşteri Risk Limiti",
                alerts.riskLimitAlerts.length,
                true,
              )}
            >
              <AlertsList
                items={alerts.riskLimitAlerts}
                emptyText="Risk limitine yaklaşan veya aşan müşteri yok."
                onNavigate={(href) => navigate(href, "Müşteriler")}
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
                emptyText="Bu hafta yüklenecek sipariş bulunmuyor."
                onNavigate={(href) => navigate(href, "Sipariş Detayı")}
              />
            </TabPanel>
            <TabPanel
              header={tabHeader(
                "Akreditif Vadesi",
                alerts.lcExpiryAlerts.length,
              )}
            >
              <AlertsList
                items={alerts.lcExpiryAlerts}
                emptyText="14 gün içinde vadesi dolacak akreditif yok."
                onNavigate={(href) => navigate(href, "Sipariş Detayı")}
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
                onNavigate={(href) => navigate(href, "Sipariş Detayı")}
              />
            </TabPanel>
          </TabView>
        ) : null}
      </section>

      <CreateOrderDrawer
        visible={createOpen}
        onHide={() => setCreateOpen(false)}
        onCreated={(order) => {
          setCreateOpen(false);
          void queryClient.invalidateQueries({
            queryKey: ["export", "dashboard"],
          });
          void queryClient.invalidateQueries({ queryKey: ["export", "orders"] });
          void queryClient.invalidateQueries({ queryKey: ["export", "kanban"] });
          navigate(`/export/orders/${order.id}`, order.orderNumber);
        }}
      />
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
