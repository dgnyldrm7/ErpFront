"use client";

import { Suspense, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { confirmDialog } from "primereact/confirmdialog";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { TabPanel, TabView } from "primereact/tabview";
import { Tag } from "primereact/tag";
import { PermissionGate } from "@/components/auth/PermissionGate";
import { useSmoothNavigate } from "@/components/layout/NavigationProgress";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { FormField } from "@/components/shared/FormField";
import { OrderDetailSkeleton } from "@/components/shared/PageSkeletons";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { SystemStatusView } from "@/components/shared/SystemStatusView";
import { useAuth } from "@/features/auth/AuthContext";
import { getCustomers } from "@/features/export/customers/api";
import { getLogisticsContacts } from "@/features/export/logistics/api";
import {
  deleteOrder,
  getOrderById,
  moveKanbanOrder,
  updateOrder,
} from "@/features/export/orders/api";
import { OrderDocumentsTab } from "@/features/export/orders/detail/OrderDocumentsTab";
import { OrderFinanceTab } from "@/features/export/orders/detail/OrderFinanceTab";
import { OrderIbkbTab } from "@/features/export/orders/detail/OrderIbkbTab";
import { OrderItemsTab } from "@/features/export/orders/detail/OrderItemsTab";
import { OrderNotesTab } from "@/features/export/orders/detail/OrderNotesTab";
import { OrderPackingTab } from "@/features/export/orders/detail/OrderPackingTab";
import { OrderShipmentTab } from "@/features/export/orders/detail/OrderShipmentTab";
import {
  BALANCE_STATUS_SEVERITY,
  CIRCULATION_DOC_LABELS,
  CURRENCY_OPTIONS,
  INCOTERM_OPTIONS,
  ORDER_PRIORITY_META,
  ORDER_PRIORITY_OPTIONS,
  ORDER_STATUS_META,
  ORDER_STATUS_OPTIONS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHOD_OPTIONS,
  PERMISSIONS,
} from "@/lib/constants";
import { showApiErrorToast } from "@/lib/errors";
import {
  formatCurrency,
  formatDate,
  formatRate,
  fromApiDate,
  toApiDate,
} from "@/lib/formatters";
import { showGlobalToast } from "@/app/providers";
import type {
  CurrencyType,
  ExportOrderDetailDto,
  ExportOrderStatus,
  IncotermType,
  OrderPriority,
  PaymentMethodType,
} from "@/types/api";

function EditOrderHeaderDrawer({
  visible,
  order,
  onHide,
  onSaved,
}: {
  visible: boolean;
  order: ExportOrderDetailDto;
  onHide: () => void;
  onSaved: () => void;
}) {
  const [customerId, setCustomerId] = useState(order.customerId);
  const [logisticsContactId, setLogisticsContactId] = useState<string | null>(
    order.logisticsContactId,
  );
  const [priority, setPriority] = useState<OrderPriority>(order.priority);
  const [currency, setCurrency] = useState<CurrencyType>(order.currency);
  const [incoterm, setIncoterm] = useState<IncotermType>(order.incoterm);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>(
    order.paymentMethod,
  );
  const [deliveryDeadline, setDeliveryDeadline] = useState<Date | null>(
    fromApiDate(order.deliveryDeadline),
  );
  const [paymentDueDate, setPaymentDueDate] = useState<Date | null>(
    fromApiDate(order.paymentDueDate),
  );
  const [proformaValidUntil, setProformaValidUntil] = useState<Date | null>(
    fromApiDate(order.proformaValidUntil),
  );
  const [lcNumber, setLcNumber] = useState(order.lcNumber ?? "");
  const [lcExpiryDate, setLcExpiryDate] = useState<Date | null>(
    fromApiDate(order.lcExpiryDate),
  );
  const [exchangeRateAtOrder, setExchangeRateAtOrder] = useState<number | null>(
    order.exchangeRateAtOrder,
  );
  const [notes, setNotes] = useState(order.notes ?? "");

  const customersQuery = useQuery({
    queryKey: ["export", "customers", "dropdown"],
    queryFn: () => getCustomers({ pageNumber: 1, pageSize: 200 }),
    enabled: visible,
  });
  const logisticsQuery = useQuery({
    queryKey: ["export", "logistics", "dropdown"],
    queryFn: () => getLogisticsContacts({ pageNumber: 1, pageSize: 200 }),
    enabled: visible,
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      updateOrder(order.id, {
        customerId,
        logisticsContactId: logisticsContactId || null,
        priority,
        deliveryDeadline: toApiDate(deliveryDeadline),
        paymentDueDate: toApiDate(paymentDueDate),
        proformaValidUntil: toApiDate(proformaValidUntil),
        currency,
        incoterm,
        paymentMethod,
        lcNumber: paymentMethod === "LetterOfCredit" ? lcNumber || null : null,
        lcExpiryDate:
          paymentMethod === "LetterOfCredit" ? toApiDate(lcExpiryDate) : null,
        exchangeRateAtOrder: exchangeRateAtOrder || null,
        notes: notes.trim() || null,
      }),
    onSuccess: () => {
      onSaved();
      onHide();
      showGlobalToast({
        severity: "success",
        summary: "Güncellendi",
        detail: "Sipariş üst bilgileri kaydedildi.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  return (
    <DetailDrawer
      visible={visible}
      onHide={onHide}
      title={`${order.orderNumber} — Bilgileri Düzenle`}
      onSave={() => saveMutation.mutate()}
      saving={saveMutation.isPending}
      widthClassName="w-full sm:w-[560px]"
    >
      <div className="space-y-4">
        <FormField label="Müşteri" htmlFor="eo-cust">
          <Dropdown
            inputId="eo-cust"
            value={customerId}
            options={(customersQuery.data?.items ?? []).map((c) => ({
              label: `${c.companyName} (${c.countryCode})`,
              value: c.id,
            }))}
            filter
            onChange={(e) => setCustomerId(String(e.value))}
            className="w-full"
          />
        </FormField>
        <FormField label="Lojistik Kontağı" htmlFor="eo-log">
          <Dropdown
            inputId="eo-log"
            value={logisticsContactId}
            options={(logisticsQuery.data?.items ?? []).map((l) => ({
              label: `${l.companyName} — ${l.contactFullName}`,
              value: l.id,
            }))}
            filter
            showClear
            onChange={(e) => setLogisticsContactId((e.value as string) ?? null)}
            className="w-full"
          />
        </FormField>
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Öncelik" htmlFor="eo-prio">
            <Dropdown
              inputId="eo-prio"
              value={priority}
              options={ORDER_PRIORITY_OPTIONS}
              onChange={(e) => setPriority(e.value as OrderPriority)}
              className="w-full"
            />
          </FormField>
          <FormField label="Döviz" htmlFor="eo-cur">
            <Dropdown
              inputId="eo-cur"
              value={currency}
              options={CURRENCY_OPTIONS}
              onChange={(e) => setCurrency(e.value as CurrencyType)}
              className="w-full"
            />
          </FormField>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Incoterm" htmlFor="eo-inc">
            <Dropdown
              inputId="eo-inc"
              value={incoterm}
              options={INCOTERM_OPTIONS}
              onChange={(e) => setIncoterm(e.value as IncotermType)}
              className="w-full"
            />
          </FormField>
          <FormField label="Ödeme Şekli" htmlFor="eo-pm">
            <Dropdown
              inputId="eo-pm"
              value={paymentMethod}
              options={PAYMENT_METHOD_OPTIONS}
              onChange={(e) => setPaymentMethod(e.value as PaymentMethodType)}
              className="w-full"
            />
          </FormField>
        </div>
        {paymentMethod === "LetterOfCredit" ? (
          <div className="grid grid-cols-2 gap-4 rounded-lg border border-blue-200 bg-blue-50/40 p-3">
            <FormField label="L/C No" htmlFor="eo-lcno">
              <InputText
                id="eo-lcno"
                value={lcNumber}
                onChange={(e) => setLcNumber(e.target.value)}
                className="w-full"
              />
            </FormField>
            <FormField label="L/C Vade" htmlFor="eo-lcexp">
              <Calendar
                inputId="eo-lcexp"
                value={lcExpiryDate}
                onChange={(e) => setLcExpiryDate((e.value as Date) ?? null)}
                dateFormat="dd.mm.yy"
                showIcon
                className="w-full"
              />
            </FormField>
          </div>
        ) : null}
        <div className="grid grid-cols-3 gap-3">
          <FormField label="Yükleme Termini" htmlFor="eo-dl">
            <Calendar
              inputId="eo-dl"
              value={deliveryDeadline}
              onChange={(e) => setDeliveryDeadline((e.value as Date) ?? null)}
              dateFormat="dd.mm.yy"
              showButtonBar
              className="w-full"
            />
          </FormField>
          <FormField label="Ödeme Vadesi" htmlFor="eo-pd">
            <Calendar
              inputId="eo-pd"
              value={paymentDueDate}
              onChange={(e) => setPaymentDueDate((e.value as Date) ?? null)}
              dateFormat="dd.mm.yy"
              showButtonBar
              className="w-full"
            />
          </FormField>
          <FormField label="Proforma Geçerlilik" htmlFor="eo-pv">
            <Calendar
              inputId="eo-pv"
              value={proformaValidUntil}
              onChange={(e) => setProformaValidUntil((e.value as Date) ?? null)}
              dateFormat="dd.mm.yy"
              showButtonBar
              className="w-full"
            />
          </FormField>
        </div>
        <FormField label="Sipariş Kuru" htmlFor="eo-rate">
          <InputNumber
            inputId="eo-rate"
            value={exchangeRateAtOrder}
            onValueChange={(e) => setExchangeRateAtOrder(e.value ?? null)}
            maxFractionDigits={4}
            className="w-full"
            inputClassName="w-full tabular-nums"
          />
        </FormField>
        <FormField label="Genel Notlar" htmlFor="eo-notes">
          <InputTextarea
            id="eo-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            autoResize
            className="w-full"
          />
        </FormField>
      </div>
    </DetailDrawer>
  );
}

function OrderDetailClient() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const navigate = useSmoothNavigate();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);

  const orderId = params?.id ?? "";

  const canEdit = can(PERMISSIONS.ExportOrdersEdit);
  const canDelete = can(PERMISSIONS.ExportOrdersDelete);
  const canMove = can(PERMISSIONS.ExportOrdersKanbanMove);
  const canGenerateDocs = can(PERMISSIONS.ExportDocumentsGenerate);
  const canSendEmail = can(PERMISSIONS.ExportDocumentsSendEmail);
  const canViewFinance = can(PERMISSIONS.ExportFinanceView);
  const canManageFinance = can(PERMISSIONS.ExportFinanceManage);
  const canViewIbkb = can(PERMISSIONS.ExportIbkbView);
  const canManageIbkb = can(PERMISSIONS.ExportIbkbManage);

  const orderQuery = useQuery({
    queryKey: ["export", "orders", orderId],
    queryFn: () => getOrderById(orderId),
    enabled: Boolean(orderId),
  });

  const moveMutation = useMutation({
    mutationFn: (targetStatus: ExportOrderStatus) =>
      moveKanbanOrder(orderId, { targetStatus, targetIndex: 0 }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["export", "orders", orderId],
      });
      void queryClient.invalidateQueries({ queryKey: ["export", "orders"] });
      void queryClient.invalidateQueries({ queryKey: ["export", "kanban"] });
      void queryClient.invalidateQueries({ queryKey: ["export", "dashboard"] });
      showGlobalToast({
        severity: "success",
        summary: "Aşama Güncellendi",
        detail: "Sipariş durumu başarıyla değiştirildi.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteOrder(orderId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["export", "orders"] });
      void queryClient.invalidateQueries({ queryKey: ["export", "kanban"] });
      showGlobalToast({
        severity: "success",
        summary: "Silindi",
        detail: "Sipariş silindi.",
        life: 2500,
      });
      router.replace("/export/orders");
    },
    onError: (err) => showApiErrorToast(err),
  });

  if (orderQuery.isLoading) {
    return <OrderDetailSkeleton />;
  }

  if (orderQuery.isError) {
    return (
      <QueryErrorState
        error={orderQuery.error}
        entityName="Sipariş"
        onRetry={() => void orderQuery.refetch()}
        retrying={orderQuery.isFetching}
        backHref="/export/orders"
        backLabel="Siparişlere Dön"
      />
    );
  }

  const order = orderQuery.data;
  if (!order) {
    return (
      <SystemStatusView
        variant="not-found"
        embedded
        title="Sipariş Bulunamadı"
        description="Aradığınız sipariş silinmiş olabilir veya geçersiz bir sipariş bağlantısına erişmeye çalışıyor olabilirsiniz."
        primaryAction={{
          label: "Siparişlere Dön",
          icon: "pi pi-list",
          onClick: () => navigate("/export/orders", "Siparişler"),
        }}
      />
    );
  }

  const statusMeta = ORDER_STATUS_META[order.status];
  const prioMeta = ORDER_PRIORITY_META[order.priority];

  return (
    <div className="space-y-5">
      {/* Üst Başlık */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                icon="pi pi-arrow-left"
                text
                rounded
                severity="secondary"
                size="small"
                aria-label="Geri"
                onClick={() => navigate("/export/orders", "Siparişler")}
              />
              <h1 className="m-0 font-mono text-xl font-bold text-slate-900">
                {order.orderNumber}
              </h1>
              <Tag value={statusMeta.label} severity={statusMeta.severity} />
              <span
                className={`rounded px-2 py-0.5 text-[11px] font-semibold ${prioMeta.pillClass}`}
              >
                {prioMeta.label}
              </span>
              <Tag
                value={order.balanceStatus}
                severity={BALANCE_STATUS_SEVERITY[order.balanceStatus]}
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-2 text-xs text-slate-500">
              <span>
                Müşteri:{" "}
                <strong className="text-slate-800">
                  {order.customerName} ({order.countryName})
                </strong>
              </span>
              {order.proformaNumber ? (
                <span>
                  Proforma: <strong>{order.proformaNumber}</strong>
                </span>
              ) : null}
              <span>
                Incoterm: <strong>{order.incoterm}</strong>
              </span>
              <span>
                Ödeme: <strong>{PAYMENT_METHOD_LABELS[order.paymentMethod]}</strong>
              </span>
              <span>
                Termin: <strong>{formatDate(order.deliveryDeadline)}</strong>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canMove ? (
              <Dropdown
                value={order.status}
                options={ORDER_STATUS_OPTIONS}
                onChange={(e) => {
                  const next = e.value as ExportOrderStatus;
                  if (next && next !== order.status) moveMutation.mutate(next);
                }}
                disabled={moveMutation.isPending}
                className="w-44"
              />
            ) : null}
            {canEdit ? (
              <Button
                type="button"
                label="Düzenle"
                icon="pi pi-pencil"
                severity="secondary"
                outlined
                size="small"
                onClick={() => setEditDrawerOpen(true)}
              />
            ) : null}
            {canDelete ? (
              <Button
                type="button"
                icon="pi pi-trash"
                severity="danger"
                outlined
                size="small"
                aria-label="Siparişi sil"
                onClick={() =>
                  confirmDialog({
                    header: "Siparişi Sil",
                    message: `${order.orderNumber} siparişini kalıcı olarak silmek istediğinize emin misiniz?`,
                    acceptLabel: "Evet, Sil",
                    rejectLabel: "Vazgeç",
                    acceptClassName: "p-button-danger",
                    accept: () => deleteMutation.mutate(),
                  })
                }
              />
            ) : null}
          </div>
        </div>

        {/* Özet Kart Şeridi */}
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3 lg:grid-cols-5">
          <div>
            <p className="m-0 text-[11px] text-slate-400">Sipariş Tutarı</p>
            <p className="m-0 mt-0.5 text-base font-semibold text-slate-900 tabular-nums">
              {formatCurrency(order.totalAmount, order.currency)}
            </p>
          </div>
          <div>
            <p className="m-0 text-[11px] text-slate-400">Tahsil Edilen</p>
            <p className="m-0 mt-0.5 text-base font-semibold text-emerald-700 tabular-nums">
              {formatCurrency(order.paidAmount, order.currency)}
            </p>
          </div>
          <div>
            <p className="m-0 text-[11px] text-slate-400">Kalan Bakiye</p>
            <p className="m-0 mt-0.5 text-base font-semibold text-amber-700 tabular-nums">
              {formatCurrency(order.remainingBalance, order.currency)}
            </p>
          </div>
          <div>
            <p className="m-0 text-[11px] text-slate-400">Sipariş Kuru</p>
            <p className="m-0 mt-0.5 text-base font-semibold text-slate-800 tabular-nums">
              {formatRate(order.exchangeRateAtOrder)}
            </p>
          </div>
          <div>
            <p className="m-0 text-[11px] text-slate-400">Önerilen Dolaşım</p>
            <p className="m-0 mt-0.5 truncate text-sm font-semibold text-blue-700">
              {CIRCULATION_DOC_LABELS[
                order.circulationRecommendation.requiredDocumentType
              ] ?? order.circulationRecommendation.requiredDocumentType}
            </p>
          </div>
        </div>
      </div>

      {/* Eksik Evrak Uyarıları */}
      {order.missingDocumentWarnings.length > 0 ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-start gap-2.5">
            <i className="pi pi-exclamation-triangle mt-0.5 text-amber-600" />
            <div className="space-y-1">
              <p className="m-0 text-xs font-semibold text-amber-900">
                Eksik Evrak / Bilgi Uyarıları (
                {order.missingDocumentWarnings.length})
              </p>
              <ul className="m-0 list-disc space-y-0.5 pl-4 text-xs text-amber-800">
                {order.missingDocumentWarnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : null}

      {/* Detay Sekmeleri */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <TabView scrollable>
          <TabPanel header={`Kalemler (${order.items.length})`}>
            <OrderItemsTab order={order} canEdit={canEdit} />
          </TabPanel>
          <TabPanel header={`Çeki Listesi (${order.packingItems.length})`}>
            <OrderPackingTab order={order} canEdit={canEdit} />
          </TabPanel>
          <TabPanel header="Sevkiyat & Gümrük">
            <OrderShipmentTab
              key={order.shipment?.id ?? "new-shipment"}
              order={order}
              canEdit={canEdit}
            />
          </TabPanel>
          <TabPanel header="Evraklar & Müşavir Paketi">
            <OrderDocumentsTab
              order={order}
              canGenerate={canGenerateDocs}
              canSendEmail={canSendEmail}
            />
          </TabPanel>
          <TabPanel header="Finans & Kârlılık">
            <OrderFinanceTab
              order={order}
              canViewFinance={canViewFinance}
              canManageFinance={canManageFinance}
            />
          </TabPanel>
          <TabPanel header={`İBKB / DAB (${order.ibkbDabRecords.length})`}>
            <OrderIbkbTab
              order={order}
              canView={canViewIbkb}
              canManage={canManageIbkb}
            />
          </TabPanel>
          <TabPanel header={`Notlar (${order.orderNotes.length})`}>
            <OrderNotesTab order={order} canEdit={canEdit} />
          </TabPanel>
        </TabView>
      </div>

      {editDrawerOpen ? (
        <EditOrderHeaderDrawer
          visible={editDrawerOpen}
          order={order}
          onHide={() => setEditDrawerOpen(false)}
          onSaved={() => {
            void queryClient.invalidateQueries({
              queryKey: ["export", "orders", orderId],
            });
            void queryClient.invalidateQueries({ queryKey: ["export", "orders"] });
            void queryClient.invalidateQueries({ queryKey: ["export", "kanban"] });
          }}
        />
      ) : null}
    </div>
  );
}

export default function OrderDetailPage() {
  return (
    <PermissionGate permission={PERMISSIONS.ExportOrdersView} pageLevel>
      <Suspense fallback={<OrderDetailSkeleton />}>
        <OrderDetailClient />
      </Suspense>
    </PermissionGate>
  );
}

