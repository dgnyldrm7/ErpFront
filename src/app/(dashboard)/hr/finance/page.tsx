"use client";

import { useState } from "react";
import { PermissionGate } from "@/components/auth/PermissionGate";
import {
  HrPageHeader,
  HrSegmentedControl,
} from "@/components/hr/HrUiPrimitives";
import { useAuth } from "@/features/auth/AuthContext";
import { AccountMappingsTab } from "@/features/hr/finance/AccountMappingsTab";
import { BranchExpensesTab } from "@/features/hr/finance/BranchExpensesTab";
import { JournalEntriesTab } from "@/features/hr/finance/JournalEntriesTab";
import { PaymentBatchesTab } from "@/features/hr/finance/PaymentBatchesTab";
import { PERMISSIONS } from "@/lib/constants";

type FinanceTabKey = "payments" | "journals" | "expenses" | "mappings";

function FinanceContent() {
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.HrFinanceManage);
  const [tab, setTab] = useState<FinanceTabKey>("payments");

  return (
    <div className="space-y-5">
      <HrPageHeader
        eyebrow="İnsan Kaynakları · Muhasebe"
        title="Finans & Muhasebe"
        subtitle="IBAN'lı maaş ödeme listeleri, dengeli yevmiye fişleri, şube gider kayıtları ve hesap eşleştirmeleri."
      />

      <HrSegmentedControl<FinanceTabKey>
        value={tab}
        onChange={setTab}
        options={[
          { value: "payments", label: "Ödeme Listeleri", icon: "pi pi-credit-card" },
          { value: "journals", label: "Yevmiye Fişleri", icon: "pi pi-book" },
          { value: "expenses", label: "Şube Giderleri", icon: "pi pi-chart-bar" },
          { value: "mappings", label: "Hesap Eşleştirmeleri", icon: "pi pi-link" },
        ]}
      />

      <div className="hr-card p-4 sm:p-5">
        {tab === "payments" ? <PaymentBatchesTab canManage={canManage} /> : null}
        {tab === "journals" ? <JournalEntriesTab canManage={canManage} /> : null}
        {tab === "expenses" ? <BranchExpensesTab /> : null}
        {tab === "mappings" ? <AccountMappingsTab canManage={canManage} /> : null}
      </div>
    </div>
  );
}

export default function HrFinancePage() {
  return (
    <PermissionGate permission={PERMISSIONS.HrFinanceView} pageLevel>
      <FinanceContent />
    </PermissionGate>
  );
}
