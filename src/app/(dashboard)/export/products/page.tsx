"use client";

import { useEffect, useMemo, useState } from "react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Checkbox } from "primereact/checkbox";
import { confirmDialog } from "primereact/confirmdialog";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { Tag } from "primereact/tag";
import { PermissionGate } from "@/components/auth/PermissionGate";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { ErpDataTable } from "@/components/shared/ErpDataTable";
import type { ErpColumnDef } from "@/components/shared/ErpDataTable";
import { FormErrorSummary } from "@/components/shared/FormErrorSummary";
import { FormField } from "@/components/shared/FormField";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { useAuth } from "@/features/auth/AuthContext";
import {
  createProduct,
  deleteProduct,
  getProducts,
  toggleProductStatus,
  updateProduct,
} from "@/features/export/products/api";
import { CURRENCY_OPTIONS, PERMISSIONS } from "@/lib/constants";
import {
  ApiError,
  extractApiError,
  mapValidationErrors,
  showApiErrorToast,
} from "@/lib/errors";
import { formatCurrency, formatNumber } from "@/lib/formatters";
import {
  createExportProductSchema,
  updateExportProductSchema,
  validateWithZod,
} from "@/lib/zod";
import { showGlobalToast } from "@/app/providers";
import type {
  CreateExportProductRequest,
  CurrencyType,
  ExportProductDto,
} from "@/types/api";

const EMPTY_FORM: CreateExportProductRequest = {
  productCode: "",
  name: "",
  description: "",
  category: "",
  hsCode: "",
  originCountry: "Made in Turkey",
  fabricOrMaterial: "",
  color: "",
  sizeOrWidth: "",
  defaultUnit: "Metre",
  defaultUnitPrice: 0,
  defaultUnitCost: 0,
  defaultCurrency: "EUR",
  unitNetWeightKg: null,
  defaultSupplierName: "",
  isActive: true,
  notes: "",
};

