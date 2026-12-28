"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { Tag } from "primereact/tag";
import { PermissionGate } from "@/components/auth/PermissionGate";
import {
  HrPageHeader,
  HrPill,
  HrSegmentedControl,
} from "@/components/hr/HrUiPrimitives";
import { useSmoothNavigate } from "@/components/layout/NavigationProgress";
import { ErpDataTable } from "@/components/shared/ErpDataTable";
import type { ErpColumnDef } from "@/components/shared/ErpDataTable";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { useAuth } from "@/features/auth/AuthContext";
import {
  getHrEmployees,
  getHrExpiringItems,
} from "@/features/hr/employees/api";
import { EmployeeFormDrawer } from "@/features/hr/employees/EmployeeFormDrawer";
import {
  getHrBranches,
  getHrDepartments,
  getHrPositions,
} from "@/features/hr/organization/api";
import { PERMISSIONS } from "@/lib/constants";
import { formatDate } from "@/lib/formatters";
import {
  EMPLOYEE_STATUS_META,
  EMPLOYEE_STATUS_OPTIONS,
} from "@/lib/hrConstants";
import type {
  EmployeeStatus,
  HrEmployeeListDto,
  HrExpiringItemDto,
} from "@/types/hr";

type EmpTabKey = "all" | "expiring";

