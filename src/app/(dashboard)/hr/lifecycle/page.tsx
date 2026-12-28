"use client";

import { useState } from "react";
import { PermissionGate } from "@/components/auth/PermissionGate";
import {
  HrPageHeader,
  HrSegmentedControl,
} from "@/components/hr/HrUiPrimitives";
import { useAuth } from "@/features/auth/AuthContext";
import { CandidatesTab } from "@/features/hr/lifecycle/CandidatesTab";
import { ChecklistTemplatesTab } from "@/features/hr/lifecycle/ChecklistTemplatesTab";
import { JobOpeningsTab } from "@/features/hr/lifecycle/JobOpeningsTab";
import { OffboardingTab } from "@/features/hr/lifecycle/OffboardingTab";
import { PERMISSIONS } from "@/lib/constants";

type LifecycleTabKey = "candidates" | "openings" | "templates" | "offboarding";

function LifecycleContent() {
  const { can } = useAuth();
  const canViewRecruit = can(PERMISSIONS.HrRecruitmentView);
  const canManageRecruit = can(PERMISSIONS.HrRecruitmentManage);
  const canViewLifecycle = can(PERMISSIONS.HrLifecycleView);
  const canManageLifecycle = can(PERMISSIONS.HrLifecycleManage);

  const tabs: Array<{ value: LifecycleTabKey; label: string; icon: string }> = [
    ...(canViewRecruit
      ? [
          { value: "candidates" as const, label: "Adaylar & İşe Alım", icon: "pi pi-user-plus" },
          { value: "openings" as const, label: "İş İlanları", icon: "pi pi-briefcase" },
        ]
      : []),
    ...(canViewLifecycle
      ? [
          { value: "templates" as const, label: "Kontrol Listeleri", icon: "pi pi-check-square" },
          { value: "offboarding" as const, label: "İşten Çıkış", icon: "pi pi-sign-out" },
        ]
      : []),
  ];

  const [selectedTab, setSelectedTab] = useState<LifecycleTabKey>(
    tabs[0]?.value ?? "candidates",
  );
  const activeTab = tabs.some((t) => t.value === selectedTab)
    ? selectedTab
    : (tabs[0]?.value ?? "candidates");

  return (
    <div className="space-y-5">
      <HrPageHeader
        eyebrow="İnsan Kaynakları · Yaşam Döngüsü"
        title="İşe Alım & Yaşam Döngüsü"
        subtitle="Açık pozisyonlar, aday değerlendirme kartları, onboarding şablonları ve işten çıkış süreçleri."
      />

      <HrSegmentedControl<LifecycleTabKey>
        value={activeTab}
        onChange={setSelectedTab}
        options={tabs}
      />

      <div className="hr-card p-4 sm:p-5">
        {activeTab === "openings" && canViewRecruit ? (
          <JobOpeningsTab canManage={canManageRecruit} />
        ) : null}
        {activeTab === "candidates" && canViewRecruit ? (
          <CandidatesTab canManage={canManageRecruit} />
        ) : null}
        {activeTab === "templates" && canViewLifecycle ? (
          <ChecklistTemplatesTab canManage={canManageLifecycle} />
        ) : null}
        {activeTab === "offboarding" && canViewLifecycle ? (
          <OffboardingTab canManage={canManageLifecycle} />
        ) : null}
      </div>
    </div>
  );
}

export default function HrLifecyclePage() {
  return (
    <PermissionGate
      anyOf={[PERMISSIONS.HrRecruitmentView, PERMISSIONS.HrLifecycleView]}
      pageLevel
    >
      <LifecycleContent />
    </PermissionGate>
  );
}
