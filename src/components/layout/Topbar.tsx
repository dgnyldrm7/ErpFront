"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useIsFetching, useQuery } from "@tanstack/react-query";
import { BreadCrumb } from "primereact/breadcrumb";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { InputText } from "primereact/inputtext";
import { OverlayPanel } from "primereact/overlaypanel";
import { Avatar } from "primereact/avatar";
import { Menu } from "primereact/menu";
import { Tag } from "primereact/tag";
import type { MenuItem } from "primereact/menuitem";
import { ChangePasswordDialog } from "@/components/auth/ChangePasswordDialog";
import {
  useNavigationProgress,
  useSmoothNavigate,
} from "@/components/layout/NavigationProgress";
import { useAuth } from "@/features/auth/AuthContext";
import { getDashboardAlerts } from "@/features/export/dashboard/api";
import { ALERT_SEVERITY_META, PERMISSIONS } from "@/lib/constants";
import { formatDate, getInitials } from "@/lib/formatters";
import { getFirstHrRoute } from "@/lib/rbac";
import type { AlertItemDto } from "@/types/api";

export interface TopbarProps {
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onOpenMobileMenu: () => void;
}

const ROUTE_LABELS: Record<string, string> = {
  "/": "Ana Sayfa",
  "/login": "Giriş Yap",
  "/modules": "Bölümler",
  "/export": "İhracat",
  "/export/kanban": "Sipariş Takip Panosu",
  "/export/orders": "Siparişler",
  "/export/samples": "Numuneler",
  "/export/customers": "Müşteriler",
  "/export/logistics": "Nakliye & Lojistik",
  "/export/products": "Ürün Kataloğu",
  "/export/supplier-stocks": "Tedarikçi Stokları",
  "/export/ibkb": "Döviz Kapatma (İBKB)",
  "/export/exchange-rates": "Döviz Kurları",
  "/admin": "Sistem Yönetimi",
  "/admin/users": "Kullanıcılar",
  "/admin/roles": "Roller ve Yetkiler",
  "/admin/audit-logs": "İşlem Kayıtları",
  "/admin/system-settings": "Sistem Ayarları",
  "/admin/messaging": "Mesajlaşma Altyapısı",
  "/hr": "İnsan Kaynakları",
  "/hr/me": "Self-Servis Profilim",
  "/hr/organization": "Organizasyon Yapısı",
  "/hr/employees": "Personel Listesi",
  "/hr/assets": "Zimmet & Araç Takibi",
  "/hr/timesheets": "Puantaj & Vardiya",
  "/hr/leaves": "İzin Yönetimi",
  "/hr/payroll": "Bordro & Kesintiler",
  "/hr/payroll/simulator": "2026 Bordro Simülatörü",
  "/hr/finance": "Finans & Muhasebe",
  "/hr/lifecycle": "İşe Alım & Yaşam Döngüsü",
  "/hr/engagement": "Performans & Anketler",
};

interface QuickRoute {
  label: string;
  group: string;
  href: string;
  icon: string;
  keywords: string;
  visible: boolean;
}

function formatSegmentLabel(segment: string): string {
  const decoded = decodeURIComponent(segment);
  if (
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      decoded,
    )
  ) {
    return "Detay";
  }
  const cleaned = decoded.replace(/[-_]+/g, " ").trim();
  if (!cleaned) return "Sayfa";
  return cleaned
    .split(" ")
    .map((word) => word.charAt(0).toLocaleUpperCase("tr-TR") + word.slice(1))
    .join(" ");
}

function resolveAlertHref(alert: AlertItemDto): string {
  if (alert.category === "RiskLimit") return "/export/customers";
  if (alert.category === "IbkbDeadline") return "/export/ibkb";
  return `/export/orders/${alert.referenceId}`;
}

