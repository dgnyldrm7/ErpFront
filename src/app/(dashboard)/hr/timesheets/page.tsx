"use client";

import { useState } from "react";
import { PermissionGate } from "@/components/auth/PermissionGate";
import {
  HrPageHeader,
  HrSegmentedControl,
} from "@/components/hr/HrUiPrimitives";
import { useAuth } from "@/features/auth/AuthContext";
import { AttendanceTab } from "@/features/hr/timesheets/AttendanceTab";
import { MonthlyTimesheetsTab } from "@/features/hr/timesheets/MonthlyTimesheetsTab";
import { OvertimesTab } from "@/features/hr/timesheets/OvertimesTab";
import { ShiftsTab } from "@/features/hr/timesheets/ShiftsTab";
import { PERMISSIONS } from "@/lib/constants";

type TimesheetTabKey = "monthly" | "shifts" | "attendance" | "overtimes";

function TimesheetsContent() {
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.HrTimesheetsManage);
  const canApprove = can(PERMISSIONS.HrTimesheetsApprove);
  const [tab, setTab] = useState<TimesheetTabKey>("monthly");

  return (
    <div className="space-y-5">
      <HrPageHeader
        eyebrow="İnsan Kaynakları · Devam"
        title="Puantaj & Vardiya"
        subtitle="Aylık SGK puantajı, sözleşme kuralları, resmî tatiller, onaylı izin ve fazla mesai dökümleri."
      />

      <HrSegmentedControl<TimesheetTabKey>
        value={tab}
        onChange={setTab}
        options={[
          { value: "monthly", label: "Aylık Puantaj", icon: "pi pi-calendar" },
          { value: "shifts", label: "Vardiya Planları", icon: "pi pi-clock" },
          { value: "attendance", label: "Devam Kayıtları", icon: "pi pi-check-square" },
          { value: "overtimes", label: "Fazla Mesai", icon: "pi pi-bolt" },
        ]}
      />

      <div className="hr-card p-4 sm:p-5">
        {tab === "monthly" ? (
          <MonthlyTimesheetsTab canManage={canManage} canApprove={canApprove} />
        ) : null}
        {tab === "shifts" ? <ShiftsTab canManage={canManage} /> : null}
        {tab === "attendance" ? <AttendanceTab canManage={canManage} /> : null}
        {tab === "overtimes" ? (
          <OvertimesTab canManage={canManage} canApprove={canApprove} />
        ) : null}
      </div>
    </div>
  );
}

export default function HrTimesheetsPage() {
  return (
    <PermissionGate permission={PERMISSIONS.HrTimesheetsView} pageLevel>
      <TimesheetsContent />
    </PermissionGate>
  );
}
