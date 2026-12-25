"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { confirmDialog } from "primereact/confirmdialog";
import { Dialog } from "primereact/dialog";
import { Dropdown } from "primereact/dropdown";
import { Tag } from "primereact/tag";
import { PermissionGate } from "@/components/auth/PermissionGate";
import { useSmoothNavigate } from "@/components/layout/NavigationProgress";
import { ErpDataTable } from "@/components/shared/ErpDataTable";
import type { ErpColumnDef } from "@/components/shared/ErpDataTable";
import { FormField } from "@/components/shared/FormField";
import { TablePageSkeleton } from "@/components/shared/PageSkeletons";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { useAuth } from "@/features/auth/AuthContext";
import { getCustomers } from "@/features/export/customers/api";
import {
  deleteOrder,
  getOrders,
  updateOrderPriorityDeadline,
} from "@/features/export/orders/api";
import { CreateOrderDrawer } from "@/features/export/orders/CreateOrderDrawer";
import {
  BALANCE_STATUS_SEVERITY,
  CURRENCY_OPTIONS,
  ORDER_PRIORITY_META,
  ORDER_PRIORITY_OPTIONS,
  ORDER_STATUS_META,
  ORDER_STATUS_OPTIONS,
  PERMISSIONS,
} from "@/lib/constants";
import { showApiErrorToast } from "@/lib/errors";
import { formatCurrency, formatDate, fromApiDate, toApiDate } from "@/lib/formatters";
import { showGlobalToast } from "@/app/providers";
import type {
  CurrencyType,
  ExportOrderListDto,
  ExportOrderStatus,
  OrderPriority,
} from "@/types/api";

