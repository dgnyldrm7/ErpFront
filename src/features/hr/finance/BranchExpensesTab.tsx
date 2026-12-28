"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { ErpDataTable } from "@/components/shared/ErpDataTable";
import type { ErpColumnDef } from "@/components/shared/ErpDataTable";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { getHrBranchExpenses } from "@/features/hr/finance/api";
import { getHrBranches } from "@/features/hr/organization/api";
import { formatCurrency } from "@/lib/formatters";
import { TR_MONTH_OPTIONS } from "@/lib/hrConstants";
import type { HrBranchExpenseRecordDto } from "@/types/hr";

export function BranchExpensesTab() {
  const [year, setYear] = useState(2026);
  const [month, setMonth] = useState<number | null>(null);
  const [branchId, setBranchId] = useState<string | null>(null);

  const branchesQuery = useQuery({
    queryKey: ["hr", "branches", { includeInactive: false }],
    queryFn: () => getHrBranches(false),
  });

  const expensesQuery = useQuery({
    queryKey: ["hr", "finance", "branch-expenses", { year, month, branchId }],
    queryFn: () =>
      getHrBranchExpenses({
        year,
        month: month ?? undefined,
        branchId: branchId ?? undefined,
      }),
  });

  const totals = useMemo(() => {
    const list = expensesQuery.data ?? [];
    return {
      gross: list.reduce((s, r) => s + r.grossWagesTotal, 0),
      sgk: list.reduce((s, r) => s + r.employerSocialSecurityTotal, 0),
      total: list.reduce((s, r) => s + r.totalPersonnelCost, 0),
    };
  }, [expensesQuery.data]);

  const columns: ErpColumnDef<HrBranchExpenseRecordDto>[] = [
    {
      field: "month",
      header: "Dönem",
      body: (r) => `${r.year} / ${String(r.month).padStart(2, "0")}`,
    },
    { field: "branchName", header: "Şube" },
    { field: "departmentName", header: "Departman" },
    { field: "costCenterCode", header: "Maliyet Merkezi" },
    { field: "employeeCount", header: "Personel", align: "right" },
    {
      field: "grossWagesTotal",
      header: "Brüt Ücret",
      align: "right",
      body: (r) => formatCurrency(r.grossWagesTotal, "TRY"),
    },
    {
      field: "employerSocialSecurityTotal",
      header: "İşveren SGK",
      align: "right",
      body: (r) => formatCurrency(r.employerSocialSecurityTotal, "TRY"),
    },
    {
      field: "totalPersonnelCost",
      header: "Toplam Maliyet",
      align: "right",
      body: (r) => (
        <span className="font-semibold text-blue-700 tabular-nums">
          {formatCurrency(r.totalPersonnelCost, "TRY")}
        </span>
      ),
    },
  ];

  if (expensesQuery.isError) {
    return (
      <QueryErrorState
        error={expensesQuery.error}
        entityName="Şube Giderleri"
        onRetry={() => void expensesQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <span className="text-xs text-slate-500">Toplam Brüt Ücret</span>
          <div className="text-lg font-semibold text-slate-900 tabular-nums">
            {formatCurrency(totals.gross, "TRY")}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <span className="text-xs text-slate-500">Toplam İşveren SGK</span>
          <div className="text-lg font-semibold text-slate-900 tabular-nums">
            {formatCurrency(totals.sgk, "TRY")}
          </div>
        </div>
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-3">
          <span className="text-xs text-blue-700">Toplam Personel Maliyeti</span>
          <div className="text-lg font-semibold text-blue-900 tabular-nums">
            {formatCurrency(totals.total, "TRY")}
          </div>
        </div>
      </div>

      <ErpDataTable
        data={expensesQuery.data ?? []}
        columns={columns}
        dataKey="id"
        loading={expensesQuery.isLoading}
        exportFilename={`ik-sube-giderleri-${year}`}
        filterBar={
          <>
            <InputNumber
              value={year}
              onValueChange={(e) => setYear(e.value ?? 2026)}
              useGrouping={false}
              className="w-24"
            />
            <Dropdown
              value={month}
              options={TR_MONTH_OPTIONS}
              onChange={(e) => setMonth(e.value ?? null)}
              placeholder="Tüm Aylar"
              showClear
              className="w-36"
            />
            <Dropdown
              value={branchId}
              options={(branchesQuery.data ?? []).map((b) => ({
                label: b.name,
                value: b.id,
              }))}
              onChange={(e) => setBranchId(e.value ?? null)}
              placeholder="Şube"
              showClear
              className="w-48"
            />
          </>
        }
      />
    </div>
  );
}

