"use client";

import { useState } from "react";
import { PermissionGate } from "@/components/auth/PermissionGate";
import {
  HrPageHeader,
  HrSegmentedControl,
} from "@/components/hr/HrUiPrimitives";
import { useAuth } from "@/features/auth/AuthContext";
import { BranchesTab } from "@/features/hr/organization/BranchesTab";
import { DepartmentsTab } from "@/features/hr/organization/DepartmentsTab";
import { HolidaysTab } from "@/features/hr/organization/HolidaysTab";
import { PositionsTab } from "@/features/hr/organization/PositionsTab";
import { WorkSchedulesTab } from "@/features/hr/organization/WorkSchedulesTab";
import { PERMISSIONS } from "@/lib/constants";

type OrgTabKey = "branches" | "departments" | "positions" | "schedules" | "holidays";

function OrganizationContent() {
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.HrOrganizationManage);
  const [tab, setTab] = useState<OrgTabKey>("branches");

  return (
    <div className="space-y-5">
      <HrPageHeader
        eyebrow="İnsan Kaynakları · Yapılandırma"
        title="Organizasyon Yapısı"
        subtitle="Şubeler, departmanlar, pozisyonlar, çalışma saati şablonları ve resmî tatil takvimi."
      />

      <HrSegmentedControl<OrgTabKey>
        value={tab}
        onChange={setTab}
        options={[
          { value: "branches", label: "Şubeler", icon: "pi pi-building" },
          { value: "departments", label: "Departmanlar", icon: "pi pi-sitemap" },
          { value: "positions", label: "Pozisyonlar", icon: "pi pi-briefcase" },
          { value: "schedules", label: "Çalışma Şablonları", icon: "pi pi-clock" },
          { value: "holidays", label: "Resmî Tatiller", icon: "pi pi-flag" },
        ]}
      />

      <div className="hr-card p-4 sm:p-5">
        {tab === "branches" ? <BranchesTab canManage={canManage} /> : null}
        {tab === "departments" ? <DepartmentsTab canManage={canManage} /> : null}
        {tab === "positions" ? <PositionsTab canManage={canManage} /> : null}
        {tab === "schedules" ? <WorkSchedulesTab canManage={canManage} /> : null}
        {tab === "holidays" ? <HolidaysTab canManage={canManage} /> : null}
      </div>
    </div>
  );
}

export default function HrOrganizationPage() {
  return (
    <PermissionGate permission={PERMISSIONS.HrOrganizationView} pageLevel>
      <OrganizationContent />
    </PermissionGate>
  );
}