function OrdersListContent() {
  const navigate = useSmoothNavigate();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { can } = useAuth();

  const initialStatus = searchParams.get("status") as ExportOrderStatus | null;

  const [page, setPage] = useState(0);
  const [rows, setRows] = useState(20);
  const [search, setSearch] = useState("");
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [status, setStatus] = useState<ExportOrderStatus | null>(initialStatus);
  const [priority, setPriority] = useState<OrderPriority | null>(null);
  const [currency, setCurrency] = useState<CurrencyType | null>(null);
  const [deadlineFrom, setDeadlineFrom] = useState<Date | null>(null);
  const [deadlineTo, setDeadlineTo] = useState<Date | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [quickEditOrder, setQuickEditOrder] =
    useState<ExportOrderListDto | null>(null);
  const [qePriority, setQePriority] = useState<OrderPriority>("Normal");
  const [qeDeliveryDeadline, setQeDeliveryDeadline] = useState<Date | null>(
    null,
  );
  const [qePaymentDueDate, setQePaymentDueDate] = useState<Date | null>(null);

  const canCreate = can(PERMISSIONS.ExportOrdersCreate);
  const canEdit = can(PERMISSIONS.ExportOrdersEdit);
  const canDelete = can(PERMISSIONS.ExportOrdersDelete);

  const customersQuery = useQuery({
    queryKey: ["export", "customers", "dropdown"],
    queryFn: () => getCustomers({ pageNumber: 1, pageSize: 200 }),
  });

  const ordersQuery = useQuery({
    queryKey: [
      "export",
      "orders",
      {
        page,
        rows,
        search,
        customerId,
        status,
        priority,
        currency,
        deadlineFrom: toApiDate(deadlineFrom),
        deadlineTo: toApiDate(deadlineTo),
      },
    ],
    queryFn: () =>
      getOrders({
        pageNumber: page + 1,
        pageSize: rows,
        search: search.trim() || undefined,
        customerId: customerId ?? undefined,
        status: status ?? undefined,
        priority: priority ?? undefined,
        currency: currency ?? undefined,
        deadlineFrom: toApiDate(deadlineFrom) ?? undefined,
        deadlineTo: toApiDate(deadlineTo) ?? undefined,
      }),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteOrder,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["export", "orders"] });
      void queryClient.invalidateQueries({ queryKey: ["export", "kanban"] });
      void queryClient.invalidateQueries({ queryKey: ["export", "dashboard"] });
      showGlobalToast({
        severity: "success",
        summary: "Silindi",
        detail: "Sipariş başarıyla silindi.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err, "Sipariş Silinemedi"),
  });

  const quickEditMutation = useMutation({
    mutationFn: (payload: {
      id: string;
      priority: OrderPriority;
      deliveryDeadline: string | null;
      paymentDueDate: string | null;
    }) =>
      updateOrderPriorityDeadline(payload.id, {
        priority: payload.priority,
        deliveryDeadline: payload.deliveryDeadline,
        paymentDueDate: payload.paymentDueDate,
      }),
    onSuccess: () => {
      setQuickEditOrder(null);
      void queryClient.invalidateQueries({ queryKey: ["export", "orders"] });
      void queryClient.invalidateQueries({ queryKey: ["export", "kanban"] });
      showGlobalToast({
        severity: "success",
        summary: "Güncellendi",
        detail: "Öncelik ve termin bilgileri kaydedildi.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err, "Güncelleme Başarısız"),
  });

  const customerOptions = (customersQuery.data?.items ?? []).map((c) => ({
    label: c.companyName,
    value: c.id,
  }));

  const hasExternalFilters = Boolean(
    customerId || status || priority || currency || deadlineFrom || deadlineTo,
  );

  const columns = useMemo<ErpColumnDef<ExportOrderListDto>[]>(
    () => [
      {
        field: "orderNumber",
        header: "Sipariş No",
        width: "9.5rem",
        sortable: false,
        body: (row) => (
          <div className="flex flex-col">
            <span className="font-mono text-xs font-semibold text-blue-700">
              {row.orderNumber}
            </span>
            {row.proformaNumber ? (
              <span className="text-[10px] text-slate-400">
                PF: {row.proformaNumber}
              </span>
            ) : null}
          </div>
        ),
      },
      {
        field: "customerName",
        header: "Müşteri",
        width: "13rem",
        sortable: false,
        body: (row) => (
          <div>
            <span className="font-medium text-slate-800">
              {row.customerName}
            </span>
            <span className="ml-1.5 text-xs text-slate-400">
              ({row.countryCode})
            </span>
          </div>
        ),
      },
      {
        field: "status",
        header: "Aşama",
        width: "10rem",
        sortable: false,
        body: (row) => {
          const meta = ORDER_STATUS_META[row.status];
          return (
            <div className="flex items-center gap-1.5">
              <Tag value={meta.label} severity={meta.severity} />
              {row.hasMissingDocuments ? (
                <i
                  className="pi pi-exclamation-triangle text-xs text-amber-600"
                  title="Eksik evrak var"
                />
              ) : null}
            </div>
          );
        },
      },
      {
        field: "priority",
        header: "Öncelik",
        width: "6.5rem",
        sortable: false,
        body: (row) => {
          const p = ORDER_PRIORITY_META[row.priority];
          return (
            <span
              className={`rounded px-2 py-0.5 text-[11px] font-semibold ${p.pillClass}`}
            >
              {p.label}
            </span>
          );
        },
      },
      {
        field: "deliveryDeadline",
        header: "Termin",
        width: "7.5rem",
        sortable: false,
        body: (row) => (
          <span className="text-xs tabular-nums">
            {formatDate(row.deliveryDeadline)}
          </span>
        ),
      },
      {
        field: "totalAmount",
        header: "Tutar",
        align: "right",
        width: "9rem",
        sortable: false,
        body: (row) => (
          <span className="font-semibold tabular-nums">
            {formatCurrency(row.totalAmount, row.currency)}
          </span>
        ),
      },
      {
        field: "remainingBalance",
        header: "Kalan Bakiye",
        align: "right",
        width: "9.5rem",
        sortable: false,
        body: (row) => (
          <div className="flex flex-col items-end gap-0.5">
            <span className="text-xs font-medium tabular-nums">
              {formatCurrency(row.remainingBalance, row.currency)}
            </span>
            <Tag
              value={row.balanceStatus}
              severity={BALANCE_STATUS_SEVERITY[row.balanceStatus]}
              className="text-[10px]"
            />
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="m-0 text-xl font-semibold tracking-tight text-slate-900">
            İhracat Siparişleri
          </h1>
          <p className="m-0 mt-1 text-sm text-slate-500">
            Tüm siparişleri filtreleyin, termin güncelleyin veya detay ekranına
            geçin.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            label="Kanban Panosu"
            icon="pi pi-objects-column"
            severity="secondary"
            outlined
            size="small"
            onClick={() => navigate("/export/kanban", "Kanban Panosu")}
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

      {ordersQuery.isError && !ordersQuery.data ? (
        <QueryErrorState
          error={ordersQuery.error}
          entityName="Sipariş Listesi"
          onRetry={() => void ordersQuery.refetch()}
          retrying={ordersQuery.isFetching}
        />
      ) : (
        <ErpDataTable<ExportOrderListDto>
        data={ordersQuery.data?.items ?? []}
        columns={columns}
        dataKey="id"
        loading={ordersQuery.isLoading || ordersQuery.isFetching}
        lazy
        totalRecords={ordersQuery.data?.totalCount ?? 0}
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
        searchPlaceholder="Sipariş no, proforma veya müşteri ara..."
        exportFilename="ihracat-siparisleri"
        hasExternalFilters={hasExternalFilters}
        onClearFilters={() => {
          setCustomerId(null);
          setStatus(null);
          setPriority(null);
          setCurrency(null);
          setDeadlineFrom(null);
          setDeadlineTo(null);
          setPage(0);
        }}
        filterBar={
          <>
            <Dropdown
              value={customerId}
              options={customerOptions}
              filter
              showClear
              placeholder="Müşteri"
              onChange={(e) => {
                setCustomerId((e.value as string) ?? null);
                setPage(0);
              }}
              className="w-48"
            />
            <Dropdown
              value={status}
              options={ORDER_STATUS_OPTIONS}
              showClear
              placeholder="Aşama"
              onChange={(e) => {
                setStatus((e.value as ExportOrderStatus) ?? null);
                setPage(0);
              }}
              className="w-44"
            />
            <Dropdown
              value={priority}
              options={ORDER_PRIORITY_OPTIONS}
              showClear
              placeholder="Öncelik"
              onChange={(e) => {
                setPriority((e.value as OrderPriority) ?? null);
                setPage(0);
              }}
              className="w-36"
            />
            <Dropdown
              value={currency}
              options={CURRENCY_OPTIONS}
              showClear
              placeholder="Döviz"
              onChange={(e) => {
                setCurrency((e.value as CurrencyType) ?? null);
                setPage(0);
              }}
              className="w-32"
            />
            <Calendar
              value={deadlineFrom}
              onChange={(e) => {
                setDeadlineFrom((e.value as Date) ?? null);
                setPage(0);
              }}
              dateFormat="dd.mm.yy"
              placeholder="Termin başlangıç"
              showButtonBar
              className="w-40"
            />
            <Calendar
              value={deadlineTo}
              onChange={(e) => {
                setDeadlineTo((e.value as Date) ?? null);
                setPage(0);
              }}
              dateFormat="dd.mm.yy"
              placeholder="Termin bitiş"
              showButtonBar
              className="w-40"
            />
          </>
        }
        onRowClick={(row) =>
          navigate(`/export/orders/${row.id}`, row.orderNumber)
        }
        rowActions={(row) => (
          <>
            {canEdit ? (
              <Button
                type="button"
                icon="pi pi-calendar"
                text
                rounded
                severity="secondary"
                size="small"
                aria-label="Öncelik ve termin düzenle"
                tooltip="Öncelik / Termin"
                tooltipOptions={{ position: "top" }}
                onClick={() => {
                  setQuickEditOrder(row);
                  setQePriority(row.priority);
                  setQeDeliveryDeadline(fromApiDate(row.deliveryDeadline));
                  setQePaymentDueDate(fromApiDate(row.paymentDueDate));
                }}
              />
            ) : null}
            <Button
              type="button"
              icon="pi pi-eye"
              text
              rounded
              severity="secondary"
              size="small"
              aria-label="Detay"
              onClick={() =>
                navigate(`/export/orders/${row.id}`, row.orderNumber)
              }
            />
            {canDelete ? (
              <Button
                type="button"
                icon="pi pi-trash"
                text
                rounded
                severity="danger"
                size="small"
                aria-label="Sil"
                onClick={() =>
                  confirmDialog({
                    header: "Sipariş Silme Onayı",
                    message: `${row.orderNumber} numaralı siparişi silmek istediğinize emin misiniz?`,
                    icon: "pi pi-exclamation-triangle",
                    acceptLabel: "Evet, Sil",
                    rejectLabel: "Vazgeç",
                    acceptClassName: "p-button-danger",
                    accept: () => deleteMutation.mutate(row.id),
                  })
                }
              />
            ) : null}
          </>
        )}
      />
      )}

      <CreateOrderDrawer
        visible={createOpen}
        onHide={() => setCreateOpen(false)}
        onCreated={(created) => {
          setCreateOpen(false);
          void queryClient.invalidateQueries({ queryKey: ["export", "orders"] });
          void queryClient.invalidateQueries({ queryKey: ["export", "kanban"] });
          navigate(`/export/orders/${created.id}`, created.orderNumber);
        }}
      />

      <Dialog
        header={
          quickEditOrder
            ? `${quickEditOrder.orderNumber} — Öncelik & Termin`
            : "Öncelik & Termin"
        }
        visible={Boolean(quickEditOrder)}
        onHide={() => setQuickEditOrder(null)}
        draggable={false}
        className="w-[92vw] max-w-md"
      >
        <div className="space-y-4 pt-1">
          <FormField label="Öncelik" htmlFor="qe-priority">
            <Dropdown
              inputId="qe-priority"
              value={qePriority}
              options={ORDER_PRIORITY_OPTIONS}
              onChange={(e) => setQePriority(e.value as OrderPriority)}
              className="w-full"
            />
          </FormField>
          <FormField label="Yükleme Termini" htmlFor="qe-deadline">
            <Calendar
              inputId="qe-deadline"
              value={qeDeliveryDeadline}
              onChange={(e) => setQeDeliveryDeadline((e.value as Date) ?? null)}
              dateFormat="dd.mm.yy"
              showIcon
              showButtonBar
              className="w-full"
            />
          </FormField>
          <FormField label="Ödeme Vadesi" htmlFor="qe-payment">
            <Calendar
              inputId="qe-payment"
              value={qePaymentDueDate}
              onChange={(e) => setQePaymentDueDate((e.value as Date) ?? null)}
              dateFormat="dd.mm.yy"
              showIcon
              showButtonBar
              className="w-full"
            />
          </FormField>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <Button
              type="button"
              label="İptal"
              severity="secondary"
              outlined
              size="small"
              onClick={() => setQuickEditOrder(null)}
            />
            <Button
              type="button"
              label="Kaydet"
              icon="pi pi-check"
              size="small"
              loading={quickEditMutation.isPending}
              onClick={() => {
                if (!quickEditOrder) return;
                quickEditMutation.mutate({
                  id: quickEditOrder.id,
                  priority: qePriority,
                  deliveryDeadline: toApiDate(qeDeliveryDeadline),
                  paymentDueDate: toApiDate(qePaymentDueDate),
                });
              }}
            />
          </div>
        </div>
      </Dialog>
    </div>
  );
}

export default function OrdersPage() {
  return (
    <PermissionGate permission={PERMISSIONS.ExportOrdersView} pageLevel>
      <Suspense fallback={<TablePageSkeleton />}>
        <OrdersListContent />
      </Suspense>
    </PermissionGate>
  );
}

