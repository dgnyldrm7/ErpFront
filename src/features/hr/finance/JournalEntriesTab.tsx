"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Tag } from "primereact/tag";
import { showGlobalToast } from "@/app/providers";
import { HrPill } from "@/components/hr/HrUiPrimitives";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { ErpDataTable } from "@/components/shared/ErpDataTable";
import type { ErpColumnDef } from "@/components/shared/ErpDataTable";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import {
  getHrJournalEntries,
  markHrJournalEntryExported,
} from "@/features/hr/finance/api";
import { showApiErrorToast } from "@/lib/errors";
import { formatCurrency, formatDate } from "@/lib/formatters";
import { JOURNAL_STATUS_META } from "@/lib/hrConstants";
import type { HrAccountingJournalEntryDto } from "@/types/hr";

export function JournalEntriesTab({ canManage }: { canManage: boolean }) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<HrAccountingJournalEntryDto | null>(
    null,
  );

  const journalsQuery = useQuery({
    queryKey: ["hr", "finance", "journal-entries"],
    queryFn: () => getHrJournalEntries(),
  });

  const exportMutation = useMutation({
    mutationFn: markHrJournalEntryExported,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["hr", "finance", "journal-entries"],
      });
      showGlobalToast({
        severity: "success",
        summary: "İşaretlendi",
        detail: "Yevmiye fişi dışa aktarıldı olarak işaretlendi.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const columns: ErpColumnDef<HrAccountingJournalEntryDto>[] = [
    { field: "entryNumber", header: "Fiş No", width: "12rem" },
    {
      field: "entryDate",
      header: "Tarih",
      body: (r) => formatDate(r.entryDate),
    },
    {
      field: "totalDebit",
      header: "Toplam Borç",
      align: "right",
      body: (r) => formatCurrency(r.totalDebit, "TRY"),
    },
    {
      field: "totalCredit",
      header: "Toplam Alacak",
      align: "right",
      body: (r) => formatCurrency(r.totalCredit, "TRY"),
    },
    {
      field: "status",
      header: "Durum",
      align: "center",
      body: (r) => (
        <Tag
          value={JOURNAL_STATUS_META[r.status].label}
          severity={JOURNAL_STATUS_META[r.status].severity}
        />
      ),
    },
  ];

  const debitLines = (selected?.lines ?? []).filter((l) => l.debit > 0);
  const creditLines = (selected?.lines ?? []).filter((l) => l.credit > 0);
  const isBalanced = selected
    ? Math.abs(selected.totalDebit - selected.totalCredit) < 0.01
    : false;

  if (journalsQuery.isError) {
    return (
      <QueryErrorState
        error={journalsQuery.error}
        entityName="Yevmiye Fişleri"
        onRetry={() => void journalsQuery.refetch()}
      />
    );
  }

  return (
    <>
      <ErpDataTable
        data={journalsQuery.data ?? []}
        columns={columns}
        dataKey="id"
        loading={journalsQuery.isLoading}
        exportFilename="ik-yevmiye-fisleri"
        onRowClick={(r) => setSelected(r)}
        rowActions={(row) => (
          <>
            <Button
              type="button"
              icon="pi pi-eye"
              tooltip="BORÇ / ALACAK Detayı"
              text
              rounded
              size="small"
              onClick={() => setSelected(row)}
            />
            {canManage && row.status === "Posted" ? (
              <Button
                type="button"
                icon="pi pi-check"
                tooltip="Dışa Aktarıldı İşaretle"
                severity="success"
                text
                rounded
                size="small"
                loading={exportMutation.isPending}
                onClick={() => exportMutation.mutate(row.id)}
              />
            ) : null}
          </>
        )}
      />

      {/* 2 Sütunlu BORÇ | ALACAK Yevmiye Fişi Detayı (Referans 6) */}
      <DetailDrawer
        visible={Boolean(selected)}
        onHide={() => setSelected(null)}
        title={`Yevmiye Fişi · ${selected?.entryNumber ?? ""}`}
        subtitle={
          selected ? `Tarih: ${formatDate(selected.entryDate)}` : undefined
        }
        widthClassName="w-full sm:w-[900px]"
      >
        {selected ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4">
                <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                  Borç
                </div>
                <div className="divide-y divide-slate-200/70">
                  {debitLines.map((line) => (
                    <div
                      key={line.lineNumber}
                      className="flex items-start justify-between gap-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="font-mono text-[11px] text-slate-400">
                          {line.accountCode}
                          {line.costCenterCode
                            ? ` · ${line.costCenterCode}`
                            : ""}
                        </div>
                        <div className="truncate text-[13px] font-medium text-slate-900">
                          {line.accountName}
                        </div>
                      </div>
                      <span className="shrink-0 text-[13px] font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(line.debit, "TRY")}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4">
                <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                  Alacak
                </div>
                <div className="divide-y divide-slate-200/70">
                  {creditLines.map((line) => (
                    <div
                      key={line.lineNumber}
                      className="flex items-start justify-between gap-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="font-mono text-[11px] text-slate-400">
                          {line.accountCode}
                        </div>
                        <div className="truncate text-[13px] font-medium text-slate-900">
                          {line.accountName}
                        </div>
                      </div>
                      <span className="shrink-0 text-[13px] font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(line.credit, "TRY")}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div
              className={`flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 ${
                isBalanced
                  ? "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-200"
                  : "bg-rose-50 text-rose-800 ring-1 ring-inset ring-rose-200"
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-semibold">
                <i
                  className={
                    isBalanced ? "pi pi-check-circle" : "pi pi-times-circle"
                  }
                />
                <span>
                  {isBalanced
                    ? "Fiş dengeli (Borç = Alacak)"
                    : "Fiş dengesiz"}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-sm font-bold tabular-nums">
                <span>{formatCurrency(selected.totalDebit, "TRY")}</span>
                <HrPill tone={isBalanced ? "emerald" : "rose"} size="xs">
                  {JOURNAL_STATUS_META[selected.status].label}
                </HrPill>
              </div>
            </div>
          </div>
        ) : null}
      </DetailDrawer>
    </>
  );
}
