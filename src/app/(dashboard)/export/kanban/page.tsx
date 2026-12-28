"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Dropdown } from "primereact/dropdown";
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

  const totalOrders = (boardQuery.data?.columns ?? []).reduce(
    (sum, col) => sum + col.count,
    0,
  );

  return (
    <div className="space-y-5">
      {/* Üst Başlık */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="m-0 text-2xl font-semibold tracking-tight text-slate-900">
              Sipariş Takip Panosu
            </h1>
            {!canMove ? (
              <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                Salt okunur görünüm
              </span>
            ) : null}
          </div>
          <p className="m-0 mt-1 text-sm text-slate-600">
            Siparişleri sürükleyerek veya ok butonlarıyla aşamalar arasında
            kolayca taşıyabilirsiniz.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            label="Sipariş Listesi"
            icon="pi pi-list"
            severity="secondary"
            outlined
            onClick={() => navigate("/export/orders", "Siparişler")}
          />
          {canCreate ? (
            <Button
              type="button"
              label="Yeni Sipariş"
              icon="pi pi-plus"
              onClick={() => setCreateOpen(true)}
            />
          ) : null}
        </div>
      </div>

      {/* Filtre ve Özet Çubuğu */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-80">
            <i className="pi pi-search pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Sipariş no veya müşteri ara..."
              aria-label="Sipariş no veya müşteri ara"
              className="h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-9 text-sm text-slate-800 outline-none transition-colors placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:ring-2 focus:ring-blue-500/15"
            />
            {search ? (
              <button
                type="button"
                aria-label="Aramayı temizle"
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
              >
                <i className="pi pi-times text-xs" />
              </button>
            ) : null}
          </div>

          <Dropdown
            value={priority}
            options={ORDER_PRIORITY_OPTIONS}
            onChange={(e) => setPriority((e.value as OrderPriority) ?? null)}
            placeholder="Öncelik: Tümü"
            showClear
            className="w-full sm:w-52"
          />

          {search || priority ? (
            <Button
              type="button"
              label="Filtreyi Temizle"
              icon="pi pi-filter-slash"
              severity="secondary"
              text
              onClick={() => {
                setSearch("");
                setPriority(null);
              }}
            />
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 lg:justify-end">
          {!boardQuery.isLoading && boardQuery.data ? (
            <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 tabular-nums">
              <span className="h-2 w-2 rounded-full bg-blue-600" />
              Toplam{" "}
              <strong className="font-semibold text-slate-900">
                {totalOrders}
              </strong>{" "}
              sipariş
            </span>
          ) : null}

          <Button
            type="button"
            label="Yenile"
            icon="pi pi-refresh"
            severity="secondary"
            outlined
            loading={boardQuery.isFetching}
            onClick={() => void boardQuery.refetch()}
          />
        </div>
      </div>

      {/* Pano */}
      {boardQuery.isLoading ? (
        <div className="space-y-4">
          <Skeleton height="3rem" borderRadius="1rem" />
          <div className="erp-chat-scroll flex gap-4 overflow-x-auto pb-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="w-[310px] shrink-0 space-y-3 rounded-2xl border border-slate-200/80 bg-[#f8fafc] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Skeleton
                      width="2rem"
                      height="2rem"
                      borderRadius="0.5rem"
                    />
                    <Skeleton width="7.5rem" height="1rem" />
                  </div>
                  <Skeleton
                    width="2rem"
                    height="1.5rem"
                    borderRadius="999px"
                  />
                </div>
                <Skeleton height="8.5rem" borderRadius="0.75rem" />
                <Skeleton height="8.5rem" borderRadius="0.75rem" />
              </div>
            ))}
          </div>
        </div>
      ) : boardQuery.isError ? (
        <QueryErrorState
          error={boardQuery.error}
          entityName="Sipariş Takip Panosu"
          onRetry={() => void boardQuery.refetch()}
          retrying={boardQuery.isFetching}
        />
      ) : boardQuery.data ? (
        <ExportKanbanBoard
          initialBoard={boardQuery.data}
          canMove={canMove}
          onBoardSynced={handleBoardSynced}
          onOpenOrder={(id) =>
            navigate(`/export/orders/${id}`, "Sipariş Detayı")
          }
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
