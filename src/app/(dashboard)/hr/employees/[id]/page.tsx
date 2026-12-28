"use client";

import { Suspense, useState } from "react";
import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { PermissionGate } from "@/components/auth/PermissionGate";
import { useSmoothNavigate } from "@/components/layout/NavigationProgress";
import { OrderDetailSkeleton } from "@/components/shared/PageSkeletons";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { getHrEmployeeProfile360 } from "@/features/hr/employees/api";
import { EmployeeFormDrawer } from "@/features/hr/employees/EmployeeFormDrawer";
import { EmployeeProfile360View } from "@/features/hr/employees/EmployeeProfile360View";
import { PERMISSIONS } from "@/lib/constants";

function EmployeeDetailClient() {
  const params = useParams<{ id: string }>();
  const employeeId = params.id;
  const navigate = useSmoothNavigate();
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);

  const profileQuery = useQuery({
    queryKey: ["hr", "employees", employeeId, "profile-360"],
    queryFn: () => getHrEmployeeProfile360(employeeId),
    enabled: Boolean(employeeId),
  });

  if (profileQuery.isLoading) {
    return <OrderDetailSkeleton />;
  }

  if (profileQuery.isError || !profileQuery.data) {
    return (
      <QueryErrorState
        error={profileQuery.error}
        entityName="Personel Profili"
        onRetry={() => void profileQuery.refetch()}
        retrying={profileQuery.isFetching}
        backHref="/hr/employees"
        backLabel="Personel Listesine Dön"
      />
    );
  }

  const refresh = () => {
    void queryClient.invalidateQueries({
      queryKey: ["hr", "employees", employeeId, "profile-360"],
    });
    void queryClient.invalidateQueries({ queryKey: ["hr", "employees"] });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Button
          type="button"
          label="Personel Listesi"
          icon="pi pi-arrow-left"
          text
          size="small"
          onClick={() => navigate("/hr/employees", "Personel Listesi")}
        />
      </div>

      <EmployeeProfile360View
        profile={profileQuery.data}
        mode="hr"
        onEditEmployee={() => setEditOpen(true)}
        onRefresh={refresh}
      />

      {editOpen ? (
        <EmployeeFormDrawer
          visible={editOpen}
          editing={profileQuery.data.employee}
          onHide={() => setEditOpen(false)}
          onSaved={refresh}
        />
      ) : null}
    </div>
  );
}

export default function HrEmployeeDetailPage() {
  return (
    <PermissionGate permission={PERMISSIONS.HrEmployeesView} pageLevel>
      <Suspense fallback={<OrderDetailSkeleton />}>
        <EmployeeDetailClient />
      </Suspense>
    </PermissionGate>
  );
}