export function Topbar({
  sidebarCollapsed,
  onToggleSidebar,
  onOpenMobileMenu,
}: TopbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const navigate = useSmoothNavigate();
  const { isNavigating } = useNavigationProgress();
  const isFetching = useIsFetching();
  const {
    user,
    logout,
    can,
    canAny,
    canAccessAudit,
    canAccessSystemSettings,
    canAccessMessaging,
  } = useAuth();

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const notificationPanelRef = useRef<OverlayPanel | null>(null);
  const userMenuRef = useRef<Menu | null>(null);

  const canViewDashboard = can(PERMISSIONS.ExportDashboardView);
  const alertsQuery = useQuery({
    queryKey: ["export", "dashboard", "alerts"],
    queryFn: getDashboardAlerts,
    enabled: canViewDashboard,
    staleTime: 60_000,
  });

  const flatAlerts = useMemo<AlertItemDto[]>(() => {
    const d = alertsQuery.data;
    if (!d) return [];
    const all = [
      ...d.missingDocuments,
      ...d.upcomingAndOverduePayments,
      ...d.riskLimitAlerts,
      ...d.ibkbDeadlines,
      ...d.lcExpiryAlerts,
      ...d.loadingThisWeek,
      ...d.expiringProformas,
    ];
    const order = { Critical: 0, Warning: 1, Info: 2 };
    return all.sort((a, b) => order[a.severity] - order[b.severity]);
  }, [alertsQuery.data]);

  const criticalCount = useMemo(
    () => flatAlerts.filter((a) => a.severity === "Critical").length,
    [flatAlerts],
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    if (!searchOpen) return;
    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 50);
    return () => window.clearTimeout(timer);
  }, [searchOpen]);

  const quickRoutes = useMemo<QuickRoute[]>(
    () =>
      [
        {
          label: "Genel Özet (Dashboard)",
          group: "İhracat",
          href: "/",
          icon: "pi pi-home",
          keywords: "dashboard ozet uyari",
          visible: can(PERMISSIONS.ExportDashboardView),
        },
        {
          label: "Sipariş Takip Panosu",
          group: "İhracat",
          href: "/export/kanban",
          icon: "pi pi-objects-column",
          keywords: "kanban surukle birak siparis akisi pano",
          visible: can(PERMISSIONS.ExportOrdersView),
        },
        {
          label: "Siparişler",
          group: "İhracat",
          href: "/export/orders",
          icon: "pi pi-shopping-bag",
          keywords: "siparis proforma fatura evrak",
          visible: can(PERMISSIONS.ExportOrdersView),
        },
        {
          label: "Numuneler",
          group: "İhracat",
          href: "/export/samples",
          icon: "pi pi-box",
          keywords: "numune sample kargo",
          visible: can(PERMISSIONS.ExportSamplesView),
        },
        {
          label: "Müşteriler",
          group: "İhracat",
          href: "/export/customers",
          icon: "pi pi-users",
          keywords: "musteri cari risk limiti",
          visible: can(PERMISSIONS.ExportCustomersView),
        },
        {
          label: "Nakliye & Lojistik",
          group: "İhracat",
          href: "/export/logistics",
          icon: "pi pi-truck",
          keywords: "lojistik nakliye konteyner",
          visible: can(PERMISSIONS.ExportLogisticsView),
        },
        {
          label: "Ürün Kataloğu",
          group: "İhracat",
          href: "/export/products",
          icon: "pi pi-tags",
          keywords: "urun katalog kart gtip hs kod",
          visible: can(PERMISSIONS.ExportProductsView),
        },
        {
          label: "Tedarikçi Stokları",
          group: "İhracat",
          href: "/export/supplier-stocks",
          icon: "pi pi-warehouse",
          keywords: "tedarikci stok oncu msb excel pdf",
          visible: can(PERMISSIONS.ExportStocksView),
        },
        {
          label: "Döviz Kapatma (İBKB)",
          group: "Finans",
          href: "/export/ibkb",
          icon: "pi pi-file-check",
          keywords: "ibkb dab doviz 180 gun kapatma",
          visible: can(PERMISSIONS.ExportIbkbView),
        },
        {
          label: "Döviz Kurları",
          group: "Finans",
          href: "/export/exchange-rates",
          icon: "pi pi-dollar",
          keywords: "tcmb kur doviz usd eur gbp",
          visible: can(PERMISSIONS.ExportFinanceView),
        },
        {
          label: "Kullanıcılar",
          group: "Sistem Yönetimi",
          href: "/admin/users",
          icon: "pi pi-user-edit",
          keywords: "kullanici user hesap",
          visible: can(PERMISSIONS.UsersView),
        },
        {
          label: "Roller ve Yetkiler",
          group: "Sistem Yönetimi",
          href: "/admin/roles",
          icon: "pi pi-shield",
          keywords: "rol yetki permission rbac",
          visible: can(PERMISSIONS.RolesView),
        },
        {
          label: "İşlem Kayıtları",
          group: "Sistem Yönetimi",
          href: "/admin/audit-logs",
          icon: "pi pi-history",
          keywords: "audit log denetim gecmis islem",
          visible: canAccessAudit,
        },
        {
          label: "Sistem Ayarları",
          group: "Sistem Yönetimi",
          href: "/admin/system-settings",
          icon: "pi pi-sliders-h",
          keywords: "cors origin api url tcmb swagger restart",
          visible: canAccessSystemSettings,
        },
        {
          label: "Mesajlaşma Altyapısı",
          group: "Sistem Yönetimi",
          href: "/admin/messaging",
          icon: "pi pi-server",
          keywords: "rabbitmq outbox dead letter dlq cloudamqp health signalr chat",
          visible: canAccessMessaging,
        },
        {
          label: "İK Özeti",
          group: "İnsan Kaynakları",
          href: "/hr",
          icon: "pi pi-chart-line",
          keywords: "ik hr dashboard enps personel devir devamsizlik",
          visible: can(PERMISSIONS.HrDashboardView),
        },
        {
          label: "Self-Servis Profilim",
          group: "İnsan Kaynakları",
          href: "/hr/me",
          icon: "pi pi-id-card",
          keywords: "profilim self servis bordro izin zimmet",
          visible: can(PERMISSIONS.HrSelfServiceAccess),
        },
        {
          label: "Organizasyon Yapısı",
          group: "İnsan Kaynakları",
          href: "/hr/organization",
          icon: "pi pi-sitemap",
          keywords: "sube departman pozisyon vardiya sablon resmi tatil",
          visible: can(PERMISSIONS.HrOrganizationView),
        },
        {
          label: "Personel Listesi",
          group: "İnsan Kaynakları",
          href: "/hr/employees",
          icon: "pi pi-users",
          keywords: "personel calisan ozluk 360 sozlesme belge sertifika",
          visible: can(PERMISSIONS.HrEmployeesView),
        },
        {
          label: "Zimmet & Araç Takibi",
          group: "İnsan Kaynakları",
          href: "/hr/assets",
          icon: "pi pi-desktop",
          keywords: "zimmet arac filo laptop telefon iade",
          visible: can(PERMISSIONS.HrAssetsView),
        },
        {
          label: "Puantaj & Vardiya",
          group: "İnsan Kaynakları",
          href: "/hr/timesheets",
          icon: "pi pi-clock",
          keywords: "puantaj vardiya devam fazla mesai sgk",
          visible: can(PERMISSIONS.HrTimesheetsView),
        },
        {
          label: "İzin Yönetimi",
          group: "İnsan Kaynakları",
          href: "/hr/leaves",
          icon: "pi pi-calendar-minus",
          keywords: "izin yillik rapor ucretsiz ekip uygunluk hak edis",
          visible: canAny([
            PERMISSIONS.HrLeavesView,
            PERMISSIONS.HrLeavesRequest,
          ]),
        },
        {
          label: "Bordro & Kesintiler",
          group: "İnsan Kaynakları",
          href: "/hr/payroll",
          icon: "pi pi-wallet",
          keywords: "bordro maas kesinti icra avans prim parametre pdf excel",
          visible: canAny([
            PERMISSIONS.HrPayrollView,
            PERMISSIONS.HrDeductionsView,
          ]),
        },
        {
          label: "2026 Bordro Simülatörü",
          group: "İnsan Kaynakları",
          href: "/hr/payroll/simulator",
          icon: "pi pi-calculator",
          keywords: "simulator 2026 brut net vergi dilimi asgari ucret",
          visible: can(PERMISSIONS.HrPayrollSimulate),
        },
        {
          label: "İK Finans & Muhasebe",
          group: "İnsan Kaynakları",
          href: "/hr/finance",
          icon: "pi pi-building-columns",
          keywords: "yevmiye muhasebe odeme listesi iban sube gider",
          visible: can(PERMISSIONS.HrFinanceView),
        },
        {
          label: "İşe Alım & Yaşam Döngüsü",
          group: "İnsan Kaynakları",
          href: "/hr/lifecycle",
          icon: "pi pi-user-plus",
          keywords: "ise alim ilan aday mulakat onboarding offboarding cikis",
          visible: canAny([
            PERMISSIONS.HrRecruitmentView,
            PERMISSIONS.HrLifecycleView,
          ]),
        },
        {
          label: "Performans & Anketler",
          group: "İnsan Kaynakları",
          href: "/hr/engagement",
          icon: "pi pi-star",
          keywords: "performans hedef degerlendirme enps anket anonim",
          visible: canAny([
            PERMISSIONS.HrPerformanceView,
            PERMISSIONS.HrSurveysView,
          ]),
        },
        {
          label: "Bölüm Seçimi",
          group: "Genel",
          href: "/modules",
          icon: "pi pi-th-large",
          keywords: "modul degistir ana menu bolum",
          visible: true,
        },
      ].filter((r) => r.visible),
    [can, canAny, canAccessAudit, canAccessSystemSettings, canAccessMessaging],
  );

  const filteredQuickRoutes = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase("tr-TR");
    if (!q) return quickRoutes;
    return quickRoutes.filter(
      (r) =>
        r.label.toLocaleLowerCase("tr-TR").includes(q) ||
        r.group.toLocaleLowerCase("tr-TR").includes(q) ||
        r.keywords.toLocaleLowerCase("tr-TR").includes(q),
    );
  }, [quickRoutes, searchQuery]);

  const homeItem = useMemo<MenuItem>(() => {
    if (pathname.startsWith("/hr")) {
      const hrHome = getFirstHrRoute(user) ?? "/hr";
      return {
        icon: "pi pi-home",
        ariaLabel: "İK Özeti",
        command: () => navigate(hrHome, "İK Özeti"),
      };
    }
    return {
      icon: "pi pi-home",
      ariaLabel: "Genel Özet",
      command: () => navigate("/", "Genel Özet"),
    };
  }, [navigate, pathname, user]);

  const breadcrumbItems = useMemo<MenuItem[]>(() => {
    if (!pathname || pathname === "/") {
      return [{ label: "Genel Özet" }];
    }

    const segments = pathname.split("/").filter(Boolean);
    return segments.map((segment, index) => {
      const fullPath = `/${segments.slice(0, index + 1).join("/")}`;
      const label = ROUTE_LABELS[fullPath] ?? formatSegmentLabel(segment);
      const isLast = index === segments.length - 1;
      const isVirtualParent = fullPath === "/export" || fullPath === "/admin";
      return isLast || isVirtualParent
        ? { label }
        : {
            label,
            command: () => navigate(fullPath, label),
          };
    });
  }, [navigate, pathname]);

  const userMenuItems = useMemo<MenuItem[]>(
    () => [
      {
        label: "Profilim",
        icon: "pi pi-user",
        command: () => setProfileOpen(true),
      },
      {
        label: "Şifre Değiştir",
        icon: "pi pi-key",
        command: () => setPasswordOpen(true),
      },
      { separator: true },
      {
        label: "Çıkış Yap",
        icon: "pi pi-sign-out",
        command: () => {
          void logout().then(() => {
            router.replace("/login");
          });
        },
      },
    ],
    [logout, router],
  );

  return (
    <>
      <header className="relative sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 md:px-6">
        {isFetching > 0 && !isNavigating ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden bg-blue-100/70"
          >
            <div className="erp-indeterminate-bar h-full rounded-full bg-gradient-to-r from-transparent via-blue-500 to-transparent" />
          </div>
        ) : null}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Button
            type="button"
            icon="pi pi-bars"
            text
            rounded
            severity="secondary"
            onClick={onOpenMobileMenu}
            aria-label="Menüyü aç"
            className="lg:hidden"
          />

          <Button
            type="button"
            icon={sidebarCollapsed ? "pi pi-angle-double-right" : "pi pi-bars"}
            text
            rounded
            severity="secondary"
            onClick={onToggleSidebar}
            aria-label={
              sidebarCollapsed ? "Sol menüyü genişlet" : "Sol menüyü daralt"
            }
            className="hidden lg:inline-flex"
          />

          <div className="hidden h-5 w-px bg-slate-200 sm:block" />

          <div className="min-w-0 overflow-hidden">
            <BreadCrumb
              model={breadcrumbItems}
              home={homeItem}
              className="erp-topbar-breadcrumb"
            />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Button
            type="button"
            label="Bölümler"
            icon="pi pi-th-large"
            severity="secondary"
            outlined
            size="small"
            onClick={() => navigate("/modules", "Bölümler")}
            className="hidden md:inline-flex"
          />
          <Button
            type="button"
            icon="pi pi-th-large"
            severity="secondary"
            outlined
            size="small"
            aria-label="Bölümler ekranına dön"
            onClick={() => navigate("/modules", "Bölümler")}
            className="md:hidden"
          />

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-sm text-slate-500 transition-colors hover:border-slate-300 hover:bg-white hover:text-slate-700 sm:w-52 sm:justify-between md:w-60"
            aria-label="Sayfa ara (Ctrl + K)"
          >
            <span className="flex items-center gap-2">
              <i className="pi pi-search text-xs text-slate-400" />
              <span className="hidden text-xs sm:inline">Sayfa ara...</span>
            </span>
            <kbd className="hidden rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-500 sm:inline">
              Ctrl + K
            </kbd>
          </button>

          <div className="relative">
            <Button
              type="button"
              icon="pi pi-bell"
              text
              rounded
              severity="secondary"
              aria-label="Kritik Uyarılar"
              onClick={(event) => notificationPanelRef.current?.toggle(event)}
            />
            {flatAlerts.length > 0 ? (
              <span
                className={`pointer-events-none absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold text-white ${
                  criticalCount > 0 ? "bg-red-600" : "bg-amber-500"
                }`}
              >
                {flatAlerts.length > 99 ? "99+" : flatAlerts.length}
              </span>
            ) : null}
          </div>

          <OverlayPanel ref={notificationPanelRef} className="w-[340px]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <span className="text-sm font-semibold text-slate-900">
                Kritik Uyarılar
              </span>
              <span className="text-xs text-slate-400 tabular-nums">
                {flatAlerts.length} kayıt
              </span>
            </div>

            {!canViewDashboard ? (
              <div className="py-6 text-center text-xs text-slate-500">
                Uyarıları görüntüleme yetkiniz bulunmuyor.
              </div>
            ) : alertsQuery.isLoading ? (
              <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-500">
                <i className="pi pi-spin pi-spinner" />
                Yükleniyor...
              </div>
            ) : flatAlerts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <span className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                  <i className="pi pi-check text-base" />
                </span>
                <p className="m-0 text-sm text-slate-600">
                  Aktif kritik uyarı bulunmuyor.
                </p>
              </div>
            ) : (
              <div className="flex flex-col">
                <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                  {flatAlerts.slice(0, 8).map((alert, idx) => (
                    <button
                      key={`${alert.category}-${alert.referenceId}-${idx}`}
                      type="button"
                      onClick={() => {
                        notificationPanelRef.current?.hide();
                        navigate(resolveAlertHref(alert), alert.referenceCode);
                      }}
                      className="flex w-full cursor-pointer flex-col gap-1 border-0 bg-transparent px-1 py-2.5 text-left transition-colors hover:bg-slate-50"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-slate-800">
                          {alert.referenceCode}
                        </span>
                        <Tag
                          value={ALERT_SEVERITY_META[alert.severity].label}
                          severity={ALERT_SEVERITY_META[alert.severity].severity}
                          className="text-[10px]"
                        />
                      </div>
                      <span className="text-xs font-medium text-slate-700">
                        {alert.title}
                      </span>
                      <span className="line-clamp-2 text-[11px] text-slate-500">
                        {alert.message}
                      </span>
                      {alert.dueDate ? (
                        <span className="text-[10px] text-slate-400">
                          Tarih: {formatDate(alert.dueDate)}
                        </span>
                      ) : null}
                    </button>
                  ))}
                </div>
                <div className="mt-1 border-t border-slate-100 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      notificationPanelRef.current?.hide();
                      if (pathname === "/") {
                        window.history.replaceState(
                          null,
                          "",
                          "#critical-alerts-section",
                        );
                        window.dispatchEvent(
                          new CustomEvent("erp:focus-alerts"),
                        );
                      } else {
                        navigate(
                          "/#critical-alerts-section",
                          "Kritik Uyarı Merkezi",
                        );
                      }
                    }}
                    className="w-full cursor-pointer rounded-md border-0 bg-blue-50 py-2 text-center text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100"
                  >
                    Tüm Uyarıları Gör
                  </button>
                </div>
              </div>
            )}
          </OverlayPanel>

          <div className="hidden h-5 w-px bg-slate-200 sm:block" />

          <button
            type="button"
            onClick={(event) => userMenuRef.current?.toggle(event)}
            className="flex cursor-pointer items-center gap-2 rounded-lg border-0 bg-transparent px-1.5 py-1 transition-colors hover:bg-slate-100"
            aria-label="Kullanıcı menüsü"
            aria-haspopup="menu"
          >
            <Avatar
              label={getInitials(user?.fullName ?? user?.userName)}
              shape="circle"
              className="h-8 w-8 bg-blue-50 text-xs font-semibold text-blue-700"
            />
            <span className="hidden text-left leading-tight md:block">
              <span className="block max-w-[140px] truncate text-xs font-semibold text-slate-800">
                {user?.fullName ?? "Kullanıcı"}
              </span>
              <span className="block max-w-[140px] truncate text-[11px] text-slate-500">
                {user?.title || user?.roles.join(", ") || "—"}
              </span>
            </span>
            <i className="pi pi-chevron-down hidden text-[10px] text-slate-400 md:inline" />
          </button>

          <Menu
            ref={userMenuRef}
            model={userMenuItems}
            popup
            popupAlignment="right"
          />
        </div>
      </header>

      {/* Ctrl + K Hızlı Gezinme */}
      <Dialog
        header="Hızlı Gezinme"
        visible={searchOpen}
        onHide={() => {
          setSearchOpen(false);
          setSearchQuery("");
        }}
        draggable={false}
        dismissableMask
        className="w-[92vw] max-w-lg"
        pt={{
          content: { className: "pt-2 pb-5" },
        }}
      >
        <div className="relative">
          <i className="pi pi-search pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400" />
          <InputText
            ref={searchInputRef}
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && filteredQuickRoutes.length > 0) {
                navigate(
                  filteredQuickRoutes[0].href,
                  filteredQuickRoutes[0].label,
                );
                setSearchOpen(false);
                setSearchQuery("");
              }
            }}
            placeholder="Ekran veya modül ara..."
            className="w-full pl-9"
          />
        </div>

        <div className="mt-3 max-h-80 space-y-1 overflow-y-auto">
          {filteredQuickRoutes.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              Eşleşen ekran bulunamadı.
            </div>
          ) : (
            filteredQuickRoutes.map((route) => (
              <button
                key={route.href}
                type="button"
                onClick={() => {
                  navigate(route.href, route.label);
                  setSearchOpen(false);
                  setSearchQuery("");
                }}
                className="flex w-full cursor-pointer items-center justify-between rounded-lg border-0 bg-transparent px-3 py-2.5 text-left transition-colors hover:bg-blue-50"
              >
                <span className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                    <i className={`${route.icon} text-xs`} />
                  </span>
                  <span>
                    <span className="block text-sm font-medium text-slate-800">
                      {route.label}
                    </span>
                    <span className="block text-[11px] text-slate-400">
                      {route.group}
                    </span>
                  </span>
                </span>
                <i className="pi pi-arrow-right text-[10px] text-slate-300" />
              </button>
            ))
          )}
        </div>
      </Dialog>

      {/* Profilim Diyaloğu */}
      <Dialog
        header="Kullanıcı Profili"
        visible={profileOpen}
        onHide={() => setProfileOpen(false)}
        draggable={false}
        dismissableMask
        className="w-[92vw] max-w-lg"
      >
        {user ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-4">
              <Avatar
                label={getInitials(user.fullName)}
                size="large"
                shape="circle"
                className="bg-blue-100 text-blue-700 font-semibold"
              />
              <div className="min-w-0">
                <p className="m-0 text-sm font-semibold text-slate-900">
                  {user.fullName}
                </p>
                <p className="m-0 text-xs text-slate-500">
                  @{user.userName} · {user.email}
                </p>
                {(user.department || user.title) && (
                  <p className="m-0 mt-0.5 text-xs text-slate-400">
                    {[user.department, user.title].filter(Boolean).join(" / ")}
                  </p>
                )}
              </div>
            </div>

            <div>
              <p className="m-0 mb-1.5 text-xs font-semibold text-slate-700">
                Roller
              </p>
              <div className="flex flex-wrap gap-1.5">
                {user.roles.map((role) => (
                  <Tag key={role} value={role} severity="info" />
                ))}
              </div>
            </div>

            <div>
              <p className="m-0 mb-1.5 text-xs font-semibold text-slate-700">
                Yetki Kodları ({user.permissions.length})
              </p>
              <div className="flex max-h-40 flex-wrap gap-1 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                {user.permissions.length === 0 ? (
                  <span className="text-xs text-slate-400">
                    Doğrudan atanmış yetki yok.
                  </span>
                ) : (
                  user.permissions.map((perm) => (
                    <span
                      key={perm}
                      className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-600"
                    >
                      {perm}
                    </span>
                  ))
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <Button
                type="button"
                label="Şifre Değiştir"
                icon="pi pi-key"
                severity="secondary"
                outlined
                size="small"
                onClick={() => {
                  setProfileOpen(false);
                  setPasswordOpen(true);
                }}
              />
              <Button
                type="button"
                label="Kapat"
                size="small"
                onClick={() => setProfileOpen(false)}
              />
            </div>
          </div>
        ) : null}
      </Dialog>

      <ChangePasswordDialog
        visible={passwordOpen}
        onHide={() => setPasswordOpen(false)}
      />
    </>
  );
}
