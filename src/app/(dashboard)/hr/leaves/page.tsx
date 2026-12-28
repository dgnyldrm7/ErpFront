"use client";

import { useState } from "react";
import { PermissionGate } from "@/components/auth/PermissionGate";
import {
  HrPageHeader,
  HrSegmentedControl,
} from "@/components/hr/HrUiPrimitives";
import { useAuth } from "@/features/auth/AuthContext";
import { LeavePoliciesTab } from "@/features/hr/leaves/LeavePoliciesTab";
import { LeaveRequestsTab } from "@/features/hr/leaves/LeaveRequestsTab";
import { LeaveTypesTab } from "@/features/hr/leaves/LeaveTypesTab";
import { TeamAvailabilityTab } from "@/features/hr/leaves/TeamAvailabilityTab";
import { PERMISSIONS } from "@/lib/constants";

type LeaveTabKey = "requests" | "availability" | "types" | "policies";

function LeavesContent() {
  const { can } = useAuth();
  const canRequest = can(PERMISSIONS.HrLeavesRequest);
  const canApprove = can(PERMISSIONS.HrLeavesApprove);
  const canManagePolicies = can(PERMISSIONS.HrLeavesManagePolicies);
  const [tab, setTab] = useState<LeaveTabKey>("requests");

  return (
    <div className="space-y-5">
      <HrPageHeader
        eyebrow="İnsan Kaynakları · İzin"
        title="İzin Yönetimi"
        subtitle="Yaş ve kıdem hak ediş doğrulamalı izin talepleri, ekip uygunluğu ve 4857 uyumlu izin süreleri."
      />

      <HrSegmentedControl<LeaveTabKey>
        value={tab}
        onChange={setTab}
        options={[
          { value: "requests", label: "İzin Talepleri", icon: "pi pi-calendar-minus" },
          { value: "availability", label: "Ekip Uygunluğu & Bakiye", icon: "pi pi-users" },
          { value: "types", label: "İzin Türleri", icon: "pi pi-list" },
          { value: "policies", label: "İzin Politikaları", icon: "pi pi-sliders-h" },
        ]}
      />

      <div className="hr-card p-4 sm:p-5">
        {tab === "requests" ? (
          <LeaveRequestsTab canRequest={canRequest} canApprove={canApprove} />
        ) : null}
        {tab === "availability" ? (
          <TeamAvailabilityTab canManagePolicies={canManagePolicies} />
        ) : null}
        {tab === "types" ? (
          <LeaveTypesTab canManage={canManagePolicies} />
        ) : null}
        {tab === "policies" ? (
          <LeavePoliciesTab canManage={canManagePolicies} />
        ) : null}
      </div>
    </div>
  );
}

export default function HrLeavesPage() {
  return (
    <PermissionGate
      anyOf={[PERMISSIONS.HrLeavesView, PERMISSIONS.HrLeavesRequest]}
      pageLevel
    >
      <LeavesContent />
    </PermissionGate>
  );
}
