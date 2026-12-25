"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Calendar } from "primereact/calendar";
import { InputText } from "primereact/inputtext";
import { Tag } from "primereact/tag";
import { PermissionGate } from "@/components/auth/PermissionGate";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { ErpDataTable } from "@/components/shared/ErpDataTable";
import type { ErpColumnDef } from "@/components/shared/ErpDataTable";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { getAuditLogs } from "@/features/admin/api";
import { PERMISSIONS } from "@/lib/constants";
import { formatDateTime, toApiDate, tryFormatJson } from "@/lib/formatters";
import type { AuditLogDto } from "@/types/api";

function AuditLogsContent() {
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState(20);
  const [search, setSearch] = useState("");
  const [userName, setUserName] = useState("");
  const [moduleFilter, setModuleFilter] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [entityName, setEntityName] = useState("");
  const [fromDate, setFromDate] = useState<Date | null>(null);
  const [toDate, setToDate] = useState<Date | null>(null);
  const [selectedLog, setSelectedLog] = useState<AuditLogDto | null>(null);

  const logsQuery = useQuery({
    queryKey: [
      "admin",
      "audit-logs",
      {
        page,
        rows,
        search,
        userName,
        moduleFilter,
        actionFilter,
        entityName,
        fromDate: toApiDate(fromDate),
        toDate: toApiDate(toDate),
      },
    ],
    queryFn: () =>
      getAuditLogs({
        pageNumber: page + 1,
        pageSize: rows,
        search: search.trim() || undefined,
        userName: userName.trim() || undefined,
        module: moduleFilter.trim() || undefined,
        action: actionFilter.trim() || undefined,
        entityName: entityName.trim() || undefined,
        fromDate: toApiDate(fromDate) ?? undefined,
        toDate: toApiDate(toDate) ?? undefined,
      }),
  });

  const columns = useMemo<ErpColumnDef<AuditLogDto>[]>(
    () => [
      {
        field: "timestamp",
        header: "Tarih / Saat",
        width: "10rem",
        sortable: false,
        body: (r) => (
          <span className="text-xs tabular-nums">
            {formatDateTime(r.timestamp)}
          </span>
        ),
      },
      {
        field: "userName",
        header: "Kullanıcı",
        width: "8.5rem",
        sortable: false,
        body: (r) => (
          <span className="font-mono text-xs">{r.userName || "-"}</span>
        ),
      },
      {
        field: "module",
        header: "Modül",
        width: "7.5rem",
        sortable: false,
        body: (r) => <Tag value={r.module} severity="secondary" />,
      },
      {
        field: "action",
        header: "İşlem",
        width: "9rem",
        sortable: false,
        body: (r) => (
          <Tag
            value={r.action}
            severity={
              r.action.includes("Delete")
                ? "danger"
                : r.action.includes("Create")
                  ? "success"
                  : "info"
            }
          />
        ),
      },
      {
        field: "entityName",
        header: "Varlık",
        width: "10rem",
        sortable: false,
        body: (r) => (
          <span className="font-mono text-xs">{r.entityName}</span>
        ),
      },
      {
        field: "summary",
        header: "Özet",
        width: "16rem",
        sortable: false,
        body: (r) => (
          <span className="line-clamp-1 text-xs text-slate-700">
            {r.summary || "-"}
          </span>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="m-0 text-xl font-semibold tracking-tight text-slate-900">
          Denetim Kayıtları (Audit Log)
        </h1>
        <p className="m-0 mt-1 text-sm text-slate-500">
          Yalnızca Admin rolü tarafından erişilebilen sistem değişiklik
          kayıtları. Detay ve JSON farkı için bir satıra tıklayın.
        </p>
      </div>

      {logsQuery.isError && !logsQuery.data ? (
        <QueryErrorState
          error={logsQuery.error}
          entityName="Denetim Kayıtları"
          onRetry={() => void logsQuery.refetch()}
          retrying={logsQuery.isFetching}
        />
      ) : (
        <ErpDataTable<AuditLogDto>
        data={logsQuery.data?.items ?? []}
        columns={columns}
        dataKey="id"
        loading={logsQuery.isLoading || logsQuery.isFetching}
        lazy
        totalRecords={logsQuery.data?.totalCount ?? 0}
        first={page * rows}
        rowsPerPage={rows}
        onPage={(e) => {
          setPage(e.page);
          setRows(e.rows);
        }}
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(0);
        }}
        searchPlaceholder="Özet veya endpoint ara..."
        exportFilename="audit-logs"
        hasExternalFilters={Boolean(
          userName ||
            moduleFilter ||
            actionFilter ||
            entityName ||
            fromDate ||
            toDate,
        )}
        onClearFilters={() => {
          setUserName("");
          setModuleFilter("");
          setActionFilter("");
          setEntityName("");
          setFromDate(null);
          setToDate(null);
          setPage(0);
        }}
        filterBar={
          <>
            <InputText
              value={userName}
              onChange={(e) => {
                setUserName(e.target.value);
                setPage(0);
              }}
              placeholder="Kullanıcı adı"
              className="w-36"
            />
            <InputText
              value={moduleFilter}
              onChange={(e) => {
                setModuleFilter(e.target.value);
                setPage(0);
              }}
              placeholder="Modül"
              className="w-32"
            />
            <InputText
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setPage(0);
              }}
              placeholder="Action"
              className="w-36"
            />
            <InputText
              value={entityName}
              onChange={(e) => {
                setEntityName(e.target.value);
                setPage(0);
              }}
              placeholder="Entity"
              className="w-36"
            />
            <Calendar
              value={fromDate}
              onChange={(e) => {
                setFromDate((e.value as Date) ?? null);
                setPage(0);
              }}
              dateFormat="dd.mm.yy"
              placeholder="Başlangıç"
              showButtonBar
              className="w-36"
            />
            <Calendar
              value={toDate}
              onChange={(e) => {
                setToDate((e.value as Date) ?? null);
                setPage(0);
              }}
              dateFormat="dd.mm.yy"
              placeholder="Bitiş"
              showButtonBar
              className="w-36"
            />
          </>
        }
        onRowClick={(r) => setSelectedLog(r)}
      />
      )}

      <DetailDrawer
        visible={Boolean(selectedLog)}
        onHide={() => setSelectedLog(null)}
        title="Denetim Kaydı Detayı"
        subtitle={
          selectedLog ? formatDateTime(selectedLog.timestamp) : undefined
        }
        widthClassName="w-full sm:w-[640px] md:w-[760px]"
      >
        {selectedLog ? (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-3">
              <div>
                <span className="text-slate-400">Kullanıcı</span>
                <p className="m-0 mt-0.5 font-semibold text-slate-800">
                  {selectedLog.userName || "-"}
                </p>
              </div>
              <div>
                <span className="text-slate-400">Modül / Action</span>
                <p className="m-0 mt-0.5 font-semibold text-slate-800">
                  {selectedLog.module} / {selectedLog.action}
                </p>
              </div>
              <div>
                <span className="text-slate-400">IP Adresi</span>
                <p className="m-0 mt-0.5 font-mono text-slate-700">
                  {selectedLog.ipAddress || "-"}
                </p>
              </div>
              <div>
                <span className="text-slate-400">Varlık</span>
                <p className="m-0 mt-0.5 font-mono text-slate-800">
                  {selectedLog.entityName}
                </p>
              </div>
              <div className="sm:col-span-2">
                <span className="text-slate-400">Endpoint</span>
                <p className="m-0 mt-0.5 break-all font-mono text-slate-700">
                  {selectedLog.httpMethod} {selectedLog.endpoint || "-"}
                </p>
              </div>
            </div>

            {selectedLog.summary ? (
              <div>
                <h3 className="m-0 mb-1 text-xs font-semibold text-slate-700">
                  Özet
                </h3>
                <p className="m-0 rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700">
                  {selectedLog.summary}
                </p>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <h3 className="m-0 mb-1.5 text-xs font-semibold text-slate-700">
                  Eski Değerler (oldValues)
                </h3>
                <pre className="m-0 max-h-80 overflow-auto rounded-lg border border-red-100 bg-red-50/40 p-3 font-mono text-[11px] text-slate-800">
                  {tryFormatJson(selectedLog.oldValues)}
                </pre>
              </div>
              <div>
                <h3 className="m-0 mb-1.5 text-xs font-semibold text-slate-700">
                  Yeni Değerler (newValues)
                </h3>
                <pre className="m-0 max-h-80 overflow-auto rounded-lg border border-emerald-100 bg-emerald-50/40 p-3 font-mono text-[11px] text-slate-800">
                  {tryFormatJson(selectedLog.newValues)}
                </pre>
              </div>
            </div>
          </div>
        ) : null}
      </DetailDrawer>
    </div>
  );
}

export default function AuditLogsPage() {
  return (
    <PermissionGate
      requireAdmin
      permission={PERMISSIONS.AuditView}
      pageLevel
    >
      <AuditLogsContent />
    </PermissionGate>
  );
}

