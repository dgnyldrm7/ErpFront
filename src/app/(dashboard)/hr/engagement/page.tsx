"use client";

import { useState } from "react";
import { PermissionGate } from "@/components/auth/PermissionGate";
import {
  HrPageHeader,
  HrSegmentedControl,
} from "@/components/hr/HrUiPrimitives";
import { useAuth } from "@/features/auth/AuthContext";
import { GoalsTab } from "@/features/hr/engagement/GoalsTab";
import { PerformanceCyclesTab } from "@/features/hr/engagement/PerformanceCyclesTab";
import { ReviewsTab } from "@/features/hr/engagement/ReviewsTab";
import { SurveysTab } from "@/features/hr/engagement/SurveysTab";
import { PERMISSIONS } from "@/lib/constants";

type EngagementTabKey = "surveys" | "cycles" | "goals" | "reviews";

function EngagementContent() {
  const { can } = useAuth();
  const canViewPerf = can(PERMISSIONS.HrPerformanceView);
  const canManagePerf = can(PERMISSIONS.HrPerformanceManage);
  const canViewSurveys = can(PERMISSIONS.HrSurveysView);
  const canManageSurveys = can(PERMISSIONS.HrSurveysManage);
  const canRespondSurveys = can(PERMISSIONS.HrSurveysRespond);
  const canSurveyAnalytics = can(PERMISSIONS.HrSurveysAnalytics);

  const tabs: Array<{ value: EngagementTabKey; label: string; icon: string }> = [
    ...(canViewSurveys
      ? [{ value: "surveys" as const, label: "Anketler & eNPS", icon: "pi pi-heart" }]
      : []),
    ...(canViewPerf
      ? [
          { value: "cycles" as const, label: "Dönemler", icon: "pi pi-calendar" },
          { value: "goals" as const, label: "Hedefler", icon: "pi pi-flag" },
          { value: "reviews" as const, label: "Değerlendirmeler", icon: "pi pi-star" },
        ]
      : []),
  ];

  const [selectedTab, setSelectedTab] = useState<EngagementTabKey>(
    tabs[0]?.value ?? "surveys",
  );
  const activeTab = tabs.some((t) => t.value === selectedTab)
    ? selectedTab
    : (tabs[0]?.value ?? "surveys");

  return (
    <div className="space-y-5">
      <HrPageHeader
        eyebrow="İnsan Kaynakları · Deneyim"
        title="Performans & Anketler"
        subtitle="Performans dönemleri, hedef takibi, değerlendirmeler ve departman bazlı anonim koşullu eNPS anketleri."
      />

      <HrSegmentedControl<EngagementTabKey>
        value={activeTab}
        onChange={setSelectedTab}
        options={tabs}
      />

      <div className="hr-card p-4 sm:p-5">
        {activeTab === "surveys" && canViewSurveys ? (
          <SurveysTab
            canManage={canManageSurveys}
            canRespond={canRespondSurveys}
            canAnalytics={canSurveyAnalytics}
          />
        ) : null}
        {activeTab === "cycles" && canViewPerf ? (
          <PerformanceCyclesTab canManage={canManagePerf} />
        ) : null}
        {activeTab === "goals" && canViewPerf ? (
          <GoalsTab canManage={canManagePerf} />
        ) : null}
        {activeTab === "reviews" && canViewPerf ? (
          <ReviewsTab canManage={canManagePerf} />
        ) : null}
      </div>
    </div>
  );
}

export default function HrEngagementPage() {
  return (
    <PermissionGate
      anyOf={[PERMISSIONS.HrPerformanceView, PERMISSIONS.HrSurveysView]}
      pageLevel
    >
      <EngagementContent />
    </PermissionGate>
  );
}
