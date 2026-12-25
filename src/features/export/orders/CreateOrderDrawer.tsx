"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { FormField } from "@/components/shared/FormField";
import { useAuth } from "@/features/auth/AuthContext";
import { getCustomers } from "@/features/export/customers/api";
import { getLogisticsContacts } from "@/features/export/logistics/api";
import { createOrder } from "@/features/export/orders/api";
import { getProductsLookup } from "@/features/export/products/api";
import {
  CURRENCY_OPTIONS,
  INCOTERM_OPTIONS,
  ORDER_PRIORITY_OPTIONS,
  ORDER_STATUS_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
  PERMISSIONS,
} from "@/lib/constants";
import { extractApiError, mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { toApiDate } from "@/lib/formatters";
import { exportOrderHeaderSchema, validateWithZod } from "@/lib/zod";
import { showGlobalToast } from "@/app/providers";
import type {
  CurrencyType,
  ExportOrderDetailDto,
  ExportOrderStatus,
  IncotermType,
  OrderPriority,
  PaymentMethodType,
  UpsertExportOrderItemRequest,
} from "@/types/api";

export interface CreateOrderDrawerProps {
  visible: boolean;
  onHide: () => void;
  onCreated: (order: ExportOrderDetailDto) => void;
}

const EMPTY_ITEM = (): UpsertExportOrderItemRequest => ({
  exportProductId: null,
  productCode: "",
  description: "",
  hsCode: "",
  originCountry: "Made in Turkey",
  color: "",
  size: "",
  quantity: 1,
  unit: "Adet",
  unitPrice: 0,
  unitCost: 0,
});

export function CreateOrderDrawer({
  visible,
  onHide,
  onCreated,
}: CreateOrderDrawerProps) {
  const { can } = useAuth();
  const canViewProducts = can(PERMISSIONS.ExportProductsView);
  const [customerId, setCustomerId] = useState("");
  const [logisticsContactId, setLogisticsContactId] = useState<string | null>(
    null,
  );
  const [status, setStatus] = useState<ExportOrderStatus>("Quote");
  const [priority, setPriority] = useState<OrderPriority>("Normal");
  const [currency, setCurrency] = useState<CurrencyType>("USD");
  const [incoterm, setIncoterm] = useState<IncotermType>("FOB");
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethodType>("Advance");
  const [orderDate, setOrderDate] = useState<Date | null>(new Date());
  const [deliveryDeadline, setDeliveryDeadline] = useState<Date | null>(null);
  const [paymentDueDate, setPaymentDueDate] = useState<Date | null>(null);
  const [proformaValidUntil, setProformaValidUntil] = useState<Date | null>(
    null,
  );
  const [lcNumber, setLcNumber] = useState("");
  const [lcExpiryDate, setLcExpiryDate] = useState<Date | null>(null);
  const [exchangeRateAtOrder, setExchangeRateAtOrder] = useState<number | null>(
    null,
  );
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<UpsertExportOrderItemRequest[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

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

  const productsLookupQuery = useQuery({
    queryKey: ["export", "products", "lookup"],
    queryFn: () => getProductsLookup({ onlyActive: true }),
    enabled: visible && canViewProducts,
  });

  const productOptions = (productsLookupQuery.data ?? []).map((p) => ({
    label: `${p.productCode} — ${p.name}`,
    value: p.id,
  }));

  const customerOptions = (customersQuery.data?.items ?? []).map((c) => ({
    label: `${c.companyName} (${c.countryCode})`,
    value: c.id,
    defaultCurrency: c.defaultCurrency,
  }));

  const logisticsOptions = (logisticsQuery.data?.items ?? []).map((l) => ({
    label: `${l.companyName} — ${l.contactFullName}`,
    value: l.id,
  }));

  const resetForm = () => {
    setCustomerId("");
    setLogisticsContactId(null);
    setStatus("Quote");
    setPriority("Normal");
    setCurrency("USD");
    setIncoterm("FOB");
    setPaymentMethod("Advance");
    setOrderDate(new Date());
    setDeliveryDeadline(null);
    setPaymentDueDate(null);
    setProformaValidUntil(null);
    setLcNumber("");
    setLcExpiryDate(null);
    setExchangeRateAtOrder(null);
    setNotes("");
    setItems([]);
    setErrors({});
  };

  const handleSave = async () => {
    const validation = validateWithZod(exportOrderHeaderSchema, {
      customerId,
      currency,
      incoterm,
      paymentMethod,
      priority,
    });
    if (!validation.success) {
      setErrors(validation.fieldErrors);
      return;
    }

    const validItems = items.filter(
      (i) => Boolean(i.exportProductId) || Boolean(i.description?.trim()),
    );
    setErrors({});
    setSaving(true);
    try {
      const created = await createOrder({
        customerId,
        logisticsContactId: logisticsContactId || null,
        status,
        priority,
        orderDate: toApiDate(orderDate),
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
        items: validItems.length > 0 ? validItems : null,
      });

      showGlobalToast({
        severity: "success",
        summary: "Sipariş Oluşturuldu",
        detail: `${created.orderNumber} başarıyla oluşturuldu.`,
        life: 3000,
      });
      resetForm();
      onCreated(created);
    } catch (error) {
      const apiErr = extractApiError(error);
      const mapped = mapValidationErrors(apiErr);
      if (Object.keys(mapped).length > 0) setErrors(mapped);
      showApiErrorToast(error, "Sipariş Oluşturulamadı");
    } finally {
      setSaving(false);
    }
  };

  const updateItem = (
    idx: number,
    patch: Partial<UpsertExportOrderItemRequest>,
  ) => {
    setItems((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    );
  };

  return (
    <DetailDrawer
      visible={visible}
      onHide={() => {
        resetForm();
        onHide();
      }}
      title="Yeni İhracat Siparişi"
      subtitle="Sipariş üst bilgilerini ve isteğe bağlı başlangıç kalemlerini girin."
      onSave={() => void handleSave()}
      saving={saving}
      saveLabel="Siparişi Oluştur"
      widthClassName="w-full sm:w-[620px] md:w-[700px]"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            label="Müşteri"
            htmlFor="co-customer"
            required
            error={errors.customerId}
          >
            <Dropdown
              inputId="co-customer"
              value={customerId}
              options={customerOptions}
              filter
              onChange={(e) => {
                const nextId = String(e.value ?? "");
                setCustomerId(nextId);
                const found = customerOptions.find((c) => c.value === nextId);
                if (found) setCurrency(found.defaultCurrency);
              }}
              placeholder="Müşteri seçiniz"
              className={`w-full ${errors.customerId ? "p-invalid" : ""}`}
            />
          </FormField>

          <FormField label="Lojistik Kontağı" htmlFor="co-logistics">
            <Dropdown
              inputId="co-logistics"
              value={logisticsContactId}
              options={logisticsOptions}
              filter
              showClear
              onChange={(e) =>
                setLogisticsContactId((e.value as string) ?? null)
              }
              placeholder="Opsiyonel"
              className="w-full"
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormField label="Başlangıç Durumu" htmlFor="co-status">
            <Dropdown
              inputId="co-status"
              value={status}
              options={ORDER_STATUS_OPTIONS}
              onChange={(e) => setStatus(e.value as ExportOrderStatus)}
              className="w-full"
            />
          </FormField>

          <FormField label="Öncelik" htmlFor="co-priority">
            <Dropdown
              inputId="co-priority"
              value={priority}
              options={ORDER_PRIORITY_OPTIONS}
              onChange={(e) => setPriority(e.value as OrderPriority)}
              className="w-full"
            />
          </FormField>

          <FormField label="Para Birimi" htmlFor="co-currency">
            <Dropdown
              inputId="co-currency"
              value={currency}
              options={CURRENCY_OPTIONS}
              onChange={(e) => setCurrency(e.value as CurrencyType)}
              className="w-full"
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormField label="Incoterm" htmlFor="co-incoterm">
            <Dropdown
              inputId="co-incoterm"
              value={incoterm}
              options={INCOTERM_OPTIONS}
              onChange={(e) => setIncoterm(e.value as IncotermType)}
              className="w-full"
            />
          </FormField>

          <FormField label="Ödeme Şekli" htmlFor="co-payment">
            <Dropdown
              inputId="co-payment"
              value={paymentMethod}
              options={PAYMENT_METHOD_OPTIONS}
              onChange={(e) => setPaymentMethod(e.value as PaymentMethodType)}
              className="w-full"
            />
          </FormField>

          <FormField
            label="Sipariş Kuru (Opsiyonel)"
            htmlFor="co-rate"
            hint="Boş ise TCMB kuru alınır."
          >
            <InputNumber
              inputId="co-rate"
              value={exchangeRateAtOrder}
              onValueChange={(e) => setExchangeRateAtOrder(e.value ?? null)}
              minFractionDigits={2}
              maxFractionDigits={4}
              placeholder="Otomatik"
              className="w-full"
              inputClassName="w-full tabular-nums"
            />
          </FormField>
        </div>

        {paymentMethod === "LetterOfCredit" ? (
          <div className="grid grid-cols-1 gap-4 rounded-lg border border-blue-200 bg-blue-50/50 p-3 sm:grid-cols-2">
            <FormField label="Akreditif (L/C) No" htmlFor="co-lcno">
              <InputText
                id="co-lcno"
                value={lcNumber}
                onChange={(e) => setLcNumber(e.target.value)}
                className="w-full"
              />
            </FormField>
            <FormField label="L/C Vade Tarihi" htmlFor="co-lcexp">
              <Calendar
                inputId="co-lcexp"
                value={lcExpiryDate}
                onChange={(e) => setLcExpiryDate((e.value as Date) ?? null)}
                dateFormat="dd.mm.yy"
                showIcon
                className="w-full"
              />
            </FormField>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <FormField label="Sipariş Tarihi" htmlFor="co-odate">
            <Calendar
              inputId="co-odate"
              value={orderDate}
              onChange={(e) => setOrderDate((e.value as Date) ?? null)}
              dateFormat="dd.mm.yy"
              showIcon
              className="w-full"
            />
          </FormField>
          <FormField label="Yükleme Termini" htmlFor="co-deadline">
            <Calendar
              inputId="co-deadline"
              value={deliveryDeadline}
              onChange={(e) => setDeliveryDeadline((e.value as Date) ?? null)}
              dateFormat="dd.mm.yy"
              showIcon
              className="w-full"
            />
          </FormField>
          <FormField label="Ödeme Vadesi" htmlFor="co-pdue">
            <Calendar
              inputId="co-pdue"
              value={paymentDueDate}
              onChange={(e) => setPaymentDueDate((e.value as Date) ?? null)}
              dateFormat="dd.mm.yy"
              showIcon
              className="w-full"
            />
          </FormField>
          <FormField label="Proforma Geçerlilik" htmlFor="co-pfv">
            <Calendar
              inputId="co-pfv"
              value={proformaValidUntil}
              onChange={(e) => setProformaValidUntil((e.value as Date) ?? null)}
              dateFormat="dd.mm.yy"
              showIcon
              className="w-full"
            />
          </FormField>
        </div>

        <FormField label="Notlar" htmlFor="co-notes">
          <InputTextarea
            id="co-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            autoResize
            className="w-full"
          />
        </FormField>

        {/* İsteğe Bağlı Başlangıç Kalemleri */}
        <div className="space-y-2.5 border-t border-slate-200 pt-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="m-0 text-sm font-semibold text-slate-800">
                Sipariş Kalemleri ({items.length})
              </h3>
              <p className="m-0 text-xs text-slate-400">
                İsterseniz şimdi ekleyin veya sipariş detayında düzenleyin.
              </p>
            </div>
            <Button
              type="button"
              label="Kalem Ekle"
              icon="pi pi-plus"
              size="small"
              severity="secondary"
              outlined
              onClick={() => setItems((prev) => [...prev, EMPTY_ITEM()])}
            />
          </div>

          {items.map((item, idx) => (
            <div
              key={idx}
              className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">
                  Kalem #{idx + 1}
                </span>
                <Button
                  type="button"
                  icon="pi pi-trash"
                  text
                  rounded
                  severity="danger"
                  size="small"
                  onClick={() =>
                    setItems((prev) => prev.filter((_, i) => i !== idx))
                  }
                />
              </div>
              {canViewProducts ? (
                <Dropdown
                  value={item.exportProductId ?? null}
                  options={productOptions}
                  filter
                  showClear
                  onChange={(e) => {
                    const id = (e.value as string) ?? null;
                    const found = (productsLookupQuery.data ?? []).find(
                      (p) => p.id === id,
                    );
                    updateItem(
                      idx,
                      found
                        ? {
                            exportProductId: id,
                            productCode: found.productCode,
                            description: found.name,
                            hsCode: found.hsCode ?? item.hsCode,
                            originCountry:
                              found.originCountry || item.originCountry,
                            color: found.color ?? item.color,
                            size: found.sizeOrWidth ?? item.size,
                            unit: found.defaultUnit || item.unit,
                            unitPrice: found.defaultUnitPrice,
                            unitCost: found.defaultUnitCost,
                          }
                        : { exportProductId: id },
                    );
                  }}
                  placeholder="Ürün kartından otomatik doldur (opsiyonel)"
                  className="w-full"
                />
              ) : null}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <InputText
                  value={item.description ?? ""}
                  onChange={(e) =>
                    updateItem(idx, { description: e.target.value })
                  }
                  placeholder="Ürün açıklaması"
                  className="sm:col-span-2"
                />
                <InputText
                  value={item.hsCode ?? ""}
                  onChange={(e) => updateItem(idx, { hsCode: e.target.value })}
                  placeholder="GTİP / HS Kodu"
                />
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <InputNumber
                  value={item.quantity}
                  onValueChange={(e) =>
                    updateItem(idx, { quantity: e.value ?? 1 })
                  }
                  min={0.01}
                  placeholder="Miktar"
                  inputClassName="w-full"
                />
                <InputText
                  value={item.unit ?? ""}
                  onChange={(e) => updateItem(idx, { unit: e.target.value })}
                  placeholder="Birim"
                />
                <InputNumber
                  value={item.unitPrice}
                  onValueChange={(e) =>
                    updateItem(idx, { unitPrice: e.value ?? 0 })
                  }
                  min={0}
                  maxFractionDigits={4}
                  placeholder="Satış Fiyatı"
                  inputClassName="w-full"
                />
                <InputNumber
                  value={item.unitCost}
                  onValueChange={(e) =>
                    updateItem(idx, { unitCost: e.value ?? 0 })
                  }
                  min={0}
                  maxFractionDigits={4}
                  placeholder="Maliyet"
                  inputClassName="w-full"
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </DetailDrawer>
  );
}

