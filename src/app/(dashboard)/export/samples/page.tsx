"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { confirmDialog } from "primereact/confirmdialog";
import { Dialog } from "primereact/dialog";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { Tag } from "primereact/tag";
import { PermissionGate } from "@/components/auth/PermissionGate";
import { useSmoothNavigate } from "@/components/layout/NavigationProgress";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { ErpDataTable } from "@/components/shared/ErpDataTable";
import type { ErpColumnDef } from "@/components/shared/ErpDataTable";
import { FormErrorSummary } from "@/components/shared/FormErrorSummary";
import { FormField } from "@/components/shared/FormField";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { useAuth } from "@/features/auth/AuthContext";
import { getCustomers } from "@/features/export/customers/api";
import { getProductsLookup } from "@/features/export/products/api";
import {
  convertSampleToOrder,
  createSample,
  deleteSample,
  getSamples,
  updateSample,
  updateSampleStatus,
} from "@/features/export/samples/api";
import {
  CURRENCY_OPTIONS,
  INCOTERM_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
  PERMISSIONS,
  SAMPLE_STATUS_META,
  SAMPLE_STATUS_OPTIONS,
} from "@/lib/constants";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { formatDate, formatNumber, fromApiDate, toApiDate } from "@/lib/formatters";
import {
  convertSampleSchema,
  exportSampleSchema,
  updateSampleSchema,
  validateWithZod,
} from "@/lib/zod";
import { showGlobalToast } from "@/app/providers";
import type {
  ConvertSampleToOrderRequest,
  CreateExportSampleRequest,
  CurrencyType,
  ExportSampleDto,
  IncotermType,
  PaymentMethodType,
  SampleStatus,
} from "@/types/api";

const EMPTY_FORM: CreateExportSampleRequest = {
  customerId: "",
  exportProductId: null,
  productDescription: "",
  fabricOrMaterial: "",
  color: "",
  size: "",
  quantity: 1,
  unit: "Adet",
  courierCompany: "",
  trackingNumber: "",
  sentDate: null,
  status: "Preparing",
  notes: "",
};

