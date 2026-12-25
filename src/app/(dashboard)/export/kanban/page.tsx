"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Dropdown } from "primereact/dropdown";
import { InputText } from "primereact/inputtext";
import { Skeleton } from "primereact/skeleton";
import { PermissionGate } from "@/components/auth/PermissionGate";
import { useSmoothNavigate } from "@/components/layout/NavigationProgress";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { useAuth } from "@/features/auth/AuthContext";
import { getKanbanBoard } from "@/features/export/orders/api";
import { CreateOrderDrawer } from "@/features/export/orders/CreateOrderDrawer";
import { ExportKanbanBoard } from "@/features/export/orders/KanbanBoard";
import { ORDER_PRIORITY_OPTIONS, PERMISSIONS } from "@/lib/constants";
import type { KanbanBoardDto, OrderPriority } from "@/types/api";

function KanbanPageContent() {
  const navigate = useSmoothNavigate();
  const queryClient = useQueryClient();
  const { can } = useAuth();

  const [search, setSearch] = useState("");
  const [priority, setPriority] = useState<OrderPriority | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const canMove = can(PERMISSIONS.ExportOrdersKanbanMove);
  const canCreate = can(PERMISSIONS.ExportOrdersCreate);

  const boardQuery = useQuery({
    queryKey: ["export", "kanban", { search: search.trim(), priority }],
    queryFn: () =>
      getKanbanBoard({
        search: search.trim() || undefined,
        priority: priority ?? undefined,
      }),
  });

  const handleBoardSynced = (updated: KanbanBoardDto) => {
    queryClient.setQueryData(
      ["export", "kanban", { search: search.trim(), priority }],
      updated,
    );
    void queryClient.invalidateQueries({ queryKey: ["export", "dashboard"] });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="m-0 text-xl font-semibold tracking-tight text-slate-900">
            İhracat Kanban Panosu
          </h1>
          <p className="m-0 mt-1 text-sm text-slate-500">
            Sipariş kartlarını 8 aşama arasında sürükleyip bırakarak yönetin.
            {!canMove ? (
              <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                Salt okunur görünüm
              </span>
            ) : null}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            label="Liste Görünümü"
            icon="pi pi-list"
            severity="secondary"
            outlined
            size="small"
            onClick={() => navigate("/export/orders", "Siparişler")}
          />
          {canCreate ? (
            <Button
              type="button"
              label="Yeni Sipariş"
              icon="pi pi-plus"
              size="small"
              onClick={() => setCreateOpen(true)}
            />
          ) : null}
        </div>
      </div>

      {/* Filtre Çubuğu */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
        <div className="relative w-full sm:w-72">
          <i className="pi pi-search pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
          <InputText
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Sipariş no veya müşteri ara..."
            className="w-full pl-8 text-sm"
          />
        </div>

        <Dropdown
          value={priority}
          options={ORDER_PRIORITY_OPTIONS}
          onChange={(e) => setPriority((e.value as OrderPriority) ?? null)}
          placeholder="Öncelik Filtresi"
          showClear
          className="w-48"
        />

        {(search || priority) && (
          <Button
            type="button"
            label="Temizle"
            icon="pi pi-filter-slash"
            severity="secondary"
            text
            size="small"
            onClick={() => {
              setSearch("");
              setPriority(null);
            }}
          />
        )}

        <Button
          type="button"
          icon="pi pi-refresh"
          severity="secondary"
          outlined
          size="small"
          aria-label="Yenile"
          loading={boardQuery.isFetching}
          onClick={() => void boardQuery.refetch()}
          className="ml-auto"
        />
      </div>

      {/* Pano */}
      {boardQuery.isLoading ? (
        <div className="flex gap-3.5 overflow-x-auto pb-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="w-[290px] shrink-0 space-y-2.5 rounded-xl border border-slate-200 bg-slate-100 p-3"
            >
              <Skeleton width="70%" height="1.25rem" />
              <Skeleton height="5.5rem" />
              <Skeleton height="5.5rem" />
            </div>
          ))}
        </div>
      ) : boardQuery.isError ? (
        <QueryErrorState
          error={boardQuery.error}
          entityName="Kanban Panosu"
          onRetry={() => void boardQuery.refetch()}
          retrying={boardQuery.isFetching}
        />
      ) : boardQuery.data ? (
        <ExportKanbanBoard
          initialBoard={boardQuery.data}
          canMove={canMove}
          onBoardSynced={handleBoardSynced}
          onOpenOrder={(id) => navigate(`/export/orders/${id}`, "Sipariş Detayı")}
        />
      ) : null}

      <CreateOrderDrawer
        visible={createOpen}
        onHide={() => setCreateOpen(false)}
        onCreated={(order) => {
          setCreateOpen(false);
          void queryClient.invalidateQueries({ queryKey: ["export", "kanban"] });
          void queryClient.invalidateQueries({ queryKey: ["export", "orders"] });
          navigate(`/export/orders/${order.id}`, order.orderNumber);
        }}
      />
    </div>
  );
}

export default function KanbanPage() {
  return (
    <PermissionGate permission={PERMISSIONS.ExportOrdersView} pageLevel>
      <KanbanPageContent />
    </PermissionGate>
  );
}

