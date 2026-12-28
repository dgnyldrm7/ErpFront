"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { Sidebar as PrimeSidebar } from "primereact/sidebar";
import { Tooltip } from "primereact/tooltip";
import { useAuth } from "@/features/auth/AuthContext";
import {
  useNavigationProgress,
  useSmoothNavigate,
} from "@/components/layout/NavigationProgress";
import { BRAND_LOGO_URL, BRAND_NAME, PERMISSIONS } from "@/lib/constants";
import {
  canAccessAnyExport,
  canAccessAnyHr,
  getFirstExportRoute,
  getFirstHrRoute,
} from "@/lib/rbac";

export interface SidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

interface NavLeaf {
  id: string;
  label: string;
  icon: string;
  href: string;
  visible: boolean;
}

interface NavGroup {
  id: string;
  label: string;
  icon: string;
  items: NavLeaf[];
}

let sidebarIntroPlayed = false;
let lastModuleContext: "export" | "hr" | null = null;

function readStoredModuleContext(): "export" | "hr" | null {
  if (lastModuleContext) return lastModuleContext;
  if (typeof window !== "undefined") {
    const stored = window.sessionStorage.getItem("erp:moduleContext");
    if (stored === "export" || stored === "hr") {
      lastModuleContext = stored;
      return stored;
    }
  }
  return null;
}

