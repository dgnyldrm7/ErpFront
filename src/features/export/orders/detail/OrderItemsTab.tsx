"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Column } from "primereact/column";
import { confirmDialog } from "primereact/confirmdialog";
import { DataTable } from "primereact/datatable";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { FormField } from "@/components/shared/FormField";
import { useAuth } from "@/features/auth/AuthContext";
import {
  createOrderItem,
  deleteOrderItem,
  updateOrderItem,
} from "@/features/export/orders/api";
import { getProductsLookup } from "@/features/export/products/api";
import { PERMISSIONS } from "@/lib/constants";
import { extractApiError, mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { formatCurrency, formatNumber } from "@/lib/formatters";
import { orderItemSchema, validateWithZod } from "@/lib/zod";
import { showGlobalToast } from "@/app/providers";
import type {
  ExportOrderDetailDto,
  ExportOrderItemDto,
  UpsertExportOrderItemRequest,
} from "@/types/api";

const EMPTY_FORM: UpsertExportOrderItemRequest = {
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
};

export function OrderItemsTab({
  order,
  canEdit,
}: {
  order: ExportOrderDetailDto;
  canEdit: boolean;
}) {
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const canViewProducts = can(PERMISSIONS.ExportProductsView);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<ExportOrderItemDto | null>(null);
  const [form, setForm] = useState<UpsertExportOrderItemRequest>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const productsLookupQuery = useQuery({
    queryKey: ["export", "products", "lookup"],
    queryFn: () => getProductsLookup({ onlyActive: true }),
    enabled: drawerOpen && canViewProducts,
  });

  const productOptions = (productsLookupQuery.data ?? []).map((p) => ({
    label: `${p.productCode} — ${p.name}`,
    value: p.id,
  }));

  const invalidate = () => {
    void queryClient.invalidateQueries({
      queryKey: ["export", "orders", order.id],
    });
    void queryClient.invalidateQueries({ queryKey: ["export", "orders"] });
    void queryClient.invalidateQueries({ queryKey: ["export", "kanban"] });
  };

  const saveMutation = useMutation({
    mutationFn: (payload: UpsertExportOrderItemRequest) =>
      editing
        ? updateOrderItem(order.id, editing.id, payload)
        : createOrderItem(order.id, payload),
    onSuccess: () => {
      setDrawerOpen(false);
      setEditing(null);
      invalidate();
      showGlobalToast({
        severity: "success",
        summary: "Kaydedildi",
        detail: editing ? "Sipariş kalemi güncellendi." : "Yeni kalem eklendi.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = extractApiError(err);
      const mapped = mapValidationErrors(apiErr);
      if (Object.keys(mapped).length > 0) setErrors(mapped);
      showApiErrorToast(err);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (itemId: string) => deleteOrderItem(order.id, itemId),
    onSuccess: () => {
      invalidate();
      showGlobalToast({
        severity: "success",
        summary: "Silindi",
        detail: "Kalem siparişten kaldırıldı.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM });
    setErrors({});
    setDrawerOpen(true);
  };

  const openEdit = (item: ExportOrderItemDto) => {
    setEditing(item);
    setForm({
      exportProductId: item.exportProductId,
      productCode: item.productCode ?? "",
      description: item.description,
      hsCode: item.hsCode ?? "",
      originCountry: item.originCountry || "Made in Turkey",
      color: item.color ?? "",
      size: item.size ?? "",
      quantity: item.quantity,
      unit: item.unit,
      unitPrice: item.unitPrice,
      unitCost: item.unitCost,
    });
    setErrors({});
    setDrawerOpen(true);
  };

  const handleSave = () => {
    const validation = validateWithZod(orderItemSchema, form);
    if (!validation.success) {
      setErrors(validation.fieldErrors);
      return;
    }
    setErrors({});
    saveMutation.mutate({
      ...validation.data,
      exportProductId: validation.data.exportProductId || null,
      productCode: validation.data.productCode || null,
      description: validation.data.description?.trim() || null,
      hsCode: validation.data.hsCode || null,
      originCountry: validation.data.originCountry || "Made in Turkey",
      color: validation.data.color || null,
      size: validation.data.size || null,
      unit: validation.data.unit?.trim() || null,
    });
  };

  const totalCost = order.items.reduce((acc, i) => acc + i.lineCostTotal, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-slate-500">
          Toplam <strong className="text-slate-800">{order.items.length}</strong>{" "}
          kalem · Satış:{" "}
          <strong className="text-slate-900 tabular-nums">
            {formatCurrency(order.totalAmount, order.currency)}
          </strong>{" "}
          · Maliyet:{" "}
          <strong className="text-slate-700 tabular-nums">
            {formatCurrency(totalCost, order.currency)}
          </strong>
        </div>
        {canEdit ? (
          <Button
            type="button"
            label="Kalem Ekle"
            icon="pi pi-plus"
            size="small"
            onClick={openCreate}
          />
        ) : null}
      </div>

      <DataTable
        value={order.items}
        dataKey="id"
        size="small"
        stripedRows
        emptyMessage="Henüz sipariş kalemi eklenmemiş."
        scrollable
        className="erp-datatable rounded-lg border border-slate-200 overflow-hidden"
      >
        <Column
          field="productCode"
          header="Ürün Kodu"
          body={(r: ExportOrderItemDto) => (
            <span className="font-mono text-xs">{r.productCode || "-"}</span>
          )}
        />
        <Column field="description" header="Açıklama" style={{ minWidth: "13rem" }} />
        <Column
          field="hsCode"
          header="GTİP / HS"
          body={(r: ExportOrderItemDto) =>
            r.hsCode ? (
              <span className="font-mono text-xs">{r.hsCode}</span>
            ) : (
              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                Eksik
              </span>
            )
          }
        />
        <Column
          field="originCountry"
          header="Menşe"
          body={(r: ExportOrderItemDto) => (
            <span className="text-xs">{r.originCountry}</span>
          )}
        />
        <Column
          header="Renk / Beden"
          body={(r: ExportOrderItemDto) => (
            <span className="text-xs text-slate-600">
              {[r.color, r.size].filter(Boolean).join(" / ") || "-"}
            </span>
          )}
        />
        <Column
          header="Miktar"
          align="right"
          body={(r: ExportOrderItemDto) => (
            <span className="tabular-nums">
              {formatNumber(r.quantity)} {r.unit}
            </span>
          )}
        />
        <Column
          header="Birim Fiyat"
          align="right"
          body={(r: ExportOrderItemDto) => (
            <span className="tabular-nums">
              {formatCurrency(r.unitPrice, order.currency)}
            </span>
          )}
        />
        <Column
          header="Birim Maliyet"
          align="right"
          body={(r: ExportOrderItemDto) => (
            <span className="text-slate-500 tabular-nums">
              {formatCurrency(r.unitCost, order.currency)}
            </span>
          )}
        />
        <Column
          header="Tutar"
          align="right"
          body={(r: ExportOrderItemDto) => (
            <span className="font-semibold tabular-nums">
              {formatCurrency(r.lineTotal, order.currency)}
            </span>
          )}
        />
        {canEdit ? (
          <Column
            header="İşlem"
            align="right"
            body={(r: ExportOrderItemDto) => (
              <div className="inline-flex gap-1">
                <Button
                  type="button"
                  icon="pi pi-pencil"
                  text
                  rounded
                  severity="secondary"
                  size="small"
                  onClick={() => openEdit(r)}
                />
                <Button
                  type="button"
                  icon="pi pi-trash"
                  text
                  rounded
                  severity="danger"
                  size="small"
                  onClick={() =>
                    confirmDialog({
                      header: "Kalem Sil",
                      message: `"${r.description}" kalemini silmek istiyor musunuz?`,
                      acceptLabel: "Sil",
                      rejectLabel: "Vazgeç",
                      acceptClassName: "p-button-danger",
                      accept: () => deleteMutation.mutate(r.id),
                    })
                  }
                />
              </div>
            )}
          />
        ) : null}
      </DataTable>

      <DetailDrawer
        visible={drawerOpen}
        onHide={() => setDrawerOpen(false)}
        title={editing ? "Kalemi Düzenle" : "Yeni Sipariş Kalemi"}
        onSave={handleSave}
        saving={saveMutation.isPending}
      >
        <div className="space-y-4">
          {canViewProducts ? (
            <FormField
              label="Ürün Kartı (Otomatik Doldur)"
              htmlFor="oi-product"
              hint="Seçildiğinde kod, açıklama, GTİP, menşe, birim ve fiyatlar doldurulur."
            >
              <Dropdown
                inputId="oi-product"
                value={form.exportProductId ?? null}
                options={productOptions}
                filter
                showClear
                onChange={(e) => {
                  const id = (e.value as string) ?? null;
                  const found = (productsLookupQuery.data ?? []).find(
                    (p) => p.id === id,
                  );
                  setForm((prev) => ({
                    ...prev,
                    exportProductId: id,
                    ...(found
                      ? {
                          productCode: found.productCode,
                          description: found.name,
                          hsCode: found.hsCode ?? prev.hsCode,
                          originCountry:
                            found.originCountry || prev.originCountry,
                          color: found.color ?? prev.color,
                          size: found.sizeOrWidth ?? prev.size,
                          unit: found.defaultUnit || prev.unit,
                          unitPrice: found.defaultUnitPrice,
                          unitCost: found.defaultUnitCost,
                        }
                      : {}),
                  }));
                }}
                placeholder="Ürün kartı seçin (opsiyonel)"
                className="w-full"
              />
            </FormField>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Ürün Kodu" htmlFor="oi-code">
              <InputText
                id="oi-code"
                value={form.productCode ?? ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, productCode: e.target.value }))
                }
                className="w-full"
              />
            </FormField>
            <FormField label="GTİP / HS Kodu" htmlFor="oi-hs">
              <InputText
                id="oi-hs"
                value={form.hsCode ?? ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, hsCode: e.target.value }))
                }
                placeholder="Örn: 6006.32.00.00.00"
                className="w-full"
              />
            </FormField>
          </div>

          <FormField
            label="Açıklama"
            htmlFor="oi-desc"
            required={!form.exportProductId}
            error={errors.description}
          >
            <InputText
              id="oi-desc"
              value={form.description ?? ""}
              onChange={(e) =>
                setForm((p) => ({ ...p, description: e.target.value }))
              }
              className="w-full"
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Menşe" htmlFor="oi-origin">
              <InputText
                id="oi-origin"
                value={form.originCountry ?? "Made in Turkey"}
                onChange={(e) =>
                  setForm((p) => ({ ...p, originCountry: e.target.value }))
                }
                className="w-full"
              />
            </FormField>
            <FormField label="Renk" htmlFor="oi-color">
              <InputText
                id="oi-color"
                value={form.color ?? ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, color: e.target.value }))
                }
                className="w-full"
              />
            </FormField>
            <FormField label="Beden / En" htmlFor="oi-size">
              <InputText
                id="oi-size"
                value={form.size ?? ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, size: e.target.value }))
                }
                className="w-full"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <FormField
              label="Miktar"
              htmlFor="oi-qty"
              required
              error={errors.quantity}
            >
              <InputNumber
                inputId="oi-qty"
                value={form.quantity}
                onValueChange={(e) =>
                  setForm((p) => ({ ...p, quantity: e.value ?? 0 }))
                }
                min={0.01}
                maxFractionDigits={2}
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </FormField>
            <FormField
              label="Birim"
              htmlFor="oi-unit"
              required={!form.exportProductId}
              error={errors.unit}
            >
              <InputText
                id="oi-unit"
                value={form.unit ?? ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, unit: e.target.value }))
                }
                placeholder="Adet, Metre, Kg"
                className="w-full"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <FormField
              label={`Birim Satış (${order.currency})`}
              htmlFor="oi-price"
              required
              error={errors.unitPrice}
            >
              <InputNumber
                inputId="oi-price"
                value={form.unitPrice}
                onValueChange={(e) =>
                  setForm((p) => ({ ...p, unitPrice: e.value ?? 0 }))
                }
                min={0}
                maxFractionDigits={4}
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </FormField>
            <FormField
              label={`Birim Maliyet (${order.currency})`}
              htmlFor="oi-cost"
              required
              error={errors.unitCost}
            >
              <InputNumber
                inputId="oi-cost"
                value={form.unitCost}
                onValueChange={(e) =>
                  setForm((p) => ({ ...p, unitCost: e.value ?? 0 }))
                }
                min={0}
                maxFractionDigits={4}
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </FormField>
          </div>
        </div>
      </DetailDrawer>
    </div>
  );
}