function EmployeesContent() {
  const navigate = useSmoothNavigate();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.HrEmployeesManage);

  const [tab, setTab] = useState<EmpTabKey>("all");
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState(20);
  const [search, setSearch] = useState("");
  const [branchId, setBranchId] = useState<string | null>(null);
  const [departmentId, setDepartmentId] = useState<string | null>(null);
  const [positionId, setPositionId] = useState<string | null>(null);
  const [status, setStatus] = useState<EmployeeStatus | null>(null);
  const [withinDays, setWithinDays] = useState(30);
  const [createOpen, setCreateOpen] = useState(false);

  const branchesQuery = useQuery({
    queryKey: ["hr", "branches", { includeInactive: false }],
    queryFn: () => getHrBranches(false),
  });
  const departmentsQuery = useQuery({
    queryKey: ["hr", "departments", { branchFilter: branchId }],
    queryFn: () => getHrDepartments(branchId ?? undefined),
  });
  const positionsQuery = useQuery({
    queryKey: ["hr", "positions", { departmentFilter: departmentId }],
    queryFn: () => getHrPositions(departmentId ?? undefined),
  });

  const employeesQuery = useQuery({
    queryKey: [
      "hr",
      "employees",
      { page, rows, search, branchId, departmentId, positionId, status },
    ],
    queryFn: () =>
      getHrEmployees({
        pageNumber: page + 1,
        pageSize: rows,
        search: search.trim() || undefined,
        branchId: branchId ?? undefined,
        departmentId: departmentId ?? undefined,
        positionId: positionId ?? undefined,
        status: status ?? undefined,
      }),
  });

  const expiringQuery = useQuery({
    queryKey: ["hr", "employees", "expiring-items", withinDays],
    queryFn: () => getHrExpiringItems(withinDays),
  });

  const columns: ErpColumnDef<HrEmployeeListDto>[] = [
    { field: "employeeNumber", header: "Sicil No", width: "7.5rem" },
    { field: "fullName", header: "Ad Soyad", width: "13rem" },
    { field: "branchName", header: "Şube" },
    { field: "departmentName", header: "Departman" },
    { field: "positionTitle", header: "Pozisyon" },
    {
      field: "hireDate",
      header: "İşe Giriş",
      body: (r) => formatDate(r.hireDate),
    },
    {
      field: "status",
      header: "Durum",
      align: "center",
      body: (r) => (
        <Tag
          value={EMPLOYEE_STATUS_META[r.status].label}
          severity={EMPLOYEE_STATUS_META[r.status].severity}
        />
      ),
    },
  ];

  const expiringColumns: ErpColumnDef<HrExpiringItemDto>[] = [
    {
      field: "itemType",
      header: "Tür",
      width: "8rem",
      body: (r) => (
        <HrPill tone={r.itemType === "Certificate" ? "violet" : "sky"} size="xs">
          {r.itemType === "Certificate" ? "Sertifika" : "Belge"}
        </HrPill>
      ),
    },
    { field: "employeeFullName", header: "Personel", width: "13rem" },
    { field: "title", header: "Başlık", width: "16rem" },
    {
      field: "expiryDate",
      header: "Son Tarih",
      body: (r) => formatDate(r.expiryDate),
    },
    {
      field: "daysRemaining",
      header: "Kalan Gün",
      align: "right",
      body: (r) => (
        <HrPill
          tone={
            r.daysRemaining <= 7
              ? "rose"
              : r.daysRemaining <= 15
                ? "amber"
                : "sky"
          }
          size="xs"
        >
          {r.daysRemaining} gün
        </HrPill>
      ),
    },
  ];

  if (employeesQuery.isError) {
    return (
      <QueryErrorState
        error={employeesQuery.error}
        entityName="Personel Listesi"
        onRetry={() => void employeesQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-5">
      <HrPageHeader
        eyebrow="İnsan Kaynakları · Özlük"
        title="Personel Listesi"
        subtitle="Tüm çalışanları filtreleyin, 360° özlük profiline geçin ve süresi yaklaşan belge/sertifikaları takip edin."
        badge={
          <HrPill tone="emerald" dot>
            {employeesQuery.data?.totalCount ?? 0} kayıt
          </HrPill>
        }
        actions={
          canManage ? (
            <Button
              type="button"
              label="Yeni Personel"
              icon="pi pi-user-plus"
              size="small"
              onClick={() => setCreateOpen(true)}
            />
          ) : null
        }
      />

      <HrSegmentedControl<EmpTabKey>
        value={tab}
        onChange={setTab}
        options={[
          {
            value: "all",
            label: "Tüm Personeller",
            icon: "pi pi-users",
            count: employeesQuery.data?.totalCount ?? 0,
          },
          {
            value: "expiring",
            label: "Süresi Yaklaşanlar",
            icon: "pi pi-exclamation-circle",
            count: (expiringQuery.data ?? []).length,
          },
        ]}
      />

      <div className="hr-card p-4 sm:p-5">
        {tab === "all" ? (
          <ErpDataTable
            data={employeesQuery.data?.items ?? []}
            columns={columns}
            dataKey="id"
            lazy
            totalRecords={employeesQuery.data?.totalCount ?? 0}
            first={page * rows}
            rowsPerPage={rows}
            loading={employeesQuery.isFetching}
            searchValue={search}
            onSearchChange={(val) => {
              setSearch(val);
              setPage(0);
            }}
            onPage={(e) => {
              setPage(e.page);
              setRows(e.rows);
            }}
            searchPlaceholder="Ad, sicil no veya e-posta ara..."
            exportFilename="ik-personel-listesi"
            hasExternalFilters={Boolean(
              branchId || departmentId || positionId || status,
            )}
            onClearFilters={() => {
              setBranchId(null);
              setDepartmentId(null);
              setPositionId(null);
              setStatus(null);
              setPage(0);
            }}
            onRowClick={(row) =>
              navigate(`/hr/employees/${row.id}`, row.fullName)
            }
            filterBar={
              <>
                <Dropdown
                  value={branchId}
                  options={(branchesQuery.data ?? []).map((b) => ({
                    label: b.name,
                    value: b.id,
                  }))}
                  onChange={(e) => {
                    setBranchId(e.value ?? null);
                    setDepartmentId(null);
                    setPositionId(null);
                    setPage(0);
                  }}
                  placeholder="Şube"
                  showClear
                  className="w-44"
                />
                <Dropdown
                  value={departmentId}
                  options={(departmentsQuery.data ?? []).map((d) => ({
                    label: d.name,
                    value: d.id,
                  }))}
                  onChange={(e) => {
                    setDepartmentId(e.value ?? null);
                    setPositionId(null);
                    setPage(0);
                  }}
                  placeholder="Departman"
                  showClear
                  className="w-44"
                />
                <Dropdown
                  value={positionId}
                  options={(positionsQuery.data ?? []).map((p) => ({
                    label: p.title,
                    value: p.id,
                  }))}
                  onChange={(e) => {
                    setPositionId(e.value ?? null);
                    setPage(0);
                  }}
                  placeholder="Pozisyon"
                  showClear
                  className="w-44"
                />
                <Dropdown
                  value={status}
                  options={EMPLOYEE_STATUS_OPTIONS}
                  onChange={(e) => {
                    setStatus(e.value ?? null);
                    setPage(0);
                  }}
                  placeholder="Durum"
                  showClear
                  className="w-44"
                />
              </>
            }
            rowActions={(row) => (
              <Button
                type="button"
                label="Profil 360"
                icon="pi pi-arrow-right"
                iconPos="right"
                text
                size="small"
                onClick={() =>
                  navigate(`/hr/employees/${row.id}`, row.fullName)
                }
              />
            )}
          />
        ) : (
          <ErpDataTable
            data={expiringQuery.data ?? []}
            columns={expiringColumns}
            dataKey="itemId"
            loading={expiringQuery.isLoading}
            exportFilename="ik-suresi-yaklasanlar"
            emptyMessage="Seçili süre içinde sona erecek belge veya sertifika yok."
            filterBar={
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <span>Yaklaşan gün aralığı:</span>
                <InputNumber
                  value={withinDays}
                  onValueChange={(e) => setWithinDays(e.value ?? 30)}
                  min={1}
                  max={365}
                  suffix=" gün"
                  className="w-32"
                />
              </div>
            }
            rowActions={(row) => (
              <Button
                type="button"
                label="Profile Git"
                text
                size="small"
                onClick={() =>
                  navigate(
                    `/hr/employees/${row.employeeId}`,
                    row.employeeFullName,
                  )
                }
              />
            )}
          />
        )}
      </div>

      {createOpen ? (
        <EmployeeFormDrawer
          visible={createOpen}
          onHide={() => setCreateOpen(false)}
          onSaved={() => {
            void queryClient.invalidateQueries({
              queryKey: ["hr", "employees"],
            });
          }}
        />
      ) : null}
    </div>
  );
}

export default function HrEmployeesPage() {
  return (
    <PermissionGate permission={PERMISSIONS.HrEmployeesView} pageLevel>
      <EmployeesContent />
    </PermissionGate>
  );
}
