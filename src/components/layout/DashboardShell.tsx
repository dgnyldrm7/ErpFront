"use client";

import { Suspense, useState } from "react";
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ConnectivityBanner } from "@/components/layout/ConnectivityBanner";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";

function DashboardMainContent({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <main className="relative flex-1 p-4 md:p-6">
      <div key={pathname} className="erp-page-enter">
        {children}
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

        <Suspense
          fallback={
            <main className="relative flex-1 p-4 md:p-6">{children}</main>
          }
        >
          <DashboardMainContent>{children}</DashboardMainContent>
        </Suspense>
      </div>
    </div>
  );
}