function ProductsContent() {
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.ExportProductsManage);

  const [page, setPage] = useState(0);
  const [rows, setRows] = useState(20);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [supplierFilter, setSupplierFilter] = useState("");
  const [hsCodeFilter, setHsCodeFilter] = useState("");
  const [isActiveFilter, setIsActiveFilter] = useState<boolean | null>(null);

  const [debouncedFilters, setDebouncedFilters] = useState({
    search: "",
    categoryFilter: "",
    supplierFilter: "",
    hsCodeFilter: "",
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedFilters({
        search: search.trim(),
        categoryFilter: categoryFilter.trim(),
        supplierFilter: supplierFilter.trim(),
        hsCodeFilter: hsCodeFilter.trim(),
      });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search, categoryFilter, supplierFilter, hsCodeFilter]);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<ExportProductDto | null>(null);
  const [form, setForm] = useState<CreateExportProductRequest>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const productsQuery = useQuery({
    queryKey: [
      "export",
      "products",
      {
        page,
        rows,
        search: debouncedFilters.search,
        categoryFilter: debouncedFilters.categoryFilter,
        supplierFilter: debouncedFilters.supplierFilter,
        hsCodeFilter: debouncedFilters.hsCodeFilter,
        isActiveFilter,
      },
    ],
    queryFn: ({ signal }) =>
      getProducts(
        {
          pageNumber: page + 1,
          pageSize: rows,
          search: debouncedFilters.search || undefined,
          category: debouncedFilters.categoryFilter || undefined,
          supplierName: debouncedFilters.supplierFilter || undefined,
          hsCode: debouncedFilters.hsCodeFilter || undefined,
          isActive: isActiveFilter ?? undefined,
        },
        signal,
      ),
    placeholderData: keepPreviousData,
    retry: (failureCount, error) => {
      if (
        error instanceof ApiError &&
        [400, 401, 403, 404].includes(error.status)
      ) {
        return false;
      }
      return failureCount < 2;
    },
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["export", "products"] });
  };

  const saveMutation = useMutation({
    mutationFn: (payload: CreateExportProductRequest) => {
      if (editing) {
        return updateProduct(editing.id, {
          ...payload,
          productCode: (payload.productCode ?? "").trim(),
          isActive: payload.isActive ?? true,
        });
      }
      return createProduct({
        ...payload,
        productCode: payload.productCode?.trim() || null,
      });
    },
    onSuccess: (saved) => {
      setDrawerOpen(false);
      setEditing(null);
      invalidate();
      showGlobalToast({
        severity: "success",
        summary: "Kaydedildi",
        detail: editing
          ? `${saved.productCode} ürün kartı güncellendi.`
          : `${saved.productCode} ürün kartı oluşturuldu.`,
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = extractApiError(err);
      const mapped = mapValidationErrors(apiErr);
      if (Object.keys(mapped).length > 0) setErrors(mapped);
      showApiErrorToast(
        err,
        apiErr.status === 409 ? "Ürün Kodu Çakışması" : "Ürün Kaydedilemedi",
      );
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: (payload: { id: string; isActive: boolean }) =>
      toggleProductStatus(payload.id, { isActive: payload.isActive }),
    onSuccess: (updated) => {
      invalidate();
      showGlobalToast({
        severity: "success",
        summary: "Durum Güncellendi",
        detail: `${updated.productCode} artık ${updated.isActive ? "aktif" : "pasif"}.`,
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteProduct,
    onSuccess: () => {
      invalidate();
      showGlobalToast({
        severity: "success",
        summary: "Silindi",
        detail: "Ürün kartı arşivlendi.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err, "Ürün Silinemedi"),
  });

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM });
    setErrors({});
    setDrawerOpen(true);
  };

  const openEdit = (p: ExportProductDto) => {
    setEditing(p);
    setForm({
      productCode: p.productCode,
      name: p.name,
      description: p.description ?? "",
      category: p.category ?? "",
      hsCode: p.hsCode ?? "",
      originCountry: p.originCountry || "Made in Turkey",
      fabricOrMaterial: p.fabricOrMaterial ?? "",
      color: p.color ?? "",
      sizeOrWidth: p.sizeOrWidth ?? "",
      defaultUnit: p.defaultUnit,
      defaultUnitPrice: p.defaultUnitPrice,
      defaultUnitCost: p.defaultUnitCost,
      defaultCurrency: p.defaultCurrency,
      unitNetWeightKg: p.unitNetWeightKg,
      defaultSupplierName: p.defaultSupplierName ?? "",
      isActive: p.isActive,
      notes: p.notes ?? "",
    });
    setErrors({});
    setDrawerOpen(true);
  };

  const handleSave = () => {
    const schema = editing
      ? updateExportProductSchema
      : createExportProductSchema;
    const validation = validateWithZod(schema, form);
    if (!validation.success) {
      setErrors(validation.fieldErrors);
      return;
    }
    setErrors({});
    saveMutation.mutate({
      ...form,
      productCode: form.productCode?.trim() || null,
      name: form.name.trim(),
      description: form.description?.trim() || null,
      category: form.category?.trim() || null,
      hsCode: form.hsCode?.trim() || null,
      originCountry: form.originCountry?.trim() || "Made in Turkey",
      fabricOrMaterial: form.fabricOrMaterial?.trim() || null,
      color: form.color?.trim() || null,
      sizeOrWidth: form.sizeOrWidth?.trim() || null,
      defaultUnit: form.defaultUnit.trim(),
      unitNetWeightKg: form.unitNetWeightKg ?? null,
      defaultSupplierName: form.defaultSupplierName?.trim() || null,
      notes: form.notes?.trim() || null,
    });
  };

  const hasExternalFilters = Boolean(
    categoryFilter || supplierFilter || hsCodeFilter || isActiveFilter !== null,
  );

  const columns = useMemo<ErpColumnDef<ExportProductDto>[]>(
    () => [
      {
        field: "productCode",
        header: "Ürün Kodu",
        width: "9.5rem",
        sortable: false,
        body: (r) => (
          <span className="font-mono text-xs font-semibold text-blue-700">
            {r.productCode}
          </span>
        ),
      },
      {
        field: "name",
        header: "Ürün / Kategori",
        width: "15rem",
        sortable: false,
        body: (r) => (
          <div>
            <span className="font-semibold text-slate-800">{r.name}</span>
            {(r.category || r.fabricOrMaterial) && (
              <span className="block text-[11px] text-slate-400">
                {[r.category, r.fabricOrMaterial].filter(Boolean).join(" · ")}
              </span>
            )}
          </div>
        ),
      },
      {
        field: "hsCode",
        header: "GTİP / HS",
        width: "8rem",
        sortable: false,
        body: (r) => (
          <span className="font-mono text-xs text-slate-700">
            {r.hsCode || "-"}
          </span>
        ),
      },
      {
        field: "color",
        header: "Renk / En",
        width: "9.5rem",
        sortable: false,
        body: (r) => (
          <span className="text-xs text-slate-600">
            {[r.color, r.sizeOrWidth].filter(Boolean).join(" / ") || "-"}
          </span>
        ),
      },
      {
        field: "defaultUnitPrice",
        header: "Satış / Maliyet",
        align: "right",
        width: "11rem",
        sortable: false,
        body: (r) => (
          <div className="flex flex-col items-end text-xs">
            <span className="font-semibold text-slate-900 tabular-nums">
              {formatCurrency(r.defaultUnitPrice, r.defaultCurrency)} /{" "}
              {r.defaultUnit}
            </span>
            <span className="text-[11px] text-slate-400 tabular-nums">
              Maliyet: {formatCurrency(r.defaultUnitCost, r.defaultCurrency)}
            </span>
          </div>
        ),
      },
      {
        field: "defaultSupplierName",
        header: "Tedarikçi",
        width: "8rem",
        sortable: false,
        body: (r) =>
          r.defaultSupplierName ? (
            <Tag value={r.defaultSupplierName} severity="secondary" />
          ) : (
            <span className="text-xs text-slate-400">-</span>
          ),
      },
      {
        field: "isActive",
        header: "Durum",
        width: "6.5rem",
        sortable: false,
        body: (r) => (
          <Tag
            value={r.isActive ? "Aktif" : "Pasif"}
            severity={r.isActive ? "success" : "secondary"}
          />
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
            Ürün Kataloğu &amp; Kartları
          </h1>
          <p className="m-0 mt-1 text-sm text-slate-500">
            İhracat ürün kartlarını yönetin; numune ve sipariş kalemlerinde
            otomatik doldurma için kullanın.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            label="Yenile"
            icon="pi pi-refresh"
            severity="secondary"
            outlined
            size="small"
            loading={productsQuery.isFetching}
            onClick={() => void productsQuery.refetch()}
          />
          {canManage ? (
            <Button
              type="button"
              label="Yeni Ürün Kartı"
              icon="pi pi-plus"
              size="small"
              onClick={openCreate}
            />
          ) : null}
        </div>
      </div>

      {productsQuery.isError && productsQuery.data ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          <span className="flex items-center gap-2">
            <i className="pi pi-exclamation-triangle text-amber-600" />
            Liste güncellenirken hata oluştu. Önceki veriler gösteriliyor.
          </span>
          <Button
            type="button"
            label="Tekrar Dene"
            icon="pi pi-refresh"
            severity="warning"
            size="small"
            outlined
            loading={productsQuery.isFetching}
            onClick={() => void productsQuery.refetch()}
          />
        </div>
      ) : null}

      {productsQuery.isError && !productsQuery.data ? (
        <QueryErrorState
          error={productsQuery.error}
          entityName="Ürün Kataloğu"
          onRetry={() => void productsQuery.refetch()}
          retrying={productsQuery.isFetching}
        />
      ) : (
        <ErpDataTable<ExportProductDto>
          data={productsQuery.data?.items ?? []}
          columns={columns}
          dataKey="id"
          loading={productsQuery.isLoading || productsQuery.isFetching}
          lazy
          totalRecords={productsQuery.data?.totalCount ?? 0}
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
          searchPlaceholder="Ürün kodu, ad, kumaş veya açıklama ara..."
          exportFilename="ihracat-urun-katalogu"
          hasExternalFilters={hasExternalFilters}
          onClearFilters={() => {
            setCategoryFilter("");
            setSupplierFilter("");
            setHsCodeFilter("");
            setIsActiveFilter(null);
            setPage(0);
          }}
          filterBar={
            <>
              <InputText
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(0);
                }}
                placeholder="Kategori"
                className="w-40"
              />
              <InputText
                value={supplierFilter}
                onChange={(e) => {
                  setSupplierFilter(e.target.value);
                  setPage(0);
                }}
                placeholder="Tedarikçi (Öncü, MSB)"
                className="w-44"
              />
              <InputText
                value={hsCodeFilter}
                onChange={(e) => {
                  setHsCodeFilter(e.target.value);
                  setPage(0);
                }}
                placeholder="GTİP / HS Kodu"
                className="w-36"
              />
              <Dropdown
                value={isActiveFilter}
                options={[
                  { label: "Aktif", value: true },
                  { label: "Pasif", value: false },
                ]}
                showClear
                placeholder="Durum"
                onChange={(e) => {
                  setIsActiveFilter(
                    e.value === undefined || e.value === null
                      ? null
                      : Boolean(e.value),
                  );
                  setPage(0);
                }}
                className="w-36"
              />
            </>
          }
          onRowClick={canManage ? openEdit : undefined}
          rowActions={
            canManage
              ? (r) => (
                  <>
                    <Button
                      type="button"
                      icon={r.isActive ? "pi pi-pause" : "pi pi-play"}
                      text
                      rounded
                      severity={r.isActive ? "warning" : "success"}
                      size="small"
                      tooltip={r.isActive ? "Pasife Al" : "Aktife Al"}
                      tooltipOptions={{ position: "top" }}
                      onClick={() =>
                        toggleStatusMutation.mutate({
                          id: r.id,
                          isActive: !r.isActive,
                        })
                      }
                    />
                    <Button
                      type="button"
                      icon="pi pi-pencil"
                      text
                      rounded
                      severity="secondary"
                      size="small"
                      aria-label="Düzenle"
                      onClick={() => openEdit(r)}
                    />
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
                          header: "Ürün Kartını Sil",
                          message: `"${r.productCode} — ${r.name}" ürün kartını silmek (arşivlemek) istediğinize emin misiniz?`,
                          acceptLabel: "Evet, Sil",
                          rejectLabel: "Vazgeç",
                          acceptClassName: "p-button-danger",
                          accept: () => deleteMutation.mutate(r.id),
                        })
                      }
                    />
                  </>
                )
              : undefined
          }
        />
      )}

      <DetailDrawer
        visible={drawerOpen}
        onHide={() => setDrawerOpen(false)}
        title={
          editing ? `${editing.productCode} Düzenle` : "Yeni Ürün Kartı"
        }
        subtitle={
          editing
            ? "Ürün kartı varsayılan değerlerini güncelleyin."
            : "Sipariş ve numune formlarında otomatik doldurulacak ürün bilgilerini girin."
        }
        onSave={handleSave}
        saving={saveMutation.isPending}
        widthClassName="w-full sm:w-[600px]"
      >
        <div className="space-y-4">
          <FormErrorSummary errors={errors} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              label="Ürün Kodu"
              htmlFor="pr-code"
              required={Boolean(editing)}
              hint={
                editing
                  ? undefined
                  : "Boş bırakılırsa PRD-YYYY-0001 otomatik üretilir."
              }
              error={errors.productCode}
            >
              <InputText
                id="pr-code"
                value={form.productCode ?? ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, productCode: e.target.value }))
                }
                placeholder="Örn: ONC-POPLIN-01"
                className="w-full font-mono"
              />
            </FormField>
            <FormField label="Kategori" htmlFor="pr-cat">
              <InputText
                id="pr-cat"
                value={form.category ?? ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, category: e.target.value }))
                }
                placeholder="Örn: Kumaş, Konfeksiyon"
                className="w-full"
              />
            </FormField>
          </div>

          <FormField
            label="Ürün Adı"
            htmlFor="pr-name"
            required
            error={errors.name}
          >
            <InputText
              id="pr-name"
              value={form.name}
              onChange={(e) =>
                setForm((p) => ({ ...p, name: e.target.value }))
              }
              placeholder="Örn: Organik Pamuk Poplin Kumaş"
              className="w-full"
            />
          </FormField>

          <FormField label="Açıklama" htmlFor="pr-desc">
            <InputTextarea
              id="pr-desc"
              value={form.description ?? ""}
              onChange={(e) =>
                setForm((p) => ({ ...p, description: e.target.value }))
              }
              rows={2}
              autoResize
              className="w-full"
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="GTİP / HS Kodu" htmlFor="pr-hs">
              <InputText
                id="pr-hs"
                value={form.hsCode ?? ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, hsCode: e.target.value }))
                }
                placeholder="5208.11"
                className="w-full font-mono"
              />
            </FormField>
            <FormField label="Menşe" htmlFor="pr-orig">
              <InputText
                id="pr-orig"
                value={form.originCountry ?? "Made in Turkey"}
                onChange={(e) =>
                  setForm((p) => ({ ...p, originCountry: e.target.value }))
                }
                className="w-full"
              />
            </FormField>
            <FormField label="Tedarikçi" htmlFor="pr-sup">
              <InputText
                id="pr-sup"
                value={form.defaultSupplierName ?? ""}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    defaultSupplierName: e.target.value,
                  }))
                }
                placeholder="Öncü, MSB..."
                className="w-full"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Kumaş / Materyal" htmlFor="pr-mat">
              <InputText
                id="pr-mat"
                value={form.fabricOrMaterial ?? ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, fabricOrMaterial: e.target.value }))
                }
                placeholder="%100 Pamuk"
                className="w-full"
              />
            </FormField>
            <FormField label="Renk" htmlFor="pr-color">
              <InputText
                id="pr-color"
                value={form.color ?? ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, color: e.target.value }))
                }
                className="w-full"
              />
            </FormField>
            <FormField label="Beden / En" htmlFor="pr-size">
              <InputText
                id="pr-size"
                value={form.sizeOrWidth ?? ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, sizeOrWidth: e.target.value }))
                }
                placeholder="150 cm"
                className="w-full"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <FormField
              label="Varsayılan Birim"
              htmlFor="pr-unit"
              required
              error={errors.defaultUnit}
            >
              <InputText
                id="pr-unit"
                value={form.defaultUnit}
                onChange={(e) =>
                  setForm((p) => ({ ...p, defaultUnit: e.target.value }))
                }
                placeholder="Metre, Adet"
                className="w-full"
              />
            </FormField>
            <FormField label="Döviz" htmlFor="pr-cur">
              <Dropdown
                inputId="pr-cur"
                value={form.defaultCurrency}
                options={CURRENCY_OPTIONS}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    defaultCurrency: e.value as CurrencyType,
                  }))
                }
                className="w-full"
              />
            </FormField>
            <FormField
              label="Satış Fiyatı"
              htmlFor="pr-price"
              error={errors.defaultUnitPrice}
            >
              <InputNumber
                inputId="pr-price"
                value={form.defaultUnitPrice}
                onValueChange={(e) =>
                  setForm((p) => ({ ...p, defaultUnitPrice: e.value ?? 0 }))
                }
                min={0}
                maxFractionDigits={4}
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </FormField>
            <FormField
              label="Maliyet"
              htmlFor="pr-cost"
              error={errors.defaultUnitCost}
            >
              <InputNumber
                inputId="pr-cost"
                value={form.defaultUnitCost}
                onValueChange={(e) =>
                  setForm((p) => ({ ...p, defaultUnitCost: e.value ?? 0 }))
                }
                min={0}
                maxFractionDigits={4}
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              label="Birim Net Ağırlık (kg)"
              htmlFor="pr-wt"
              hint={
                form.unitNetWeightKg
                  ? `${formatNumber(form.unitNetWeightKg, 3)} kg / ${form.defaultUnit}`
                  : "Opsiyonel"
              }
              error={errors.unitNetWeightKg}
            >
              <InputNumber
                inputId="pr-wt"
                value={form.unitNetWeightKg ?? null}
                onValueChange={(e) =>
                  setForm((p) => ({ ...p, unitNetWeightKg: e.value ?? null }))
                }
                min={0}
                maxFractionDigits={3}
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </FormField>

            <div className="flex items-end pb-2">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                <Checkbox
                  checked={form.isActive ?? true}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, isActive: Boolean(e.checked) }))
                  }
                />
                <span>Ürün kartı aktif (lookup listelerinde görünsün)</span>
              </label>
            </div>
          </div>

          <FormField label="Notlar" htmlFor="pr-notes">
            <InputTextarea
              id="pr-notes"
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
    </div>
  );
}

export default function ProductsPage() {
  return (
    <PermissionGate permission={PERMISSIONS.ExportProductsView} pageLevel>
      <ProductsContent />
    </PermissionGate>
  );
}