export function Sidebar({
  collapsed,
  mobileOpen,
  onMobileClose,
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const navigate = useSmoothNavigate();
  const { isNavigating, targetPath } = useNavigationProgress();
  const {
    user,
    isAuthenticated,
    isBootstrapping,
    can,
    canAny,
    canAccessAudit,
    canAccessSystemSettings,
    canAccessMessaging,
  } = useAuth();

  const activeModuleContext: "export" | "hr" = useMemo(() => {
    if (pathname.startsWith("/hr")) return "hr";
    if (pathname === "/" || pathname.startsWith("/export")) return "export";
    const stored = readStoredModuleContext();
    if (stored) return stored;
    if (canAccessAnyExport(user)) return "export";
    if (canAccessAnyHr(user)) return "hr";
    return "export";
  }, [pathname, user]);

  useEffect(() => {
    if (pathname.startsWith("/hr")) {
      lastModuleContext = "hr";
      window.sessionStorage.setItem("erp:moduleContext", "hr");
    } else if (pathname === "/" || pathname.startsWith("/export")) {
      lastModuleContext = "export";
      window.sessionStorage.setItem("erp:moduleContext", "export");
    }
  }, [pathname]);

  // Persistent accordion state — animates open once on first entry, then stays static
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => ({
    "group-export": sidebarIntroPlayed,
    "group-finance": sidebarIntroPlayed,
    "group-hr-org": true,
    "group-hr-time": true,
    "group-hr-payroll": true,
    "group-hr-people": true,
    "group-admin": sidebarIntroPlayed,
  }));
  const [introActive, setIntroActive] = useState<boolean>(
    () => !sidebarIntroPlayed,
  );

  useEffect(() => {
    if (!isBootstrapping && !isAuthenticated) {
      sidebarIntroPlayed = false;
      return;
    }

    if (!isAuthenticated || isBootstrapping || sidebarIntroPlayed) {
      return;
    }

    const t1 = window.setTimeout(() => {
      setOpenGroups((prev) => ({ ...prev, "group-export": true }));
    }, 50);
    const t2 = window.setTimeout(() => {
      setOpenGroups((prev) => ({ ...prev, "group-finance": true }));
    }, 130);
    const t3 = window.setTimeout(() => {
      setOpenGroups((prev) => ({ ...prev, "group-admin": true }));
    }, 210);
    const tDone = window.setTimeout(() => {
      sidebarIntroPlayed = true;
      setIntroActive(false);
    }, 550);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(tDone);
    };
  }, [isAuthenticated, isBootstrapping]);

  const toggleGroup = useCallback((groupId: string) => {
    setOpenGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  }, []);

  const navigateTo = useCallback(
    (href: string, label?: string) => {
      navigate(href, label);
      onMobileClose();
    },
    [navigate, onMobileClose],
  );

  const isActivePath = useCallback(
    (href: string) => {
      if (href === "/" || href === "/hr" || href === "/hr/payroll") {
        return pathname === href;
      }
      return pathname === href || pathname.startsWith(`${href}/`);
    },
    [pathname],
  );

  const sections = useMemo(() => {
    const adminOps: NavLeaf[] = [
      {
        id: "admin-users",
        label: "Kullanıcılar",
        icon: "pi pi-user-edit",
        href: "/admin/users",
        visible: can(PERMISSIONS.UsersView),
      },
      {
        id: "admin-roles",
        label: "Roller ve Yetkiler",
        icon: "pi pi-shield",
        href: "/admin/roles",
        visible: can(PERMISSIONS.RolesView),
      },
      {
        id: "admin-audit",
        label: "İşlem Kayıtları",
        icon: "pi pi-history",
        href: "/admin/audit-logs",
        visible: canAccessAudit,
      },
      {
        id: "admin-system-settings",
        label: "Sistem Ayarları",
        icon: "pi pi-sliders-h",
        href: "/admin/system-settings",
        visible: canAccessSystemSettings,
      },
      {
        id: "admin-messaging",
        label: "Mesajlaşma Altyapısı",
        icon: "pi pi-server",
        href: "/admin/messaging",
        visible: canAccessMessaging,
      },
    ].filter((item) => item.visible);

    if (activeModuleContext === "hr") {
      const topLeaves: NavLeaf[] = [
        {
          id: "hr-dashboard",
          label: "İK Özeti",
          icon: "pi pi-chart-line",
          href: "/hr",
          visible: can(PERMISSIONS.HrDashboardView),
        },
        {
          id: "hr-me",
          label: "Self-Servis Profilim",
          icon: "pi pi-id-card",
          href: "/hr/me",
          visible: can(PERMISSIONS.HrSelfServiceAccess),
        },
      ].filter((item) => item.visible);

      const hrOrg: NavLeaf[] = [
        {
          id: "hr-organization",
          label: "Organizasyon Yapısı",
          icon: "pi pi-sitemap",
          href: "/hr/organization",
          visible: can(PERMISSIONS.HrOrganizationView),
        },
        {
          id: "hr-employees",
          label: "Personel Listesi",
          icon: "pi pi-users",
          href: "/hr/employees",
          visible: can(PERMISSIONS.HrEmployeesView),
        },
        {
          id: "hr-assets",
          label: "Zimmet & Araç Takibi",
          icon: "pi pi-desktop",
          href: "/hr/assets",
          visible: can(PERMISSIONS.HrAssetsView),
        },
      ].filter((item) => item.visible);

      const hrTime: NavLeaf[] = [
        {
          id: "hr-timesheets",
          label: "Puantaj & Vardiya",
          icon: "pi pi-clock",
          href: "/hr/timesheets",
          visible: can(PERMISSIONS.HrTimesheetsView),
        },
        {
          id: "hr-leaves",
          label: "İzin Yönetimi",
          icon: "pi pi-calendar-minus",
          href: "/hr/leaves",
          visible: canAny([
            PERMISSIONS.HrLeavesView,
            PERMISSIONS.HrLeavesRequest,
          ]),
        },
      ].filter((item) => item.visible);

      const hrPayroll: NavLeaf[] = [
        {
          id: "hr-payroll",
          label: "Bordro & Kesintiler",
          icon: "pi pi-wallet",
          href: "/hr/payroll",
          visible: canAny([
            PERMISSIONS.HrPayrollView,
            PERMISSIONS.HrDeductionsView,
          ]),
        },
        {
          id: "hr-payroll-sim",
          label: "2026 Bordro Simülatörü",
          icon: "pi pi-calculator",
          href: "/hr/payroll/simulator",
          visible: can(PERMISSIONS.HrPayrollSimulate),
        },
        {
          id: "hr-finance",
          label: "Finans & Muhasebe",
          icon: "pi pi-building-columns",
          href: "/hr/finance",
          visible: can(PERMISSIONS.HrFinanceView),
        },
      ].filter((item) => item.visible);

      const hrPeople: NavLeaf[] = [
        {
          id: "hr-lifecycle",
          label: "İşe Alım & Yaşam Döngüsü",
          icon: "pi pi-user-plus",
          href: "/hr/lifecycle",
          visible: canAny([
            PERMISSIONS.HrRecruitmentView,
            PERMISSIONS.HrLifecycleView,
          ]),
        },
        {
          id: "hr-engagement",
          label: "Performans & Anketler",
          icon: "pi pi-star",
          href: "/hr/engagement",
          visible: canAny([
            PERMISSIONS.HrPerformanceView,
            PERMISSIONS.HrSurveysView,
          ]),
        },
      ].filter((item) => item.visible);

      const groups: NavGroup[] = [];
      if (hrOrg.length > 0) {
        groups.push({
          id: "group-hr-org",
          label: "Organizasyon & Personel",
          icon: "pi pi-sitemap",
          items: hrOrg,
        });
      }
      if (hrTime.length > 0) {
        groups.push({
          id: "group-hr-time",
          label: "Puantaj & İzin",
          icon: "pi pi-clock",
          items: hrTime,
        });
      }
      if (hrPayroll.length > 0) {
        groups.push({
          id: "group-hr-payroll",
          label: "Bordro & Finans",
          icon: "pi pi-wallet",
          items: hrPayroll,
        });
      }
      if (hrPeople.length > 0) {
        groups.push({
          id: "group-hr-people",
          label: "Yaşam Döngüsü & Deneyim",
          icon: "pi pi-star",
          items: hrPeople,
        });
      }
      if (adminOps.length > 0) {
        groups.push({
          id: "group-admin",
          label: "Sistem Yönetimi",
          icon: "pi pi-cog",
          items: adminOps,
        });
      }

      return {
        topLeaves,
        groups,
        allLeaves: [...topLeaves, ...hrOrg, ...hrTime, ...hrPayroll, ...hrPeople, ...adminOps],
      };
    }

    const topLeaves: NavLeaf[] = can(PERMISSIONS.ExportDashboardView)
      ? [
          {
            id: "overview",
            label: "Ana Sayfa",
            icon: "pi pi-home",
            href: "/",
            visible: true,
          },
        ]
      : [];

    const exportOps: NavLeaf[] = [
      {
        id: "export-kanban",
        label: "Sipariş Takip Panosu",
        icon: "pi pi-objects-column",
        href: "/export/kanban",
        visible: can(PERMISSIONS.ExportOrdersView),
      },
      {
        id: "export-orders",
        label: "Siparişler",
        icon: "pi pi-shopping-bag",
        href: "/export/orders",
        visible: can(PERMISSIONS.ExportOrdersView),
      },
      {
        id: "export-samples",
        label: "Numuneler",
        icon: "pi pi-box",
        href: "/export/samples",
        visible: can(PERMISSIONS.ExportSamplesView),
      },
      {
        id: "export-customers",
        label: "Müşteriler",
        icon: "pi pi-users",
        href: "/export/customers",
        visible: can(PERMISSIONS.ExportCustomersView),
      },
      {
        id: "export-logistics",
        label: "Nakliye & Lojistik",
        icon: "pi pi-truck",
        href: "/export/logistics",
        visible: can(PERMISSIONS.ExportLogisticsView),
      },
      {
        id: "export-products",
        label: "Ürün Kataloğu",
        icon: "pi pi-tags",
        href: "/export/products",
        visible: can(PERMISSIONS.ExportProductsView),
      },
      {
        id: "export-stocks",
        label: "Tedarikçi Stokları",
        icon: "pi pi-warehouse",
        href: "/export/supplier-stocks",
        visible: can(PERMISSIONS.ExportStocksView),
      },
    ].filter((item) => item.visible);

    const financeOps: NavLeaf[] = [
      {
        id: "export-ibkb",
        label: "Döviz Kapatma (İBKB)",
        icon: "pi pi-file-check",
        href: "/export/ibkb",
        visible: can(PERMISSIONS.ExportIbkbView),
      },
      {
        id: "export-rates",
        label: "Döviz Kurları",
        icon: "pi pi-dollar",
        href: "/export/exchange-rates",
        visible: can(PERMISSIONS.ExportFinanceView),
      },
    ].filter((item) => item.visible);

    const groups: NavGroup[] = [];
    if (exportOps.length > 0) {
      groups.push({
        id: "group-export",
        label: "İhracat İşlemleri",
        icon: "pi pi-globe",
        items: exportOps,
      });
    }
    if (financeOps.length > 0) {
      groups.push({
        id: "group-finance",
        label: "Finans ve Kurlar",
        icon: "pi pi-wallet",
        items: financeOps,
      });
    }
    if (adminOps.length > 0) {
      groups.push({
        id: "group-admin",
        label: "Sistem Yönetimi",
        icon: "pi pi-cog",
        items: adminOps,
      });
    }

    return {
      topLeaves,
      groups,
      allLeaves: [...topLeaves, ...exportOps, ...financeOps, ...adminOps],
    };
  }, [
    activeModuleContext,
    can,
    canAny,
    canAccessAudit,
    canAccessSystemSettings,
    canAccessMessaging,
  ]);

  const collapsedItems = sections.allLeaves;

  const brandHref =
    activeModuleContext === "hr"
      ? (getFirstHrRoute(user) ?? "/hr")
      : (getFirstExportRoute(user) ?? "/");
  const brandLabel = activeModuleContext === "hr" ? "ERP · İK" : "ERP";

  const renderExpandedNav = () => (
    <div className="space-y-0.5">
      {sections.topLeaves.map((leaf) => {
        const active = isActivePath(leaf.href);
        const pending = isNavigating && targetPath === leaf.href;
        return (
          <button
            key={leaf.id}
            type="button"
            onMouseEnter={() => router.prefetch(leaf.href)}
            onClick={() => navigateTo(leaf.href, leaf.label)}
            className={`group flex w-full cursor-pointer items-center gap-2.5 rounded-lg border-0 px-2.5 py-2 text-left text-[13.5px] transition-colors duration-150 ${
              active || pending
                ? "bg-white font-semibold text-slate-950 shadow-[0_1px_3px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/90"
                : "bg-transparent font-medium text-slate-600 hover:bg-slate-200/50 hover:text-slate-900"
            }`}
          >
            <i
              className={`${pending ? "pi pi-spin pi-spinner" : leaf.icon} shrink-0 text-[13px] transition-colors ${
                active || pending
                  ? "text-blue-600"
                  : "text-slate-400 group-hover:text-slate-600"
              }`}
            />
            <span className="truncate">{leaf.label}</span>
          </button>
        );
      })}

      {sections.groups.map((group) => {
        const isOpen = openGroups[group.id] ?? true;
        const hasActiveChild = group.items.some((leaf) =>
          isActivePath(leaf.href),
        );

        return (
          <div key={group.id} className="pt-4">
            <button
              type="button"
              onClick={() => toggleGroup(group.id)}
              aria-expanded={isOpen}
              className={`group flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border-0 bg-transparent px-2.5 py-1.5 text-left text-[11px] font-semibold uppercase tracking-[0.06em] transition-colors duration-150 ${
                hasActiveChild && !isOpen
                  ? "text-slate-700 hover:text-slate-950"
                  : "text-slate-400 hover:text-slate-700"
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate">{group.label}</span>
                {hasActiveChild && !isOpen ? (
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600"
                  />
                ) : null}
              </span>
              <i
                className={`pi pi-chevron-down shrink-0 text-[9px] text-slate-400 opacity-70 transition-opacity group-hover:opacity-100 ${
                  introActive ? "transition-transform duration-300" : ""
                } ${isOpen ? "rotate-180" : "rotate-0"}`}
              />
            </button>

            <div
              className={`grid ${
                introActive
                  ? "transition-[grid-template-rows,opacity] duration-300 ease-out"
                  : ""
              } ${
                isOpen
                  ? "grid-rows-[1fr] opacity-100"
                  : "grid-rows-[0fr] opacity-0"
              }`}
            >
              <div className="overflow-hidden">
                <div className="space-y-0.5 pt-0.5">
                  {group.items.map((leaf) => {
                    const active = isActivePath(leaf.href);
                    const pending = isNavigating && targetPath === leaf.href;

                    return (
                      <button
                        key={leaf.id}
                        type="button"
                        onMouseEnter={() => router.prefetch(leaf.href)}
                        onClick={() => navigateTo(leaf.href, leaf.label)}
                        className={`group flex w-full cursor-pointer items-center gap-2.5 rounded-lg border-0 px-2.5 py-2 text-left text-[13.5px] transition-colors duration-150 ${
                          active || pending
                            ? "bg-white font-semibold text-slate-950 shadow-[0_1px_3px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/90"
                            : "bg-transparent font-medium text-slate-600 hover:bg-slate-200/50 hover:text-slate-900"
                        }`}
                      >
                        <i
                          className={`${
                            pending ? "pi pi-spin pi-spinner" : leaf.icon
                          } shrink-0 text-[13px] transition-colors ${
                            active || pending
                              ? "text-blue-600"
                              : "text-slate-400 group-hover:text-slate-600"
                          }`}
                        />
                        <span className="truncate">{leaf.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );

  const brandBlock = (isCompact: boolean) => (
    <button
      type="button"
      onClick={() => navigateTo(brandHref, activeModuleContext === "hr" ? "İK Özeti" : "Ana Sayfa")}
      className={`flex h-16 w-full cursor-pointer items-center border-0 border-b border-slate-200/80 bg-[#f8fafc] text-left transition-colors hover:bg-slate-100/70 ${
        isCompact ? "justify-center px-2" : "gap-2.5 px-4"
      }`}
    >
      {isCompact ? (
        <Image
          src={BRAND_LOGO_URL}
          alt={BRAND_NAME}
          width={96}
          height={96}
          unoptimized
          loading="eager"
          className="h-10 w-10 object-contain"
        />
      ) : (
        <>
          <Image
            src={BRAND_LOGO_URL}
            alt={BRAND_NAME}
            width={120}
            height={120}
            unoptimized
            loading="eager"
            className="h-12 w-auto shrink-0 object-contain"
          />
          <span className="h-5 w-px shrink-0 bg-slate-200" />
          <span className="truncate text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {brandLabel}
          </span>
        </>
      )}
    </button>
  );

  const footerBlock = (isCompact: boolean) => (
    <div className="border-t border-slate-200/80 bg-[#f8fafc]">
      <div className={isCompact ? "flex justify-center p-2" : "px-3 pt-3 pb-2"}>
        <button
          type="button"
          data-pr-tooltip={isCompact ? "Bölüm Değiştir" : undefined}
          aria-label="Bölüm Değiştir"
          onClick={() => navigateTo("/modules", "Bölümler")}
          className={`flex cursor-pointer items-center rounded-lg border border-slate-200/90 bg-white text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-slate-300 hover:text-slate-950 ${
            isCompact
              ? "erp-collapsed-nav-btn h-10 w-10 justify-center p-0"
              : "w-full gap-2.5 px-3 py-2 text-[13px] font-medium"
          }`}
        >
          <i className="pi pi-th-large shrink-0 text-[13px] text-slate-500" />
          {!isCompact ? (
            <>
              <span className="flex-1 text-left">Bölüm Değiştir</span>
              <i className="pi pi-arrow-right text-[10px] text-slate-400" />
            </>
          ) : null}
        </button>
      </div>
      <div
        className={`px-4 pb-3 pt-1 text-[11px] text-slate-400 ${
          isCompact ? "px-2 text-center" : ""
        }`}
      >
        {isCompact ? "v1.0" : "v1.0 · Modüler ERP"}
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden shrink-0 flex-col border-r border-slate-200/80 bg-[#f8fafc] transition-[width] duration-200 lg:flex ${
          collapsed ? "w-[72px]" : "w-64"
        }`}
      >
        {brandBlock(collapsed)}

        {collapsed ? (
          <nav
            aria-label="Ana menü"
            className="flex flex-1 flex-col items-center gap-1.5 overflow-y-auto px-2 py-4"
          >
            <Tooltip target=".erp-collapsed-nav-btn" position="right" />
            {collapsedItems.map((item) => {
              const active = isActivePath(item.href);
              const pending = isNavigating && targetPath === item.href;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-pr-tooltip={item.label}
                  aria-label={item.label}
                  onMouseEnter={() => router.prefetch(item.href)}
                  onClick={() => navigateTo(item.href, item.label)}
                  className={`erp-collapsed-nav-btn flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border-0 transition-colors ${
                    active || pending
                      ? "bg-white text-blue-600 shadow-[0_1px_3px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/90"
                      : "bg-transparent text-slate-500 hover:bg-slate-200/50 hover:text-slate-900"
                  }`}
                >
                  <i
                    className={`${pending ? "pi pi-spin pi-spinner" : item.icon} text-[15px]`}
                  />
                </button>
              );
            })}
          </nav>
        ) : (
          <nav
            aria-label="Ana menü"
            className="flex-1 overflow-y-auto px-3 py-4"
          >
            {renderExpandedNav()}
          </nav>
        )}

        {footerBlock(collapsed)}
      </aside>

      <PrimeSidebar
        visible={mobileOpen}
        position="left"
        onHide={onMobileClose}
        showCloseIcon={false}
        className="w-72 lg:hidden"
        pt={{
          header: { className: "hidden" },
          content: { className: "flex h-full flex-col p-0 bg-[#f8fafc]" },
        }}
      >
        <div className="flex items-center justify-between border-b border-slate-200/80 bg-[#f8fafc] pr-2">
          <div className="flex-1">{brandBlock(false)}</div>
          <button
            type="button"
            onClick={onMobileClose}
            aria-label="Menüyü kapat"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-slate-500 hover:bg-slate-200/60 hover:text-slate-800"
          >
            <i className="pi pi-times text-sm" />
          </button>
        </div>

        <nav
          aria-label="Mobil ana menü"
          className="flex-1 overflow-y-auto px-3 py-4"
        >
          {renderExpandedNav()}
        </nav>

        {footerBlock(false)}
      </PrimeSidebar>
    </>
  );
}
