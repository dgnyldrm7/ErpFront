"use client";

import { useQuery } from "@tanstack/react-query";
import { Column } from "primereact/column";
import { DataTable } from "primereact/datatable";
import { ProgressBar } from "primereact/progressbar";
import { Skeleton } from "primereact/skeleton";
import { Tag } from "primereact/tag";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { getCustomerRiskSummary } from "@/features/export/customers/api";
import { BALANCE_STATUS_SEVERITY } from "@/lib/constants";
import { formatCurrency, formatPercent } from "@/lib/formatters";
import type { CustomerBalanceSummaryDto, ExportCustomerDto } from "@/types/api";

export function CustomerRiskDrawer({
  customer,
  visible,
  onHide,
}: {
  customer: ExportCustomerDto | null;
  visible: boolean;
  onHide: () => void;
}) {
  const riskQuery = useQuery({
    queryKey: ["export", "customers", customer?.id, "risk-summary"],
    queryFn: () => getCustomerRiskSummary(customer!.id),
    enabled: Boolean(visible && customer?.id),
  });

  const risk = riskQuery.data;

  return (
    <DetailDrawer
      visible={visible}
      onHide={onHide}
      title={customer ? `${customer.companyName} — Risk Özeti` : "Risk Özeti"}
      subtitle="Risk limiti kullanımı, vadesi geçmiş tutar ve döviz bazlı bakiye özeti."
      widthClassName="w-full sm:w-[560px]"
    >
      {riskQuery.isLoading ? (
        <div className="space-y-3">
          <Skeleton height="5rem" />
          <Skeleton height="8rem" />
        </div>
      ) : risk ? (
        <div className="space-y-5">
          {risk.isRiskLimitExceeded ? (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              <i className="pi pi-exclamation-circle mt-0.5" />
              <span>
                <strong>Risk Limiti Aşıldı!</strong> Mevcut risk maruziyeti
                tanımlı limitin üzerinde.
              </span>
            </div>
          ) : risk.isNearRiskLimit ? (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              <i className="pi pi-exclamation-triangle mt-0.5" />
              <span>
                <strong>Risk Limitine Yaklaşıldı (%85+):</strong> Yeni sipariş
                onaylarında kontrol önerilir.
              </span>
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <span className="text-[11px] text-slate-500">Risk Limiti</span>
              <p className="m-0 mt-1 text-base font-semibold text-slate-900 tabular-nums">
                {formatCurrency(risk.riskLimit, risk.currency)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <span className="text-[11px] text-slate-500">Mevcut Risk</span>
              <p className="m-0 mt-1 text-base font-semibold text-slate-900 tabular-nums">
                {formatCurrency(risk.currentExposure, risk.currency)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <span className="text-[11px] text-slate-500">Kullanılabilir Limit</span>
              <p
                className={`m-0 mt-1 text-base font-semibold tabular-nums ${
                  risk.availableRiskLimit < 0 ? "text-red-700" : "text-emerald-700"
                }`}
              >
                {formatCurrency(risk.availableRiskLimit, risk.currency)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <span className="text-[11px] text-slate-500">Vadesi Geçmiş</span>
              <p
                className={`m-0 mt-1 text-base font-semibold tabular-nums ${
                  risk.overdueAmount > 0 ? "text-red-700" : "text-slate-700"
                }`}
              >
                {formatCurrency(risk.overdueAmount, risk.currency)}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">
                Limit Kullanım Oranı
              </span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {formatPercent(risk.riskUtilizationPercent)}
              </span>
            </div>
            <ProgressBar
              value={Math.min(100, Math.max(0, risk.riskUtilizationPercent))}
              showValue={false}
              color={
                risk.isRiskLimitExceeded
                  ? "#dc2626"
                  : risk.isNearRiskLimit
                    ? "#d97706"
                    : "#2563eb"
              }
              style={{ height: "8px" }}
            />
          </div>

          <div className="space-y-2">
            <h3 className="m-0 text-sm font-semibold text-slate-800">
              Döviz Bazlı Bakiye Özeti
            </h3>
            <DataTable
              value={risk.balancesByCurrency}
              dataKey="currency"
              size="small"
              stripedRows
              emptyMessage="Sipariş bakiyesi bulunmuyor."
              className="erp-datatable rounded-lg border border-slate-200 overflow-hidden"
            >
              <Column field="currency" header="Döviz" />
              <Column
                header="Toplam Sipariş"
                align="right"
                body={(r: CustomerBalanceSummaryDto) => (
                  <span className="tabular-nums">
                    {formatCurrency(r.totalOrderedAmount, r.currency)}
                  </span>
                )}
              />
              <Column
                header="Tahsil Edilen"
                align="right"
                body={(r: CustomerBalanceSummaryDto) => (
                  <span className="tabular-nums">
                    {formatCurrency(r.totalPaidAmount, r.currency)}
                  </span>
                )}
              />
              <Column
                header="Kalan"
                align="right"
                body={(r: CustomerBalanceSummaryDto) => (
                  <span className="font-semibold tabular-nums">
                    {formatCurrency(r.remainingBalance, r.currency)}
                  </span>
                )}
              />
              <Column
                header="Durum"
                body={(r: CustomerBalanceSummaryDto) => (
                  <Tag
                    value={r.balanceStatus}
                    severity={BALANCE_STATUS_SEVERITY[r.balanceStatus]}
                  />
                )}
              />
            </DataTable>
          </div>
        </div>
      ) : (
        <p className="text-sm text-slate-500">Risk özeti yüklenemedi.</p>
      )}
    </DetailDrawer>
  );
}

