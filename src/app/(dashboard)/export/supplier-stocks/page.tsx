"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Column } from "primereact/column";
import { confirmDialog } from "primereact/confirmdialog";
import { DataTable } from "primereact/datatable";
import { Dialog } from "primereact/dialog";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { TabPanel, TabView } from "primereact/tabview";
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
  compareSupplierStocks,
  createSupplierStockItem,
  deleteStockImport,
  deleteSupplierStockItem,
  getStockImports,
  getSupplierStocks,
  importSupplierStock,
  updateSupplierStockItem,
} from "@/features/export/supplier-stocks/api";
import {
  CURRENCY_OPTIONS,
  PERMISSIONS,
  STOCK_FORMAT_LABELS,
} from "@/lib/constants";
import { ApiError, mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { formatCurrency, formatDateTime, formatNumber } from "@/lib/formatters";
import { supplierStockItemSchema, validateWithZod } from "@/lib/zod";
import { showGlobalToast } from "@/app/providers";
import type {
  CreateSupplierStockItemRequest,
  CurrencyType,
  SupplierStockComparisonDto,
  SupplierStockImportDto,
  SupplierStockItemDto,
  SupplierStockOfferDto,
} from "@/types/api";

const EMPTY_ITEM: CreateSupplierStockItemRequest = {
  supplierName: "Öncü",
  productCode: "",
  productName: "",
  color: "",
  sizeOrWidth: "",
  quantity: 1,
  unit: "Metre",
  warehouse: "",
  unitPrice: null,
  currency: "USD",
  notes: "",
};

const MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MB

function SupplierStocksContent() {
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const canImport = can(PERMISSIONS.ExportStocksImport);
  const canManage = can(PERMISSIONS.ExportStocksManage);

  // Stock list state
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState(20);
  const [search, setSearch] = useState("");
  const [supplierFilter, setSupplierFilter] = useState("");
  const [colorFilter, setColorFilter] = useState("");
  const [minQtyFilter, setMinQtyFilter] = useState<number | null>(null);

  const [debouncedFilters, setDebouncedFilters] = useState({
    search: "",
    supplierFilter: "",
    colorFilter: "",
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedFilters({
        search: search.trim(),
        supplierFilter: supplierFilter.trim(),
        colorFilter: colorFilter.trim(),
      });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search, supplierFilter, colorFilter]);

  // Imports list state
  const [importPage, setImportPage] = useState(0);
  const [importRows, setImportRows] = useState(10);

  // Compare state
  const [compareInput, setCompareInput] = useState("");
  const [compareResult, setCompareResult] =
    useState<SupplierStockComparisonDto | null>(null);
  const [comparing, setComparing] = useState(false);

  // Item drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<SupplierStockItemDto | null>(null);
  const [form, setForm] = useState<CreateSupplierStockItemRequest>(EMPTY_ITEM);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Import dialog state
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importSupplier, setImportSupplier] = useState("Öncü");
  const [importNotes, setImportNotes] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stocksQuery = useQuery({
    queryKey: [
      "export",
      "supplier-stocks",
      {
        page,
        rows,
        search: debouncedFilters.search,
        supplierFilter: debouncedFilters.supplierFilter,
        colorFilter: debouncedFilters.colorFilter,
        minQtyFilter,
      },
    ],
    queryFn: ({ signal }) =>
      getSupplierStocks(
        {
          pageNumber: page + 1,
          pageSize: rows,
          search: debouncedFilters.search || undefined,
          supplierName: debouncedFilters.supplierFilter || undefined,
          color: debouncedFilters.colorFilter || undefined,
          minQuantity: minQtyFilter ?? undefined,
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

  const importsQuery = useQuery({
    queryKey: ["export", "supplier-stocks", "imports", { importPage, importRows }],
    queryFn: () =>
      getStockImports({ pageNumber: importPage + 1, pageSize: importRows }),
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({
      queryKey: ["export", "supplier-stocks"],
    });
  };

  const saveItemMutation = useMutation({
    mutationFn: (payload: CreateSupplierStockItemRequest) =>
      editing
        ? updateSupplierStockItem(editing.id, payload)
        : createSupplierStockItem(payload),
    onSuccess: () => {
      setDrawerOpen(false);
      setEditing(null);
      invalidateAll();
      showGlobalToast({
        severity: "success",
        summary: "Kaydedildi",
        detail: editing ? "Stok kalemi güncellendi." : "Yeni stok kalemi eklendi.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const deleteItemMutation = useMutation({
    mutationFn: deleteSupplierStockItem,
    onSuccess: () => {
      invalidateAll();
      showGlobalToast({
        severity: "success",
        summary: "Silindi",
        detail: "Stok kalemi silindi.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const deleteImportMutation = useMutation({
    mutationFn: deleteStockImport,
    onSuccess: () => {
      invalidateAll();
      showGlobalToast({
        severity: "success",
        summary: "Silindi",
        detail: "İçe aktarma kaydı ve bağlı satırlar silindi.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const uploadMutation = useMutation({
    mutationFn: () =>
      importSupplierStock(
        importSupplier.trim(),
        selectedFile!,
        importNotes.trim() || undefined,
      ),
    onSuccess: (res) => {
      setImportDialogOpen(false);
      setSelectedFile(null);
      setImportNotes("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      invalidateAll();
      showGlobalToast({
        severity: "success",
        summary: "Dosya İçe Aktarıldı",
        detail: `${res.supplierName} — ${res.totalRows} satır başarıyla yüklendi.`,
        life: 4000,
      });
    },
    onError: (err) => showApiErrorToast(err, "Dosya Yüklenemedi"),
  });

  const handleCompare = async () => {
    const q = compareInput.trim();
    if (!q) return;
    setComparing(true);
    try {
      const res = await compareSupplierStocks(q);
      setCompareResult(res);
    } catch (err) {
      showApiErrorToast(err);
    } finally {
      setComparing(false);
    }
  };

  const handleSaveItem = () => {
    const val = validateWithZod(supplierStockItemSchema, form);
    if (!val.success) {
      setErrors(val.fieldErrors);
      return;
    }
    setErrors({});
    saveItemMutation.mutate({
      ...val.data,
      productCode: val.data.productCode || null,
      color: val.data.color || null,
      sizeOrWidth: val.data.sizeOrWidth || null,
      warehouse: val.data.warehouse || null,
      unitPrice: val.data.unitPrice ?? null,
      currency: val.data.currency ?? null,
      notes: val.data.notes || null,
    });
  };

  const stockColumns = useMemo<ErpColumnDef<SupplierStockItemDto>[]>(
    () => [
      {
        field: "supplierName",
        header: "Tedarikçi",
        width: "8rem",
        sortable: false,
        body: (r) => <Tag value={r.supplierName} severity="info" />,
      },
      {
        field: "productCode",
        header: "Ürün Kodu",
        width: "8.5rem",
        sortable: false,
        body: (r) => (
          <span className="font-mono text-xs">{r.productCode || "-"}</span>
        ),
      },
      {
        field: "productName",
        header: "Ürün Adı",
        width: "14rem",
        sortable: false,
      },
      {
        field: "color",
        header: "Renk / En",
        width: "10rem",
        sortable: false,
        body: (r) =>
          [r.color, r.sizeOrWidth].filter(Boolean).join(" / ") || "-",
      },
      {
        field: "quantity",
        header: "Miktar",
        align: "right",
        width: "8rem",
        sortable: false,
        body: (r) => (
          <span className="font-semibold tabular-nums">
            {formatNumber(r.quantity)} {r.unit}
          </span>
        ),
      },
      {
        field: "unitPrice",
        header: "Birim Fiyat",
        align: "right",
        width: "8rem",
        sortable: false,
        body: (r) =>
          r.unitPrice !== null && r.currency
            ? formatCurrency(r.unitPrice, r.currency)
            : "-",
      },
      {
        field: "warehouse",
        header: "Depo",
        width: "8rem",
        sortable: false,
        body: (r) => r.warehouse || "-",
      },
    ],
    [],
  );

  const importColumns = useMemo<ErpColumnDef<SupplierStockImportDto>[]>(
    () => [
      { field: "supplierName", header: "Tedarikçi", sortable: false },
      { field: "fileName", header: "Dosya Adı", sortable: false },
      {
        field: "fileFormat",
        header: "Format",
        sortable: false,
        body: (r) => (
          <Tag
            value={STOCK_FORMAT_LABELS[r.fileFormat]}
            severity="secondary"
          />
        ),
      },
      {
        field: "totalRows",
        header: "Satır Sayısı",
        align: "right",
        sortable: false,
        body: (r) => (
          <span className="font-semibold tabular-nums">{r.totalRows}</span>
        ),
      },
      {
        field: "importedAt",
        header: "Yükleme Tarihi",
        sortable: false,
        body: (r) => formatDateTime(r.importedAt),
      },
      {
        field: "createdBy",
        header: "Yükleyen",
        sortable: false,
        body: (r) => r.createdBy || "-",
      },
    ],
    [],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="m-0 text-xl font-semibold tracking-tight text-slate-900">
            Tedarikçi Stokları (Öncü / MSB)
          </h1>
          <p className="m-0 mt-1 text-sm text-slate-500">
            Excel/PDF/CSV stok listelerini içe aktarın ve tedarikçiler arası
            fiyat/miktar karşılaştırması yapın.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            label="Yenile"
            icon="pi pi-refresh"
            severity="secondary"
            outlined
            size="small"
            loading={stocksQuery.isFetching}
            onClick={() => void stocksQuery.refetch()}
          />
          {canImport ? (
            <Button
              type="button"
              label="Dosya Yükle (Import)"
              icon="pi pi-upload"
              severity="secondary"
              outlined
              size="small"
              onClick={() => setImportDialogOpen(true)}
            />
          ) : null}
          {canManage ? (
            <Button
              type="button"
              label="Manuel Stok Ekle"
              icon="pi pi-plus"
              size="small"
              onClick={() => {
                setEditing(null);
                setForm({ ...EMPTY_ITEM });
                setErrors({});
                setDrawerOpen(true);
              }}
            />
          ) : null}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <TabView>
          <TabPanel header="Stok Kalemleri">
            {stocksQuery.isError && stocksQuery.data ? (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
                <span className="flex items-center gap-2">
                  <i className="pi pi-exclamation-triangle text-amber-600" />
                  Stok listesi güncellenirken hata oluştu. Önceki veriler
                  gösteriliyor.
                </span>
                <Button
                  type="button"
                  label="Tekrar Dene"
                  icon="pi pi-refresh"
                  severity="warning"
                  size="small"
                  outlined
                  loading={stocksQuery.isFetching}
                  onClick={() => void stocksQuery.refetch()}
                />
              </div>
            ) : null}
            {stocksQuery.isError && !stocksQuery.data ? (
              <QueryErrorState
                error={stocksQuery.error}
                entityName="Tedarikçi Stokları"
                onRetry={() => void stocksQuery.refetch()}
                retrying={stocksQuery.isFetching}
              />
            ) : (
            <ErpDataTable<SupplierStockItemDto>
              data={stocksQuery.data?.items ?? []}
              columns={stockColumns}
              dataKey="id"
              loading={stocksQuery.isLoading || stocksQuery.isFetching}
              lazy
              totalRecords={stocksQuery.data?.totalCount ?? 0}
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
              searchPlaceholder="Ürün adı veya kodu ara..."
              exportFilename="tedarikci-stoklari"
              hasExternalFilters={Boolean(
                supplierFilter || colorFilter || minQtyFilter !== null,
              )}
              onClearFilters={() => {
                setSupplierFilter("");
                setColorFilter("");
                setMinQtyFilter(null);
                setPage(0);
              }}
              filterBar={
                <>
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
                    value={colorFilter}
                    onChange={(e) => {
                      setColorFilter(e.target.value);
                      setPage(0);
                    }}
                    placeholder="Renk"
                    className="w-36"
                  />
                  <InputNumber
                    value={minQtyFilter}
                    onValueChange={(e) => {
                      setMinQtyFilter(e.value ?? null);
                      setPage(0);
                    }}
                    placeholder="Min. Miktar"
                    min={0}
                    className="w-36"
                    inputClassName="w-full"
                  />
                </>
              }
              rowActions={
                canManage
                  ? (r) => (
                      <>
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
                              supplierName: r.supplierName,
                              productCode: r.productCode ?? "",
                              productName: r.productName,
                              color: r.color ?? "",
                              sizeOrWidth: r.sizeOrWidth ?? "",
                              quantity: r.quantity,
                              unit: r.unit,
                              warehouse: r.warehouse ?? "",
                              unitPrice: r.unitPrice,
                              currency: r.currency,
                              notes: r.notes ?? "",
                            });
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
                              header: "Stok Kalemi Sil",
                              message: `"${r.productName}" satırını silmek istiyor musunuz?`,
                              acceptLabel: "Sil",
                              rejectLabel: "Vazgeç",
                              acceptClassName: "p-button-danger",
                              accept: () => deleteItemMutation.mutate(r.id),
                            })
                          }
                        />
                      </>
                    )
                  : undefined
              }
            />
            )}
          </TabPanel>

          <TabPanel header="Tedarikçi Karşılaştırma">
            <div className="space-y-4 py-2">
              <div className="flex flex-col gap-2 sm:flex-row">
                <InputText
                  value={compareInput}
                  onChange={(e) => setCompareInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void handleCompare();
                  }}
                  placeholder="Ürün kodu veya adı yazın (örn: Pamuk Saten, 30/1)..."
                  className="flex-1"
                />
                <Button
                  type="button"
                  label="Karşılaştır"
                  icon="pi pi-search"
                  loading={comparing}
                  disabled={!compareInput.trim()}
                  onClick={() => void handleCompare()}
                />
              </div>

              {compareResult ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm">
                    <span>
                      <strong>&ldquo;{compareResult.query}&rdquo;</strong> için{" "}
                      <strong>{compareResult.offers.length}</strong> teklif
                      bulundu.
                    </span>
                    <span className="font-semibold text-blue-800 tabular-nums">
                      Birleşik Toplam:{" "}
                      {formatNumber(compareResult.totalCombinedQuantity)}
                    </span>
                  </div>

                  <DataTable
                    value={compareResult.offers}
                    size="small"
                    stripedRows
                    emptyMessage="Eşleşen tedarikçi stoku bulunamadı."
                    className="erp-datatable rounded-lg border border-slate-200 overflow-hidden"
                  >
                    <Column
                      field="supplierName"
                      header="Tedarikçi"
                      body={(r: SupplierStockOfferDto) => (
                        <Tag value={r.supplierName} severity="info" />
                      )}
                    />
                    <Column
                      field="productCode"
                      header="Kod"
                      body={(r: SupplierStockOfferDto) => r.productCode || "-"}
                    />
                    <Column field="productName" header="Ürün" />
                    <Column
                      header="Renk / En"
                      body={(r: SupplierStockOfferDto) =>
                        [r.color, r.sizeOrWidth].filter(Boolean).join(" / ") ||
                        "-"
                      }
                    />
                    <Column
                      header="Toplam Miktar"
                      align="right"
                      body={(r: SupplierStockOfferDto) => (
                        <span className="font-semibold tabular-nums">
                          {formatNumber(r.totalQuantity)} {r.unit}
                        </span>
                      )}
                    />
                    <Column
                      header="Son Birim Fiyat"
                      align="right"
                      body={(r: SupplierStockOfferDto) =>
                        r.latestUnitPrice !== null && r.currency
                          ? formatCurrency(r.latestUnitPrice, r.currency)
                          : "-"
                      }
                    />
                    <Column
                      header="Güncelleme"
                      body={(r: SupplierStockOfferDto) =>
                        formatDateTime(r.lastUpdatedAt)
                      }
                    />
                  </DataTable>
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
                  Karşılaştırmak istediğiniz ürün adı veya kodunu girip
                  &ldquo;Karşılaştır&rdquo; butonuna tıklayın.
                </div>
              )}
            </div>
          </TabPanel>

          <TabPanel header="İçe Aktarma Geçmişi">
            <ErpDataTable<SupplierStockImportDto>
              data={importsQuery.data?.items ?? []}
              columns={importColumns}
              dataKey="id"
              loading={importsQuery.isLoading || importsQuery.isFetching}
              lazy
              totalRecords={importsQuery.data?.totalCount ?? 0}
              first={importPage * importRows}
              rowsPerPage={importRows}
              onPage={(e) => {
                setImportPage(e.page);
                setImportRows(e.rows);
              }}
              enableExport={false}
              rowActions={
                canManage
                  ? (r) => (
                      <Button
                        type="button"
                        icon="pi pi-trash"
                        text
                        rounded
                        severity="danger"
                        size="small"
                        onClick={() =>
                          confirmDialog({
                            header: "Import Kaydını Sil",
                            message: `${r.fileName} içe aktarma kaydını silmek istediğinize emin misiniz?`,
                            acceptLabel: "Sil",
                            rejectLabel: "Vazgeç",
                            acceptClassName: "p-button-danger",
                            accept: () => deleteImportMutation.mutate(r.id),
                          })
                        }
                      />
                    )
                  : undefined
              }
            />
          </TabPanel>
        </TabView>
      </div>

      {/* Dosya Yükleme Dialog */}
      <Dialog
        header="Tedarikçi Stok Dosyası Yükle"
        visible={importDialogOpen}
        onHide={() => setImportDialogOpen(false)}
        draggable={false}
        className="w-[92vw] max-w-md"
      >
        <div className="space-y-4 pt-1">
          <FormField label="Tedarikçi Adı" htmlFor="imp-sup" required>
            <div className="space-y-2">
              <div className="flex gap-1.5">
                {["Öncü", "MSB"].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setImportSupplier(preset)}
                    className={`cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium ${
                      importSupplier === preset
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <InputText
                id="imp-sup"
                value={importSupplier}
                onChange={(e) => setImportSupplier(e.target.value)}
                className="w-full"
              />
            </div>
          </FormField>

          <FormField
            label="Dosya (.xlsx, .xls, .pdf, .csv — Maks 20 MB)"
            htmlFor="imp-file"
            required
          >
            <input
              ref={fileInputRef}
              id="imp-file"
              type="file"
              accept=".xlsx,.xls,.pdf,.csv"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                if (f && f.size > MAX_FILE_BYTES) {
                  showGlobalToast({
                    severity: "warn",
                    summary: "Dosya Çok Büyük",
                    detail: "Maksimum dosya boyutu 20 MB olabilir.",
                  });
                  e.target.value = "";
                  setSelectedFile(null);
                  return;
                }
                setSelectedFile(f);
              }}
              className="block w-full text-xs text-slate-600 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-blue-700 hover:file:bg-blue-100"
            />
          </FormField>

          <FormField label="Not (Opsiyonel)" htmlFor="imp-note">
            <InputTextarea
              id="imp-note"
              value={importNotes}
              onChange={(e) => setImportNotes(e.target.value)}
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
              onClick={() => setImportDialogOpen(false)}
            />
            <Button
              type="button"
              label="Yükle ve İşle"
              icon="pi pi-upload"
              size="small"
              disabled={!importSupplier.trim() || !selectedFile}
              loading={uploadMutation.isPending}
              onClick={() => uploadMutation.mutate()}
            />
          </div>
        </div>
      </Dialog>

      {/* Manuel Stok Item Drawer */}
      <DetailDrawer
        visible={drawerOpen}
        onHide={() => setDrawerOpen(false)}
        title={editing ? "Stok Kalemi Düzenle" : "Manuel Stok Kalemi"}
        onSave={handleSaveItem}
        saving={saveItemMutation.isPending}
      >
        <div className="space-y-4">
          <FormErrorSummary errors={errors} />
          <FormField
            label="Tedarikçi Adı"
            htmlFor="st-sup"
            required
            error={errors.supplierName}
          >
            <InputText
              id="st-sup"
              value={form.supplierName}
              onChange={(e) =>
                setForm((p) => ({ ...p, supplierName: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Ürün Kodu" htmlFor="st-code">
              <InputText
                id="st-code"
                value={form.productCode ?? ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, productCode: e.target.value }))
                }
                className="w-full"
              />
            </FormField>
            <FormField label="Depo" htmlFor="st-wh">
              <InputText
                id="st-wh"
                value={form.warehouse ?? ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, warehouse: e.target.value }))
                }
                className="w-full"
              />
            </FormField>
          </div>
          <FormField
            label="Ürün Adı"
            htmlFor="st-name"
            required
            error={errors.productName}
          >
            <InputText
              id="st-name"
              value={form.productName}
              onChange={(e) =>
                setForm((p) => ({ ...p, productName: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Renk" htmlFor="st-color">
              <InputText
                id="st-color"
                value={form.color ?? ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, color: e.target.value }))
                }
                className="w-full"
              />
            </FormField>
            <FormField label="En / Beden" htmlFor="st-size">
              <InputText
                id="st-size"
                value={form.sizeOrWidth ?? ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, sizeOrWidth: e.target.value }))
                }
                className="w-full"
              />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField
              label="Miktar"
              htmlFor="st-qty"
              required
              error={errors.quantity}
            >
              <InputNumber
                inputId="st-qty"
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
              htmlFor="st-unit"
              required
              error={errors.unit}
            >
              <InputText
                id="st-unit"
                value={form.unit}
                onChange={(e) =>
                  setForm((p) => ({ ...p, unit: e.target.value }))
                }
                className="w-full"
              />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Birim Fiyat" htmlFor="st-price">
              <InputNumber
                inputId="st-price"
                value={form.unitPrice ?? null}
                onValueChange={(e) =>
                  setForm((p) => ({ ...p, unitPrice: e.value ?? null }))
                }
                min={0}
                maxFractionDigits={4}
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </FormField>
            <FormField label="Para Birimi" htmlFor="st-cur">
              <Dropdown
                inputId="st-cur"
                value={form.currency ?? null}
                options={CURRENCY_OPTIONS}
                showClear
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    currency: (e.value as CurrencyType) ?? null,
                  }))
                }
                className="w-full"
              />
            </FormField>
          </div>
          <FormField label="Not" htmlFor="st-notes">
            <InputTextarea
              id="st-notes"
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

export default function SupplierStocksPage() {
  return (
    <PermissionGate permission={PERMISSIONS.ExportStocksView} pageLevel>
      <SupplierStocksContent />
    </PermissionGate>
  );
}

