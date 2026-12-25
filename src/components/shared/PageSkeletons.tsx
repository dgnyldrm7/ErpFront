"use client";

import { Skeleton } from "primereact/skeleton";

export function TablePageSkeleton() {
  return (
    <div className="erp-page-enter space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton width="14rem" height="1.75rem" />
          <Skeleton width="22rem" height="0.95rem" className="max-w-full" />
        </div>
        <Skeleton width="9rem" height="2.25rem" borderRadius="8px" />
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
          <Skeleton width="18rem" height="2.25rem" borderRadius="8px" />
          <div className="flex gap-2">
            <Skeleton width="8rem" height="2.25rem" borderRadius="8px" />
            <Skeleton width="8rem" height="2.25rem" borderRadius="8px" />
          </div>
        </div>

        <div className="divide-y divide-slate-100 p-4">
          {[1, 2, 3, 4, 5, 6, 7].map((row) => (
            <div
              key={row}
              className="grid grid-cols-2 gap-4 py-3 sm:grid-cols-5"
            >
              <Skeleton height="1.15rem" />
              <Skeleton height="1.15rem" />
              <Skeleton height="1.15rem" className="hidden sm:block" />
              <Skeleton height="1.15rem" className="hidden sm:block" />
              <Skeleton height="1.15rem" className="hidden sm:block" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function KanbanPageSkeleton() {
  return (
    <div className="erp-page-enter space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton width="15rem" height="1.75rem" />
          <Skeleton width="24rem" height="0.95rem" className="max-w-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton width="8.5rem" height="2.25rem" borderRadius="8px" />
          <Skeleton width="8rem" height="2.25rem" borderRadius="8px" />
        </div>
      </div>

      <div className="flex gap-3 rounded-xl border border-slate-200 bg-white p-3">
        <Skeleton width="18rem" height="2.25rem" borderRadius="8px" />
        <Skeleton width="11rem" height="2.25rem" borderRadius="8px" />
      </div>

      <div className="flex gap-3.5 overflow-x-auto pb-4">
        {[1, 2, 3, 4, 5].map((col) => (
          <div
            key={col}
            className="w-[290px] shrink-0 space-y-2.5 rounded-xl border border-slate-200 bg-slate-100/80 p-3"
          >
            <div className="flex items-center justify-between">
              <Skeleton width="65%" height="1.1rem" />
              <Skeleton width="2rem" height="1.1rem" borderRadius="999px" />
            </div>
            <Skeleton height="5.5rem" borderRadius="8px" />
            <Skeleton height="5.5rem" borderRadius="8px" />
            {col % 2 === 1 ? (
              <Skeleton height="5.5rem" borderRadius="8px" />
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

export function OrderDetailSkeleton() {
  return (
    <div className="erp-page-enter space-y-5">
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Skeleton shape="circle" size="2rem" />
              <Skeleton width="11rem" height="1.6rem" />
              <Skeleton width="5.5rem" height="1.4rem" borderRadius="999px" />
            </div>
            <Skeleton width="26rem" height="0.9rem" className="max-w-full" />
          </div>
          <div className="flex gap-2">
            <Skeleton width="10rem" height="2.25rem" borderRadius="8px" />
            <Skeleton width="6rem" height="2.25rem" borderRadius="8px" />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3 lg:grid-cols-5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="space-y-1.5">
              <Skeleton width="5rem" height="0.8rem" />
              <Skeleton width="7.5rem" height="1.35rem" />
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex gap-3 border-b border-slate-100 pb-3 overflow-x-auto">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} width="7rem" height="1.75rem" borderRadius="6px" />
          ))}
        </div>
        <div className="space-y-2.5">
          {[1, 2, 3, 4].map((row) => (
            <Skeleton key={row} height="2.75rem" borderRadius="8px" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function MasterDetailSkeleton() {
  return (
    <div className="erp-page-enter space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton width="14rem" height="1.75rem" />
          <Skeleton width="22rem" height="0.95rem" className="max-w-full" />
        </div>
        <Skeleton width="8rem" height="2.25rem" borderRadius="8px" />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-4">
          <Skeleton width="6rem" height="1.2rem" className="mb-3" />
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} height="3.25rem" borderRadius="8px" />
          ))}
        </div>
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8">
          <Skeleton width="14rem" height="1.4rem" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Skeleton key={i} height="3.5rem" borderRadius="8px" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

