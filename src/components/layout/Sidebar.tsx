"use client";

import { useCallback, useMemo } from "react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { PanelMenu } from "primereact/panelmenu";
import { Sidebar as PrimeSidebar } from "primereact/sidebar";
import { Tooltip } from "primereact/tooltip";
import type { MenuItem } from "primereact/menuitem";
import { useAuth } from "@/features/auth/AuthContext";
import {
  useNavigationProgress,
  useSmoothNavigate,
} from "@/components/layout/NavigationProgress";
import { BRAND_LOGO_URL, BRAND_NAME, PERMISSIONS } from "@/lib/constants";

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

export function Sidebar({
  collapsed,
  mobileOpen,
  onMobileClose,
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const navigate = useSmoothNavigate();
  const { isNavigating, targetPath } = useNavigationProgress();
  const { can, canAccessAudit, canAccessSystemSettings } = useAuth();

  const navigateTo = useCallback(
    (href: string, label?: string) => {
      navigate(href, label);
      onMobileClose();
    },
    [navigate, onMobileClose],
  );

  const isActivePath = useCallback(
    (href: string) => {
      if (href === "/") return pathname === "/";
      return pathname === href || pathname.startsWith(`${href}/`);
    },
    [pathname],
  );

  const sections = useMemo(() => {
    const overviewVisible = can(PERMISSIONS.ExportDashboardView);

    const exportOps: NavLeaf[] = [
      {
        id: "export-kanban",
        label: "Kanban Panosu",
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
        label: "Lojistik Kontakları",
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
        label: "İBKB / DAB Takibi",
        icon: "pi pi-file-check",
        href: "/export/ibkb",
        visible: can(PERMISSIONS.ExportIbkbView),
      },
      {
        id: "export-rates",
        label: "TCMB Döviz Kurları",
        icon: "pi pi-dollar",
        href: "/export/exchange-rates",
        visible: can(PERMISSIONS.ExportFinanceView),
      },
    ].filter((item) => item.visible);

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
        label: "Roller & Yetkiler",
        icon: "pi pi-shield",
        href: "/admin/roles",
        visible: can(PERMISSIONS.RolesView),
      },
      {
        id: "admin-audit",
        label: "Denetim Kayıtları",
        icon: "pi pi-history",
        href: "/admin/audit-logs",
        visible: canAccessAudit,
      },
      {
        id: "admin-system-settings",
        label: "Sistem & API Ayarları",
        icon: "pi pi-sliders-h",
        href: "/admin/system-settings",
        visible: canAccessSystemSettings,
      },
    ].filter((item) => item.visible);

    return { overviewVisible, exportOps, financeOps, adminOps };
  }, [can, canAccessAudit, canAccessSystemSettings]);

  const menuItems = useMemo<MenuItem[]>(() => {
    const items: MenuItem[] = [];

    if (sections.overviewVisible) {
      const pending = isNavigating && targetPath === "/";
      items.push({
        id: "overview",
        label: "Genel Özet",
        icon: pending ? "pi pi-spin pi-spinner" : "pi pi-home",
        className: isActivePath("/") || pending ? "erp-menu-active" : undefined,
        command: () => navigateTo("/", "Genel Özet"),
      });
    }

    if (sections.exportOps.length > 0) {
      items.push({
        id: "group-export",
        label: "İhracat Operasyonu",
        icon: "pi pi-globe",
        expanded: true,
        items: sections.exportOps.map((leaf) => {
          const pending = isNavigating && targetPath === leaf.href;
          return {
            id: leaf.id,
            label: leaf.label,
            icon: pending ? "pi pi-spin pi-spinner" : leaf.icon,
            className:
              isActivePath(leaf.href) || pending ? "erp-menu-active" : undefined,
            command: () => navigateTo(leaf.href, leaf.label),
          };
        }),
      });
    }

    if (sections.financeOps.length > 0) {
      items.push({
        id: "group-finance",
        label: "Finans & Kur",
        icon: "pi pi-wallet",
        expanded: true,
        items: sections.financeOps.map((leaf) => {
          const pending = isNavigating && targetPath === leaf.href;
          return {
            id: leaf.id,
            label: leaf.label,
            icon: pending ? "pi pi-spin pi-spinner" : leaf.icon,
            className:
              isActivePath(leaf.href) || pending ? "erp-menu-active" : undefined,
            command: () => navigateTo(leaf.href, leaf.label),
          };
        }),
      });
    }

    if (sections.adminOps.length > 0) {
      items.push({
        id: "group-admin",
        label: "Sistem Yönetimi",
        icon: "pi pi-cog",
        expanded: pathname.startsWith("/admin"),
        items: sections.adminOps.map((leaf) => {
          const pending = isNavigating && targetPath === leaf.href;
          return {
            id: leaf.id,
            label: leaf.label,
            icon: pending ? "pi pi-spin pi-spinner" : leaf.icon,
            className:
              isActivePath(leaf.href) || pending ? "erp-menu-active" : undefined,
            command: () => navigateTo(leaf.href, leaf.label),
          };
        }),
      });
    }

    return items;
  }, [isActivePath, isNavigating, navigateTo, pathname, sections, targetPath]);

  const collapsedItems = useMemo<NavLeaf[]>(() => {
    const list: NavLeaf[] = [];
    if (sections.overviewVisible) {
      list.push({
        id: "overview",
        label: "Genel Özet",
        icon: "pi pi-home",
        href: "/",
        visible: true,
      });
    }
    return [
      ...list,
      ...sections.exportOps,
      ...sections.financeOps,
      ...sections.adminOps,
    ];
  }, [sections]);

  const brandBlock = (isCompact: boolean) => (
    <button
      type="button"
      onClick={() => navigateTo("/", "Genel Özet")}
      className={`flex h-16 w-full cursor-pointer items-center border-0 border-b border-slate-200 bg-white text-left transition-colors hover:bg-slate-50 ${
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
            ERP
          </span>
        </>
      )}
    </button>
  );

  const footerBlock = (isCompact: boolean) => (
    <div className="border-t border-slate-200 bg-white">
      <div className={isCompact ? "flex justify-center p-2" : "px-3 pt-3 pb-2"}>
        <button
          type="button"
          data-pr-tooltip={isCompact ? "Modül Değiştir" : undefined}
          aria-label="Modül Değiştir"
          onClick={() => navigateTo("/modules", "Modüller")}
          className={`flex cursor-pointer items-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 ${
            isCompact
              ? "erp-collapsed-nav-btn h-10 w-10 justify-center p-0"
              : "w-full gap-2.5 px-3 py-2 text-xs font-medium"
          }`}
        >
          <i className="pi pi-th-large shrink-0 text-sm" />
          {!isCompact ? (
            <>
              <span className="flex-1 text-left">Modül Değiştir</span>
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
        className={`hidden shrink-0 flex-col border-r border-slate-200 bg-white transition-[width] duration-200 lg:flex ${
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
                    isActivePath(item.href) || pending
                      ? "bg-blue-50 text-blue-700"
                      : "bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <i
                    className={`${pending ? "pi pi-spin pi-spinner" : item.icon} text-base`}
                  />
                </button>
              );
            })}
          </nav>
        ) : (
          <nav
            aria-label="Ana menü"
            className="erp-sidebar-menu flex-1 overflow-y-auto px-3 py-4"
          >
            <PanelMenu model={menuItems} multiple className="w-full" />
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
          content: { className: "flex h-full flex-col p-0 bg-white" },
        }}
      >
        <div className="flex items-center justify-between border-b border-slate-200 pr-2">
          <div className="flex-1">{brandBlock(false)}</div>
          <button
            type="button"
            onClick={onMobileClose}
            aria-label="Menüyü kapat"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <i className="pi pi-times text-sm" />
          </button>
        </div>

        <nav
          aria-label="Mobil ana menü"
          className="erp-sidebar-menu flex-1 overflow-y-auto px-3 py-4"
        >
          <PanelMenu model={menuItems} multiple className="w-full" />
        </nav>

        {footerBlock(false)}
      </PrimeSidebar>
    </>
  );
}
