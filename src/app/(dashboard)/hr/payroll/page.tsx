"use client";

import { useState } from "react";
import { Button } from "primereact/button";
import { PermissionGate } from "@/components/auth/PermissionGate";
import {
  HrPageHeader,
  HrSegmentedControl,
} from "@/components/hr/HrUiPrimitives";
import { useSmoothNavigate } from "@/components/layout/NavigationProgress";
import { useAuth } from "@/features/auth/AuthContext";
import { DeductionsTab } from "@/features/hr/payroll/DeductionsTab";
import { ExtraItemsTab } from "@/features/hr/payroll/ExtraItemsTab";
import { PayrollParametersTab } from "@/features/hr/payroll/PayrollParametersTab";
import { PayrollPeriodsTab } from "@/features/hr/payroll/PayrollPeriodsTab";
import { PERMISSIONS } from "@/lib/constants";

type PayrollTabKey = "periods" | "deductions" | "extras" | "parameters";

function PayrollContent() {
  const navigate = useSmoothNavigate();
  const { can } = useAuth();
  const canViewPayroll = can(PERMISSIONS.HrPayrollView);
  const canCalculate = can(PERMISSIONS.HrPayrollCalculate);
  const canApprove = can(PERMISSIONS.HrPayrollApprove);
  const canManageConfig = can(PERMISSIONS.HrPayrollManageConfig);
  const canViewDeductions = can(PERMISSIONS.HrDeductionsView);
  const canManageDeductions = can(PERMISSIONS.HrDeductionsManage);

  const tabs: Array<{ value: PayrollTabKey; label: string; icon: string }> = [
    ...(canViewPayroll
      ? [{ value: "periods" as const, label: "Bordro Dönemleri", icon: "pi pi-wallet" }]
      : []),
    ...(canViewDeductions
      ? [{ value: "deductions" as const, label: "Kesintiler", icon: "pi pi-receipt" }]
      : []),
    ...(canViewPayroll
      ? [{ value: "extras" as const, label: "Ek Ödemeler", icon: "pi pi-plus-circle" }]
      : []),
    ...(canViewPayroll
      ? [{ value: "parameters" as const, label: "Parametreler", icon: "pi pi-sliders-h" }]
      : []),
  ];

  const [selectedTab, setSelectedTab] = useState<PayrollTabKey>(
    tabs[0]?.value ?? "periods",
  );
  const activeTab = tabs.some((t) => t.value === selectedTab)
    ? selectedTab
    : (tabs[0]?.value ?? "periods");

  return (
    <div className="space-y-5">
      <HrPageHeader
        eyebrow="İnsan Kaynakları · Ücret"
        title="Bordro & Kesintiler"
        subtitle="Dönemlik bordro hesaplama, atomik onay (yevmiye + ödeme listesi), kesintiler ve 2026 parametreleri."
        actions={
          can(PERMISSIONS.HrPayrollSimulate) ? (
            <Button
              type="button"
              label="2026 Bordro Simülatörü"
              icon="pi pi-calculator"
              size="small"
              onClick={() =>
                navigate("/hr/payroll/simulator", "2026 Bordro Simülatörü")
              }
            />
          ) : null
        }
      />

      <HrSegmentedControl<PayrollTabKey>
        value={activeTab}
        onChange={setSelectedTab}
        options={tabs}
      />

      <div className="hr-card p-4 sm:p-5">
        {activeTab === "periods" && canViewPayroll ? (
          <PayrollPeriodsTab
            canCalculate={canCalculate}
            canApprove={canApprove}
          />
        ) : null}
        {activeTab === "deductions" && canViewDeductions ? (
          <DeductionsTab canManage={canManageDeductions} />
        ) : null}
        {activeTab === "extras" && canViewPayroll ? (
          <ExtraItemsTab canCalculate={canCalculate} />
        ) : null}
        {activeTab === "parameters" && canViewPayroll ? (
          <PayrollParametersTab canManageConfig={canManageConfig} />
        ) : null}
      </div>
    </div>
  );
}

export default function HrPayrollPage() {
  return (
    <PermissionGate
      anyOf={[PERMISSIONS.HrPayrollView, PERMISSIONS.HrDeductionsView]}
      pageLevel
    >
      <PayrollContent />
    </PermissionGate>
  );
}