function SamplesContent() {
  const navigate = useSmoothNavigate();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.ExportSamplesManage);
  const canConvert = canManage && can(PERMISSIONS.ExportOrdersCreate);
  const canViewProducts = can(PERMISSIONS.ExportProductsView);

  const [page, setPage] = useState(0);
  const [rows, setRows] = useState(20);
  const [search, setSearch] = useState("");
  const [customerFilter, setCustomerFilter] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<SampleStatus | null>(null);

  // Create / Edit drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<ExportSampleDto | null>(null);
  const [form, setForm] = useState<CreateExportSampleRequest>(EMPTY_FORM);
  const [sentDateObj, setSentDateObj] = useState<Date | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Quick status dialog
  const [statusTarget, setStatusTarget] = useState<ExportSampleDto | null>(null);
  const [nextStatus, setNextStatus] = useState<SampleStatus>("Sent");
  const [statusNotes, setStatusNotes] = useState("");

  // Convert dialog
  const [convertTarget, setConvertTarget] = useState<ExportSampleDto | null>(
    null,
  );
  const [convertForm, setConvertForm] = useState<ConvertSampleToOrderRequest>({
    currency: "USD",
    incoterm: "FOB",
    paymentMethod: "Advance",
    unitPrice: 0,
    unitCost: 0,
    quantity: 1,
    hsCode: "",
    deliveryDeadline: null,
    notes: "",
  });
  const [convertDeadline, setConvertDeadline] = useState<Date | null>(null);
  const [convertErrors, setConvertErrors] = useState<Record<string, string>>(
    {},
  );

  const customersQuery = useQuery({
    queryKey: ["export", "customers", "dropdown"],
    queryFn: () => getCustomers({ pageNumber: 1, pageSize: 200 }),
  });

  const productsLookupQuery = useQuery({
    queryKey: ["export", "products", "lookup"],
    queryFn: () => getProductsLookup({ onlyActive: true }),
    enabled: drawerOpen && canViewProducts,
  });

  const productOptions = (productsLookupQuery.data ?? []).map((p) => ({
    label: `${p.productCode} — ${p.name}`,
    value: p.id,
  }));

  const samplesQuery = useQuery({
    queryKey: [
      "export",
      "samples",
      { page, rows, search, customerFilter, statusFilter },
    ],
    queryFn: () =>
      getSamples({
        pageNumber: page + 1,
        pageSize: rows,
        search: search.trim() || undefined,
        customerId: customerFilter ?? undefined,
        status: statusFilter ?? undefined,
      }),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["export", "samples"] });
    void queryClient.invalidateQueries({ queryKey: ["export", "dashboard"] });
  };

  const saveMutation = useMutation({
    mutationFn: (payload: CreateExportSampleRequest) => {
      if (editing) {
        const { customerId: _omit, ...updatePayload } = payload;
        void _omit;
        return updateSample(editing.id, updatePayload);
      }
      return createSample(payload);
    },
    onSuccess: () => {
      setDrawerOpen(false);
      setEditing(null);
      invalidate();
      showGlobalToast({
        severity: "success",
        summary: "Kaydedildi",
        detail: editing ? "Numune güncellendi." : "Yeni numune eklendi.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const statusMutation = useMutation({
    mutationFn: () =>
      updateSampleStatus(statusTarget!.id, {
        status: nextStatus,
        notes: statusNotes.trim() || null,
      }),
    onSuccess: () => {
      setStatusTarget(null);
      invalidate();
      showGlobalToast({
        severity: "success",
        summary: "Durum Güncellendi",
        detail: "Numune durumu kaydedildi.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const convertMutation = useMutation({
    mutationFn: (payload: ConvertSampleToOrderRequest) =>
      convertSampleToOrder(convertTarget!.id, payload),
    onSuccess: (order) => {
      setConvertTarget(null);
      invalidate();
      void queryClient.invalidateQueries({ queryKey: ["export", "orders"] });
      void queryClient.invalidateQueries({ queryKey: ["export", "kanban"] });
      showGlobalToast({
        severity: "success",
        summary: "Siparişe Dönüştürüldü",
        detail: `${order.orderNumber} oluşturuldu.`,
        life: 3500,
      });
      navigate(`/export/orders/${order.id}`, order.orderNumber);
    },
    onError: (err) => showApiErrorToast(err, "Dönüştürme Başarısız"),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteSample,
    onSuccess: () => {
      invalidate();
      showGlobalToast({
        severity: "success",
        summary: "Silindi",
        detail: "Numune silindi.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const handleSave = () => {
    const payload = {
      ...form,
      sentDate: toApiDate(sentDateObj),
    };
    const schema = editing ? updateSampleSchema : exportSampleSchema;
    const val = validateWithZod(schema, payload);
    if (!val.success) {
      setErrors(val.fieldErrors);
      return;
    }
    setErrors({});
    saveMutation.mutate({
      ...payload,
      exportProductId: payload.exportProductId || null,
      productDescription: payload.productDescription?.trim() || null,
      fabricOrMaterial: payload.fabricOrMaterial || null,
      color: payload.color || null,
      size: payload.size || null,
      unit: payload.unit?.trim() || null,
      courierCompany: payload.courierCompany || null,
      trackingNumber: payload.trackingNumber || null,
      notes: payload.notes || null,
    });
  };

  const handleConvert = () => {
    const payload: ConvertSampleToOrderRequest = {
      ...convertForm,
      hsCode: convertForm.hsCode?.trim() || null,
      deliveryDeadline: toApiDate(convertDeadline),
      notes: convertForm.notes?.trim() || null,
    };
    const val = validateWithZod(convertSampleSchema, payload);
    if (!val.success) {
      setConvertErrors(val.fieldErrors);
      return;
    }
    setConvertErrors({});
    convertMutation.mutate(payload);
  };

  const customerOptions = (customersQuery.data?.items ?? []).map((c) => ({
    label: `${c.companyName} (${c.countryCode})`,
    value: c.id,
  }));

  const columns = useMemo<ErpColumnDef<ExportSampleDto>[]>(
    () => [
      {
        field: "sampleCode",
        header: "Numune Kodu",
        width: "8.5rem",
        sortable: false,
        body: (r) => (
          <span className="font-mono text-xs font-semibold text-blue-700">
            {r.sampleCode}
          </span>
        ),
      },
      {
        field: "customerName",
        header: "Müşteri",
        width: "12rem",
        sortable: false,
      },
      {
        field: "productDescription",
        header: "Ürün / Kumaş",
        width: "14rem",
        sortable: false,
        body: (r) => (
          <div>
            <span className="font-medium text-slate-800">
              {r.productDescription}
            </span>
            {(r.fabricOrMaterial || r.color) && (
              <span className="block text-[11px] text-slate-400">
                {[r.fabricOrMaterial, r.color, r.size]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            )}
          </div>
        ),
      },
      {
        field: "quantity",
        header: "Miktar",
        align: "right",
        width: "7rem",
        sortable: false,
        body: (r) => (
          <span className="tabular-nums">
            {formatNumber(r.quantity)} {r.unit}
          </span>
        ),
      },
      {
        field: "sentDate",
        header: "Gönderim",
        width: "8rem",
        sortable: false,
        body: (r) => (
          <div className="text-xs">
            <div>{formatDate(r.sentDate)}</div>
            {r.courierCompany ? (
              <div className="text-[10px] text-slate-400">
                {r.courierCompany}
              </div>
            ) : null}
          </div>
        ),
      },
      {
        field: "status",
        header: "Durum",
        width: "9.5rem",
        sortable: false,
        body: (r) => {
          const meta = SAMPLE_STATUS_META[r.status];
          return (
            <div className="flex flex-col items-start gap-1">
              <Tag value={meta.label} severity={meta.severity} />
              {r.convertedOrderId ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(
                      `/export/orders/${r.convertedOrderId}`,
                      "Sipariş Detayı",
                    );
                  }}
                  className="cursor-pointer border-0 bg-transparent p-0 text-[10px] font-semibold text-blue-600 hover:underline"
                >
                  Siparişe Git →
                </button>
              ) : null}
            </div>
          );
        },
      },
    ],
    [navigate],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="m-0 text-xl font-semibold tracking-tight text-slate-900">
            Numuneler
          </h1>
          <p className="m-0 mt-1 text-sm text-slate-500">
            Numune hazırlık, kargo takibi ve tek tıkla ihracat siparişine
            dönüştürme.
          </p>
        </div>
        {canManage ? (
          <Button
            type="button"
            label="Yeni Numune"
            icon="pi pi-plus"
            size="small"
            onClick={() => {
              setEditing(null);
              setForm({ ...EMPTY_FORM });
              setSentDateObj(null);
              setErrors({});
              setDrawerOpen(true);
            }}
          />
        ) : null}
      </div>

      {samplesQuery.isError && !samplesQuery.data ? (
        <QueryErrorState
          error={samplesQuery.error}
          entityName="Numune Listesi"
          onRetry={() => void samplesQuery.refetch()}
          retrying={samplesQuery.isFetching}
        />
      ) : (
        <ErpDataTable<ExportSampleDto>
        data={samplesQuery.data?.items ?? []}
        columns={columns}
        dataKey="id"
        loading={samplesQuery.isLoading || samplesQuery.isFetching}
        lazy
        totalRecords={samplesQuery.data?.totalCount ?? 0}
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
        searchPlaceholder="Numune kodu, ürün veya takip no ara..."
        exportFilename="ihracat-numuneleri"
        hasExternalFilters={Boolean(customerFilter || statusFilter)}
        onClearFilters={() => {
          setCustomerFilter(null);
          setStatusFilter(null);
          setPage(0);
        }}
        filterBar={
          <>
            <Dropdown
              value={customerFilter}
              options={customerOptions}
              filter
              showClear
              placeholder="Müşteri"
              onChange={(e) => {
                setCustomerFilter((e.value as string) ?? null);
                setPage(0);
              }}
              className="w-52"
            />
            <Dropdown
              value={statusFilter}
              options={SAMPLE_STATUS_OPTIONS}
              showClear
              placeholder="Durum"
              onChange={(e) => {
                setStatusFilter((e.value as SampleStatus) ?? null);
                setPage(0);
              }}
              className="w-44"
            />
          </>
        }
        rowActions={(r) => (
          <>
            {canConvert && !r.convertedOrderId ? (
              <Button
                type="button"
                icon="pi pi-arrow-right-arrow-left"
                text
                rounded
                severity="success"
                size="small"
                tooltip="Siparişe Dönüştür"
                tooltipOptions={{ position: "top" }}
                onClick={() => {
                  setConvertTarget(r);
                  setConvertForm({
                    currency: "USD",
                    incoterm: "FOB",
                    paymentMethod: "Advance",
                    unitPrice: 0,
                    unitCost: 0,
                    quantity: r.quantity,
                    hsCode: "",
                    deliveryDeadline: null,
                    notes: "",
                  });
                  setConvertDeadline(null);
                  setConvertErrors({});
                }}
              />
            ) : null}
            {canManage ? (
              <>
                <Button
                  type="button"
                  icon="pi pi-flag"
                  text
                  rounded
                  severity="info"
                  size="small"
                  tooltip="Durum Değiştir"
                  tooltipOptions={{ position: "top" }}
                  onClick={() => {
                    setStatusTarget(r);
                    setNextStatus(r.status);
                    setStatusNotes(r.notes ?? "");
                  }}
                />
                <Button
                  type="button"
                  icon="pi pi-pencil"
                  text
                  rounded
                  severity="secondary"
                  size="small"
                  onClick={() => {
                    setEditing(r);
                    setForm({
                      customerId: r.customerId,
                      exportProductId: r.exportProductId,
                      productDescription: r.productDescription,
                      fabricOrMaterial: r.fabricOrMaterial ?? "",
                      color: r.color ?? "",
                      size: r.size ?? "",
                      quantity: r.quantity,
                      unit: r.unit,
                      courierCompany: r.courierCompany ?? "",
                      trackingNumber: r.trackingNumber ?? "",
                      sentDate: r.sentDate,
                      status: r.status,
                      notes: r.notes ?? "",
                    });
                    setSentDateObj(fromApiDate(r.sentDate));
                    setErrors({});
                    setDrawerOpen(true);
                  }}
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
                      header: "Numune Sil",
                      message: `${r.sampleCode} numunesini silmek istediğinize emin misiniz?`,
                      acceptLabel: "Sil",
                      rejectLabel: "Vazgeç",
                      acceptClassName: "p-button-danger",
                      accept: () => deleteMutation.mutate(r.id),
                    })
                  }
                />
              </>
            ) : null}
          </>
        )}
      />
      )}

      {/* Numune Create/Edit Drawer */}
      <DetailDrawer
        visible={drawerOpen}
        onHide={() => setDrawerOpen(false)}
        title={editing ? `${editing.sampleCode} Düzenle` : "Yeni Numune"}
        onSave={handleSave}
        saving={saveMutation.isPending}
      >
        <div className="space-y-4">
          <FormErrorSummary errors={errors} />
          {!editing ? (
            <FormField
              label="Müşteri"
              htmlFor="sp-cust"
              required
              error={errors.customerId}
            >
              <Dropdown
                inputId="sp-cust"
                value={form.customerId}
                options={customerOptions}
                filter
                onChange={(e) =>
                  setForm((p) => ({ ...p, customerId: String(e.value ?? "") }))
                }
                placeholder="Müşteri seçiniz"
                className="w-full"
              />
            </FormField>
          ) : null}

          {canViewProducts ? (
            <FormField
              label="Ürün Kartı (Otomatik Doldur)"
              htmlFor="sp-product"
              hint="Seçildiğinde açıklama, kumaş, renk, ebat ve birim otomatik doldurulur."
            >
              <Dropdown
                inputId="sp-product"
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
                          productDescription: found.name,
                          fabricOrMaterial:
                            found.fabricOrMaterial ?? prev.fabricOrMaterial,
                          color: found.color ?? prev.color,
                          size: found.sizeOrWidth ?? prev.size,
                          unit: found.defaultUnit || prev.unit,
                        }
                      : {}),
                  }));
                }}
                placeholder="Ürün kartı seçin (opsiyonel)"
                className="w-full"
              />
            </FormField>
          ) : null}

          <FormField
            label="Ürün Açıklaması"
            htmlFor="sp-desc"
            required={!form.exportProductId}
            error={errors.productDescription}
          >
            <InputText
              id="sp-desc"
              value={form.productDescription ?? ""}
              onChange={(e) =>
                setForm((p) => ({ ...p, productDescription: e.target.value }))
              }
              className="w-full"
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Kumaş / Materyal" htmlFor="sp-mat">
              <InputText
                id="sp-mat"
                value={form.fabricOrMaterial ?? ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, fabricOrMaterial: e.target.value }))
                }
                className="w-full"
              />
            </FormField>
            <FormField label="Renk" htmlFor="sp-color">
              <InputText
                id="sp-color"
                value={form.color ?? ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, color: e.target.value }))
                }
                className="w-full"
              />
            </FormField>
            <FormField label="Beden / Ebat" htmlFor="sp-size">
              <InputText
                id="sp-size"
                value={form.size ?? ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, size: e.target.value }))
                }
                className="w-full"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <FormField
              label="Miktar"
              htmlFor="sp-qty"
              required
              error={errors.quantity}
            >
              <InputNumber
                inputId="sp-qty"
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
              htmlFor="sp-unit"
              required={!form.exportProductId}
              error={errors.unit}
            >
              <InputText
                id="sp-unit"
                value={form.unit ?? ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, unit: e.target.value }))
                }
                className="w-full"
              />
            </FormField>
            <FormField label="Durum" htmlFor="sp-st">
              <Dropdown
                inputId="sp-st"
                value={form.status}
                options={SAMPLE_STATUS_OPTIONS}
                onChange={(e) =>
                  setForm((p) => ({ ...p, status: e.value as SampleStatus }))
                }
                className="w-full"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Kargo Firması" htmlFor="sp-cour">
              <InputText
                id="sp-cour"
                value={form.courierCompany ?? ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, courierCompany: e.target.value }))
                }
                placeholder="DHL, FedEx..."
                className="w-full"
              />
            </FormField>
            <FormField label="Takip No" htmlFor="sp-trk">
              <InputText
                id="sp-trk"
                value={form.trackingNumber ?? ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, trackingNumber: e.target.value }))
                }
                className="w-full"
              />
            </FormField>
            <FormField label="Gönderim Tarihi" htmlFor="sp-date">
              <Calendar
                inputId="sp-date"
                value={sentDateObj}
                onChange={(e) => setSentDateObj((e.value as Date) ?? null)}
                dateFormat="dd.mm.yy"
                showButtonBar
                className="w-full"
              />
            </FormField>
          </div>

          <FormField label="Notlar" htmlFor="sp-notes">
            <InputTextarea
              id="sp-notes"
              value={form.notes ?? ""}
              onChange={(e) =>
                setForm((p) => ({ ...p, notes: e.target.value }))
              }
              rows={2}
              autoResize
              className="w-full"
            />
          </FormField>
        </div>
      </DetailDrawer>

      {/* Durum Güncelleme Dialog */}
      <Dialog
        header={
          statusTarget ? `${statusTarget.sampleCode} — Durum Güncelle` : "Durum"
        }
        visible={Boolean(statusTarget)}
        onHide={() => setStatusTarget(null)}
        draggable={false}
        className="w-[92vw] max-w-md"
      >
        <div className="space-y-4 pt-1">
          <FormField label="Yeni Durum" htmlFor="ss-st">
            <Dropdown
              inputId="ss-st"
              value={nextStatus}
              options={SAMPLE_STATUS_OPTIONS}
              onChange={(e) => setNextStatus(e.value as SampleStatus)}
              className="w-full"
            />
          </FormField>
          <FormField label="Not" htmlFor="ss-note">
            <InputTextarea
              id="ss-note"
              value={statusNotes}
              onChange={(e) => setStatusNotes(e.target.value)}
              rows={3}
              autoResize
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
              onClick={() => setStatusTarget(null)}
            />
            <Button
              type="button"
              label="Güncelle"
              icon="pi pi-check"
              size="small"
              loading={statusMutation.isPending}
              onClick={() => statusMutation.mutate()}
            />
          </div>
        </div>
      </Dialog>

      {/* Siparişe Dönüştür Dialog */}
      <Dialog
        header={
          convertTarget
            ? `${convertTarget.sampleCode} → Siparişe Dönüştür`
            : "Siparişe Dönüştür"
        }
        visible={Boolean(convertTarget)}
        onHide={() => setConvertTarget(null)}
        draggable={false}
        className="w-[92vw] max-w-lg"
      >
        <div className="space-y-4 pt-1">
          <div className="grid grid-cols-3 gap-3">
            <FormField label="Para Birimi" htmlFor="cv-cur">
              <Dropdown
                inputId="cv-cur"
                value={convertForm.currency}
                options={CURRENCY_OPTIONS}
                onChange={(e) =>
                  setConvertForm((p) => ({
                    ...p,
                    currency: e.value as CurrencyType,
                  }))
                }
                className="w-full"
              />
            </FormField>
            <FormField label="Incoterm" htmlFor="cv-inc">
              <Dropdown
                inputId="cv-inc"
                value={convertForm.incoterm}
                options={INCOTERM_OPTIONS}
                onChange={(e) =>
                  setConvertForm((p) => ({
                    ...p,
                    incoterm: e.value as IncotermType,
                  }))
                }
                className="w-full"
              />
            </FormField>
            <FormField label="Ödeme Şekli" htmlFor="cv-pm">
              <Dropdown
                inputId="cv-pm"
                value={convertForm.paymentMethod}
                options={PAYMENT_METHOD_OPTIONS}
                onChange={(e) =>
                  setConvertForm((p) => ({
                    ...p,
                    paymentMethod: e.value as PaymentMethodType,
                  }))
                }
                className="w-full"
              />
            </FormField>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <FormField
              label="Miktar"
              htmlFor="cv-qty"
              required
              error={convertErrors.quantity}
            >
              <InputNumber
                inputId="cv-qty"
                value={convertForm.quantity}
                onValueChange={(e) =>
                  setConvertForm((p) => ({ ...p, quantity: e.value ?? 0 }))
                }
                min={0.01}
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </FormField>
            <FormField
              label="Birim Satış"
              htmlFor="cv-price"
              required
              error={convertErrors.unitPrice}
            >
              <InputNumber
                inputId="cv-price"
                value={convertForm.unitPrice}
                onValueChange={(e) =>
                  setConvertForm((p) => ({ ...p, unitPrice: e.value ?? 0 }))
                }
                min={0}
                maxFractionDigits={4}
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </FormField>
            <FormField label="Birim Maliyet" htmlFor="cv-cost">
              <InputNumber
                inputId="cv-cost"
                value={convertForm.unitCost}
                onValueChange={(e) =>
                  setConvertForm((p) => ({ ...p, unitCost: e.value ?? 0 }))
                }
                min={0}
                maxFractionDigits={4}
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="GTİP / HS Kodu" htmlFor="cv-hs">
              <InputText
                id="cv-hs"
                value={convertForm.hsCode ?? ""}
                onChange={(e) =>
                  setConvertForm((p) => ({ ...p, hsCode: e.target.value }))
                }
                className="w-full"
              />
            </FormField>
            <FormField label="Termin Tarihi" htmlFor="cv-dl">
              <Calendar
                inputId="cv-dl"
                value={convertDeadline}
                onChange={(e) => setConvertDeadline((e.value as Date) ?? null)}
                dateFormat="dd.mm.yy"
                showButtonBar
                className="w-full"
              />
            </FormField>
          </div>
          <FormField label="Not" htmlFor="cv-note">
            <InputTextarea
              id="cv-note"
              value={convertForm.notes ?? ""}
              onChange={(e) =>
                setConvertForm((p) => ({ ...p, notes: e.target.value }))
              }
              rows={2}
              autoResize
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
              onClick={() => setConvertTarget(null)}
            />
            <Button
              type="button"
              label="Sipariş Oluştur"
              icon="pi pi-check"
              size="small"
              loading={convertMutation.isPending}
              onClick={handleConvert}
            />
          </div>
        </div>
      </Dialog>
    </div>
  );
}

export default function SamplesPage() {
  return (
    <PermissionGate permission={PERMISSIONS.ExportSamplesView} pageLevel>
      <SamplesContent />
    </PermissionGate>
  );
}

