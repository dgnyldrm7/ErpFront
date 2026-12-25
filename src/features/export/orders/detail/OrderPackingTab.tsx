"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Column } from "primereact/column";
import { confirmDialog } from "primereact/confirmdialog";
import { DataTable } from "primereact/datatable";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { FormField } from "@/components/shared/FormField";
import {
  createPackingItem,
  deletePackingItem,
  updatePackingItem,
} from "@/features/export/orders/api";
import { PACKAGE_TYPE_OPTIONS } from "@/lib/constants";
import { extractApiError, mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { formatNumber } from "@/lib/formatters";
import { packingItemSchema, validateWithZod } from "@/lib/zod";
import { showGlobalToast } from "@/app/providers";
import type {
  ExportOrderDetailDto,
  ExportPackingItemDto,
  UpsertExportPackingItemRequest,
} from "@/types/api";

const EMPTY_FORM: UpsertExportPackingItemRequest = {
  packageNumber: "",
  packageType: "Koli",
  productDescription: "",
  color: "",
  size: "",
  quantity: 1,
  unit: "Adet",
  netWeightKg: 0,
  grossWeightKg: 0,
  lengthCm: null,
  widthCm: null,
  heightCm: null,
  volumeCbm: null,
};

export function OrderPackingTab({
  order,
  canEdit,
}: {
  order: ExportOrderDetailDto;
  canEdit: boolean;
}) {
  const queryClient = useQueryClient();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<ExportPackingItemDto | null>(null);
  const [form, setForm] = useState<UpsertExportPackingItemRequest>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const invalidate = () => {
    void queryClient.invalidateQueries({
      queryKey: ["export", "orders", order.id],
    });
  };

  const saveMutation = useMutation({
    mutationFn: (payload: UpsertExportPackingItemRequest) =>
      editing
        ? updatePackingItem(order.id, editing.id, payload)
        : createPackingItem(order.id, payload),
    onSuccess: () => {
      setDrawerOpen(false);
      setEditing(null);
      invalidate();
      showGlobalToast({
        severity: "success",
        summary: "Kaydedildi",
        detail: editing ? "Çeki listesi satırı güncellendi." : "Koli satırı eklendi.",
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
    mutationFn: (id: string) => deletePackingItem(order.id, id),
    onSuccess: () => {
      invalidate();
      showGlobalToast({
        severity: "success",
        summary: "Silindi",
        detail: "Çeki listesi satırı silindi.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      packageNumber: `PKG-${String(order.packingItems.length + 1).padStart(3, "0")}`,
    });
    setErrors({});
    setDrawerOpen(true);
  };

  const openEdit = (item: ExportPackingItemDto) => {
    setEditing(item);
    setForm({
      packageNumber: item.packageNumber,
      packageType: item.packageType,
      productDescription: item.productDescription,
      color: item.color ?? "",
      size: item.size ?? "",
      quantity: item.quantity,
      unit: item.unit,
      netWeightKg: item.netWeightKg,
      grossWeightKg: item.grossWeightKg,
      lengthCm: item.lengthCm,
      widthCm: item.widthCm,
      heightCm: item.heightCm,
      volumeCbm: item.volumeCbm,
    });
    setErrors({});
    setDrawerOpen(true);
  };

  const previewCbm =
    form.lengthCm && form.widthCm && form.heightCm
      ? (form.lengthCm * form.widthCm * form.heightCm) / 1_000_000
      : null;

  const handleSave = () => {
    const validation = validateWithZod(packingItemSchema, form);
    if (!validation.success) {
      setErrors(validation.fieldErrors);
      return;
    }
    setErrors({});
    saveMutation.mutate({
      ...validation.data,
      color: validation.data.color || null,
      size: validation.data.size || null,
      lengthCm: validation.data.lengthCm || null,
      widthCm: validation.data.widthCm || null,
      heightCm: validation.data.heightCm || null,
      volumeCbm: validation.data.volumeCbm || null,
    });
  };

  const totalNet = order.packingItems.reduce((a, b) => a + b.netWeightKg, 0);
  const totalGross = order.packingItems.reduce((a, b) => a + b.grossWeightKg, 0);
  const totalCbm = order.packingItems.reduce((a, b) => a + b.volumeCbm, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-3 text-xs text-slate-600">
          <span>
            Paket: <strong className="text-slate-900">{order.packingItems.length}</strong>
          </span>
          <span>
            Net: <strong className="text-slate-900 tabular-nums">{formatNumber(totalNet)} kg</strong>
          </span>
          <span>
            Brüt: <strong className="text-slate-900 tabular-nums">{formatNumber(totalGross)} kg</strong>
          </span>
          <span>
            Toplam Hacim: <strong className="text-slate-900 tabular-nums">{formatNumber(totalCbm, 4)} CBM</strong>
          </span>
        </div>
        {canEdit ? (
          <Button
            type="button"
            label="Paket Ekle"
            icon="pi pi-plus"
            size="small"
            onClick={openCreate}
          />
        ) : null}
      </div>

      <DataTable
        value={order.packingItems}
        dataKey="id"
        size="small"
        stripedRows
        emptyMessage="Henüz çeki listesi satırı eklenmemiş."
        scrollable
        className="erp-datatable rounded-lg border border-slate-200 overflow-hidden"
      >
        <Column field="packageNumber" header="Paket No" />
        <Column field="packageType" header="Tip" />
        <Column field="productDescription" header="Ürün" style={{ minWidth: "12rem" }} />
        <Column
          header="Miktar"
          align="right"
          body={(r: ExportPackingItemDto) => (
            <span className="tabular-nums">
              {formatNumber(r.quantity)} {r.unit}
            </span>
          )}
        />
        <Column
          header="Net (kg)"
          align="right"
          body={(r: ExportPackingItemDto) => (
            <span className="tabular-nums">{formatNumber(r.netWeightKg)}</span>
          )}
        />
        <Column
          header="Brüt (kg)"
          align="right"
          body={(r: ExportPackingItemDto) => (
            <span className="tabular-nums">{formatNumber(r.grossWeightKg)}</span>
          )}
        />
        <Column
          header="Ebat (cm)"
          body={(r: ExportPackingItemDto) =>
            r.lengthCm && r.widthCm && r.heightCm ? (
              <span className="text-xs tabular-nums">
                {r.lengthCm}×{r.widthCm}×{r.heightCm}
              </span>
            ) : (
              "-"
            )
          }
        />
        <Column
          header="CBM"
          align="right"
          body={(r: ExportPackingItemDto) => (
            <span className="font-medium tabular-nums">
              {formatNumber(r.volumeCbm, 4)}
            </span>
          )}
        />
        {canEdit ? (
          <Column
            header="İşlem"
            align="right"
            body={(r: ExportPackingItemDto) => (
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
                      header: "Paket Satırını Sil",
                      message: `${r.packageNumber} satırını silmek istiyor musunuz?`,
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
        title={editing ? "Paket Satırını Düzenle" : "Yeni Paket Satırı"}
        onSave={handleSave}
        saving={saveMutation.isPending}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <FormField
              label="Paket / Koli No"
              htmlFor="pk-no"
              required
              error={errors.packageNumber}
            >
              <InputText
                id="pk-no"
                value={form.packageNumber}
                onChange={(e) =>
                  setForm((p) => ({ ...p, packageNumber: e.target.value }))
                }
                className="w-full"
              />
            </FormField>
            <FormField label="Paket Tipi" htmlFor="pk-type" required>
              <Dropdown
                inputId="pk-type"
                value={form.packageType}
                options={PACKAGE_TYPE_OPTIONS}
                editable
                onChange={(e) =>
                  setForm((p) => ({ ...p, packageType: String(e.value ?? "Koli") }))
                }
                className="w-full"
              />
            </FormField>
          </div>

          <FormField
            label="Ürün Açıklaması"
            htmlFor="pk-desc"
            required
            error={errors.productDescription}
          >
            <InputText
              id="pk-desc"
              value={form.productDescription}
              onChange={(e) =>
                setForm((p) => ({ ...p, productDescription: e.target.value }))
              }
              className="w-full"
            />
          </FormField>

          <div className="grid grid-cols-2 gap-4">
            <FormField label="Renk" htmlFor="pk-color">
              <InputText
                id="pk-color"
                value={form.color ?? ""}
                onChange={(e) => setForm((p) => ({ ...p, color: e.target.value }))}
                className="w-full"
              />
            </FormField>
            <FormField label="Beden / En" htmlFor="pk-size">
              <InputText
                id="pk-size"
                value={form.size ?? ""}
                onChange={(e) => setForm((p) => ({ ...p, size: e.target.value }))}
                className="w-full"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <FormField
              label="Miktar"
              htmlFor="pk-qty"
              required
              error={errors.quantity}
            >
              <InputNumber
                inputId="pk-qty"
                value={form.quantity}
                onValueChange={(e) =>
                  setForm((p) => ({ ...p, quantity: e.value ?? 0 }))
                }
                min={0.01}
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </FormField>
            <FormField
              label="Birim"
              htmlFor="pk-unit"
              required
              error={errors.unit}
            >
              <InputText
                id="pk-unit"
                value={form.unit}
                onChange={(e) => setForm((p) => ({ ...p, unit: e.target.value }))}
                className="w-full"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <FormField
              label="Net Ağırlık (kg)"
              htmlFor="pk-net"
              required
              error={errors.netWeightKg}
            >
              <InputNumber
                inputId="pk-net"
                value={form.netWeightKg}
                onValueChange={(e) =>
                  setForm((p) => ({ ...p, netWeightKg: e.value ?? 0 }))
                }
                min={0}
                maxFractionDigits={3}
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </FormField>
            <FormField
              label="Brüt Ağırlık (kg)"
              htmlFor="pk-gross"
              required
              error={errors.grossWeightKg}
            >
              <InputNumber
                inputId="pk-gross"
                value={form.grossWeightKg}
                onValueChange={(e) =>
                  setForm((p) => ({ ...p, grossWeightKg: e.value ?? 0 }))
                }
                min={0}
                maxFractionDigits={3}
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </FormField>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-3">
            <p className="m-0 text-xs font-semibold text-slate-700">
              Ebatlar (cm) — CBM Otomatik Hesaplama
            </p>
            <div className="grid grid-cols-3 gap-2">
              <InputNumber
                value={form.lengthCm ?? null}
                onValueChange={(e) =>
                  setForm((p) => ({ ...p, lengthCm: e.value ?? null }))
                }
                placeholder="Boy (cm)"
                min={0}
                inputClassName="w-full tabular-nums"
              />
              <InputNumber
                value={form.widthCm ?? null}
                onValueChange={(e) =>
                  setForm((p) => ({ ...p, widthCm: e.value ?? null }))
                }
                placeholder="En (cm)"
                min={0}
                inputClassName="w-full tabular-nums"
              />
              <InputNumber
                value={form.heightCm ?? null}
                onValueChange={(e) =>
                  setForm((p) => ({ ...p, heightCm: e.value ?? null }))
                }
                placeholder="Yükseklik (cm)"
                min={0}
                inputClassName="w-full tabular-nums"
              />
            </div>
            <FormField
              label="Hacim (CBM)"
              htmlFor="pk-cbm"
              hint={
                previewCbm !== null
                  ? `Hesaplanan CBM: ${formatNumber(previewCbm, 4)} (boş bırakılırsa backend otomatik hesaplar)`
                  : "Boş veya 0 bırakılırsa L×W×H / 1.000.000 uygulanır."
              }
            >
              <InputNumber
                inputId="pk-cbm"
                value={form.volumeCbm ?? null}
                onValueChange={(e) =>
                  setForm((p) => ({ ...p, volumeCbm: e.value ?? null }))
                }
                min={0}
                maxFractionDigits={4}
                placeholder={previewCbm !== null ? String(previewCbm.toFixed(4)) : "Otomatik"}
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

