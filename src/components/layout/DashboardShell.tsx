"use client";

import { Suspense, useState } from "react";
import type { ReactNode } from "react";
import { ConnectivityBanner } from "@/components/layout/ConnectivityBanner";
import { useNavigationProgress } from "@/components/layout/NavigationProgress";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";

function DashboardMainContent({ children }: { children: ReactNode }) {
  const { currentPath, isNavigating, targetPath, targetLabel } =
    useNavigationProgress();

  const showOverlay =
    isNavigating &&
    targetPath !== null &&
    targetPath !== "/modules" &&
    targetPath !== "/login";

  return (
    <main className="relative flex-1 p-4 md:p-6">
      {showOverlay ? (
        <div
          role="status"
          aria-live="polite"
          className="erp-pill-in pointer-events-none fixed left-1/2 top-20 z-40 inline-flex items-center gap-2.5 rounded-full border border-blue-200/90 bg-white/95 px-4 py-2 text-xs font-medium text-slate-700 shadow-md backdrop-blur-xs"
        >
          <i className="pi pi-spin pi-spinner text-xs text-blue-600" />
          <span>
            {targetLabel ? `${targetLabel} yükleniyor...` : "Sayfa hazırlanıyor..."}
          </span>
        </div>
      ) : null}

      <div
        className={`transition-opacity duration-150 ${
          showOverlay ? "pointer-events-none opacity-55" : "opacity-100"
        }`}
      >
        <div key={currentPath || "initial"} className="erp-page-enter">
          {children}
        </div>
      </div>
    </main>
  );
}

export function DashboardShell({ children }: { children: ReactNode }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState<boolean>(false);

  return (
    <div className="flex min-h-screen w-full bg-slate-50">
      <Suspense fallback={null}>
        <Sidebar
          collapsed={sidebarCollapsed}
          mobileOpen={mobileDrawerOpen}
          onMobileClose={() => setMobileDrawerOpen(false)}
        />
      </Suspense>

      <div className="flex min-w-0 flex-1 flex-col">
        <Suspense
          fallback={
            <header className="h-16 shrink-0 border-b border-slate-200 bg-white" />
          }
        >
          <Topbar
            sidebarCollapsed={sidebarCollapsed}
            onToggleSidebar={() => setSidebarCollapsed((prev) => !prev)}
            onOpenMobileMenu={() => setMobileDrawerOpen(true)}
          />
        </Suspense>

        <ConnectivityBanner />

        <DashboardMainContent>{children}</DashboardMainContent>
      </div>
    </div>
  );
}
