"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { PermissionGate } from "@/components/auth/PermissionGate";
import { useSmoothNavigate } from "@/components/layout/NavigationProgress";
import { OrderDetailSkeleton } from "@/components/shared/PageSkeletons";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { useAuth } from "@/features/auth/AuthContext";
import { getMyEmployeeProfile360 } from "@/features/hr/employees/api";
import { EmployeeProfile360View } from "@/features/hr/employees/EmployeeProfile360View";
import { PERMISSIONS } from "@/lib/constants";

function SelfServiceContent() {
  const queryClient = useQueryClient();
  const navigate = useSmoothNavigate();
  const { can } = useAuth();

  const profileQuery = useQuery({
    queryKey: ["hr", "employees", "me"],
    queryFn: getMyEmployeeProfile360,
  });

  if (profileQuery.isLoading) {
    return <OrderDetailSkeleton />;
  }

  if (profileQuery.isError || !profileQuery.data) {
    return (
      <QueryErrorState
        error={profileQuery.error}
        entityName="Self-Servis Profili"
        onRetry={() => void profileQuery.refetch()}
        retrying={profileQuery.isFetching}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
          Çalışan Self-Servis Portalı
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {can(PERMISSIONS.HrLeavesRequest) ? (
            <Button
              type="button"
              label="İzin Talebi Oluştur"
              icon="pi pi-calendar-plus"
              size="small"
              outlined
              onClick={() => navigate("/hr/leaves", "İzin Yönetimi")}
            />
          ) : null}
          {can(PERMISSIONS.HrPayrollSimulate) ? (
            <Button
              type="button"
              label="2026 Bordro Simülatörü"
              icon="pi pi-calculator"
              size="small"
              outlined
              onClick={() =>
                navigate("/hr/payroll/simulator", "2026 Bordro Simülatörü")
              }
            />
          ) : null}
          {can(PERMISSIONS.HrSurveysView) ? (
            <Button
              type="button"
              label="Anketler"
              icon="pi pi-star"
              size="small"
              outlined
              onClick={() => navigate("/hr/engagement", "Performans & Anketler")}
            />
          ) : null}
        </div>
      </div>

      <EmployeeProfile360View
        profile={profileQuery.data}
        mode="self"
        onRefresh={() =>
          void queryClient.invalidateQueries({
            queryKey: ["hr", "employees", "me"],
          })
        }
      />
    </div>
  );
}

export default function HrSelfServicePage() {
  return (
    <PermissionGate permission={PERMISSIONS.HrSelfServiceAccess} pageLevel>
      <SelfServiceContent />
    </PermissionGate>
  );
}

