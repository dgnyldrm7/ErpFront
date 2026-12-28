"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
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
  createCustomer,
  deleteCustomer,
  getCustomers,
  updateCustomer,
} from "@/features/export/customers/api";
import { CustomerRiskDrawer } from "@/features/export/customers/CustomerRiskDrawer";
import {
  CURRENCY_OPTIONS,
  PERMISSIONS,
  TRADE_ZONE_LABELS,
  TRADE_ZONE_OPTIONS,
} from "@/lib/constants";
import { extractApiError, mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { formatCurrency } from "@/lib/formatters";
import { exportCustomerSchema, validateWithZod } from "@/lib/zod";
import { showGlobalToast } from "@/app/providers";
import type {
  CountryTradeZone,
  CreateExportCustomerRequest,
  CurrencyType,
  ExportCustomerDto,
} from "@/types/api";

const EMPTY_FORM: CreateExportCustomerRequest = {
  companyName: "",
  contactPerson: "",
  email: "",
  phone: "",
  countryCode: "",
  countryName: "",
  tradeZone: "EuropeanUnion",
  address: "",
  taxOrEoriNumber: "",
  defaultCurrency: "EUR",
  paymentTermDays: 30,
  riskLimit: 0,
  notes: "",
};

function CustomersContent() {
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.ExportCustomersManage);

  const [page, setPage] = useState(0);
  const [rows, setRows] = useState(20);
  const [search, setSearch] = useState("");
  const [countryFilter, setCountryFilter] = useState("");
  const [tradeZoneFilter, setTradeZoneFilter] =
    useState<CountryTradeZone | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<ExportCustomerDto | null>(null);
  const [form, setForm] = useState<CreateExportCustomerRequest>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [riskCustomer, setRiskCustomer] = useState<ExportCustomerDto | null>(
    null,
  );

  const customersQuery = useQuery({
    queryKey: [
      "export",
      "customers",
      { page, rows, search, countryFilter, tradeZoneFilter },
    ],
    queryFn: () =>
      getCustomers({
        pageNumber: page + 1,
        pageSize: rows,
        search: search.trim() || undefined,
        countryCode: countryFilter.trim().toUpperCase() || undefined,
        tradeZone: tradeZoneFilter ?? undefined,
      }),
  });

  const saveMutation = useMutation({
    mutationFn: (payload: CreateExportCustomerRequest) =>
      editing
        ? updateCustomer(editing.id, payload)
        : createCustomer(payload),
    onSuccess: () => {
      setDrawerOpen(false);
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: ["export", "customers"] });
      void queryClient.invalidateQueries({ queryKey: ["export", "dashboard"] });
      showGlobalToast({
        severity: "success",
        summary: "Kaydedildi",
        detail: editing ? "Müşteri bilgileri güncellendi." : "Yeni müşteri eklendi.",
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
    mutationFn: deleteCustomer,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["export", "customers"] });
      void queryClient.invalidateQueries({ queryKey: ["export", "dashboard"] });
      showGlobalToast({
        severity: "success",
        summary: "Silindi",
        detail: "Müşteri silindi.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err, "Müşteri Silinemedi"),
  });

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM });
    setErrors({});
    setDrawerOpen(true);
  };

  const openEdit = (c: ExportCustomerDto) => {
    setEditing(c);
    setForm({
      companyName: c.companyName,
      contactPerson: c.contactPerson ?? "",
      email: c.email ?? "",
      phone: c.phone ?? "",
      countryCode: c.countryCode,
      countryName: c.countryName,
      tradeZone: c.tradeZone,
      address: c.address ?? "",
      taxOrEoriNumber: c.taxOrEoriNumber ?? "",
      defaultCurrency: c.defaultCurrency,
      paymentTermDays: c.paymentTermDays,
      riskLimit: c.riskLimit,
      notes: c.notes ?? "",
    });
    setErrors({});
    setDrawerOpen(true);
  };

  const handleSave = () => {
    const normalized = {
      ...form,
      countryCode: form.countryCode.trim().toUpperCase(),
    };
    const validation = validateWithZod(exportCustomerSchema, normalized);
    if (!validation.success) {
      setErrors(validation.fieldErrors);
      return;
    }
    setErrors({});
    saveMutation.mutate({
      ...validation.data,
      contactPerson: validation.data.contactPerson || null,
      email: validation.data.email || null,
      phone: validation.data.phone || null,
      address: validation.data.address || null,
      taxOrEoriNumber: validation.data.taxOrEoriNumber || null,
      notes: validation.data.notes || null,
    });
  };

  const columns = useMemo<ErpColumnDef<ExportCustomerDto>[]>(
    () => [
      {
        field: "companyName",
        header: "Firma Adı",
        width: "14rem",
        sortable: false,
        body: (r) => (
          <div>
            <span className="font-semibold text-slate-800">{r.companyName}</span>
            {r.contactPerson ? (
              <span className="block text-[11px] text-slate-400">
                {r.contactPerson}
              </span>
            ) : null}
          </div>
        ),
      },
      {
        field: "countryName",
        header: "Ülke",
        width: "10rem",
        sortable: false,
        body: (r) => (
          <span className="text-xs">
            <strong className="font-mono">{r.countryCode}</strong> —{" "}
            {r.countryName}
          </span>
        ),
      },
      {
        field: "tradeZone",
        header: "Ticaret Bölgesi",
        width: "9rem",
        sortable: false,
        body: (r) => (
          <Tag
            value={TRADE_ZONE_LABELS[r.tradeZone]}
            severity={r.tradeZone === "EuropeanUnion" ? "info" : "secondary"}
          />
        ),
      },
      {
        field: "paymentTermDays",
        header: "Vade (Gün)",
        align: "center",
        width: "6.5rem",
        sortable: false,
        body: (r) => <span className="tabular-nums">{r.paymentTermDays}</span>,
      },
      {
        field: "riskLimit",
        header: "Risk Limiti",
        align: "right",
        width: "9rem",
        sortable: false,
        body: (r) => (
          <span className="font-medium tabular-nums">
            {formatCurrency(r.riskLimit, r.defaultCurrency, 0)}
          </span>
        ),
      },
      {
        field: "email",
        header: "İletişim",
        width: "12rem",
        sortable: false,
        body: (r) => (
          <div className="text-xs text-slate-600">
            <div>{r.email || "-"}</div>
            {r.phone ? <div className="text-slate-400">{r.phone}</div> : null}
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
            İhracat Müşterileri
          </h1>
          <p className="m-0 mt-1 text-sm text-slate-500">
            Müşteri kartları, ticaret bölgeleri, vade koşulları ve risk limiti
            takibi.
          </p>
        </div>
        {canManage ? (
          <Button
            type="button"
            label="Yeni Müşteri"
            icon="pi pi-plus"
            size="small"
            onClick={openCreate}
          />
        ) : null}
      </div>

      {customersQuery.isError && !customersQuery.data ? (
        <QueryErrorState
          error={customersQuery.error}
          entityName="Müşteri Listesi"
          onRetry={() => void customersQuery.refetch()}
          retrying={customersQuery.isFetching}
        />
      ) : (
        <ErpDataTable<ExportCustomerDto>
        data={customersQuery.data?.items ?? []}
        columns={columns}
        dataKey="id"
        loading={customersQuery.isLoading || customersQuery.isFetching}
        lazy
        totalRecords={customersQuery.data?.totalCount ?? 0}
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
        searchPlaceholder="Firma, kişi veya EORI ara..."
        exportFilename="ihracat-musterileri"
        hasExternalFilters={Boolean(countryFilter || tradeZoneFilter)}
        onClearFilters={() => {
          setCountryFilter("");
          setTradeZoneFilter(null);
          setPage(0);
        }}
        filterBar={
          <>
            <InputText
              value={countryFilter}
              onChange={(e) => {
                setCountryFilter(e.target.value.slice(0, 2));
                setPage(0);
              }}
              placeholder="Ülke Kodu (DE, GB...)"
              className="w-44 uppercase"
            />
            <Dropdown
              value={tradeZoneFilter}
              options={TRADE_ZONE_OPTIONS}
              showClear
              placeholder="Ticaret Bölgesi"
              onChange={(e) => {
                setTradeZoneFilter((e.value as CountryTradeZone) ?? null);
                setPage(0);
              }}
              className="w-48"
            />
          </>
        }
        onRowClick={(r) => setRiskCustomer(r)}
        rowActions={(r) => (
          <>
            <Button
              type="button"
              icon="pi pi-chart-pie"
              text
              rounded
              severity="info"
              size="small"
              aria-label="Risk Özeti"
              tooltip="Risk Özeti"
              tooltipOptions={{ position: "top" }}
              onClick={() => setRiskCustomer(r)}
            />
            {canManage ? (
              <>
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
                      header: "Müşteri Silme Onayı",
                      message: `"${r.companyName}" müşterisini silmek istediğinize emin misiniz? Açık siparişi olan müşteriler silinemez.`,
                      acceptLabel: "Evet, Sil",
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

      <DetailDrawer
        visible={drawerOpen}
        onHide={() => setDrawerOpen(false)}
        title={editing ? `${editing.companyName}` : "Yeni Müşteri"}
        onSave={handleSave}
        saving={saveMutation.isPending}
        widthClassName="w-full sm:w-[560px]"
      >
        <div className="space-y-4">
          <FormErrorSummary errors={errors} />
          <FormField
            label="Firma Adı"
            htmlFor="cu-name"
            required
            error={errors.companyName}
          >
            <InputText
              id="cu-name"
              value={form.companyName}
              onChange={(e) =>
                setForm((p) => ({ ...p, companyName: e.target.value }))
              }
              className="w-full"
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="İlgili Kişi" htmlFor="cu-contact">
              <InputText
                id="cu-contact"
                value={form.contactPerson ?? ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, contactPerson: e.target.value }))
                }
                className="w-full"
              />
            </FormField>
            <FormField label="Vergi / EORI No" htmlFor="cu-eori">
              <InputText
                id="cu-eori"
                value={form.taxOrEoriNumber ?? ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, taxOrEoriNumber: e.target.value }))
                }
                className="w-full"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="E-posta" htmlFor="cu-email" error={errors.email}>
              <InputText
                id="cu-email"
                type="email"
                value={form.email ?? ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, email: e.target.value }))
                }
                className="w-full"
              />
            </FormField>
            <FormField label="Telefon" htmlFor="cu-phone">
              <InputText
                id="cu-phone"
                value={form.phone ?? ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, phone: e.target.value }))
                }
                className="w-full"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField
              label="Ülke Kodu (ISO)"
              htmlFor="cu-cc"
              required
              error={errors.countryCode}
            >
              <InputText
                id="cu-cc"
                value={form.countryCode}
                maxLength={2}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    countryCode: e.target.value.toUpperCase(),
                  }))
                }
                placeholder="DE"
                className="w-full uppercase"
              />
            </FormField>
            <FormField
              label="Ülke Adı"
              htmlFor="cu-cn"
              required
              error={errors.countryName}
            >
              <InputText
                id="cu-cn"
                value={form.countryName}
                onChange={(e) =>
                  setForm((p) => ({ ...p, countryName: e.target.value }))
                }
                placeholder="Almanya"
                className="w-full"
              />
            </FormField>
            <FormField label="Ticaret Bölgesi" htmlFor="cu-tz" required>
              <Dropdown
                inputId="cu-tz"
                value={form.tradeZone}
                options={TRADE_ZONE_OPTIONS}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    tradeZone: e.value as CountryTradeZone,
                  }))
                }
                className="w-full"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Varsayılan Döviz" htmlFor="cu-cur">
              <Dropdown
                inputId="cu-cur"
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
              label="Vade (Gün)"
              htmlFor="cu-term"
              error={errors.paymentTermDays}
            >
              <InputNumber
                inputId="cu-term"
                value={form.paymentTermDays}
                onValueChange={(e) =>
                  setForm((p) => ({ ...p, paymentTermDays: e.value ?? 0 }))
                }
                min={0}
                max={365}
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </FormField>
            <FormField
              label="Risk Limiti"
              htmlFor="cu-risk"
              error={errors.riskLimit}
            >
              <InputNumber
                inputId="cu-risk"
                value={form.riskLimit}
                onValueChange={(e) =>
                  setForm((p) => ({ ...p, riskLimit: e.value ?? 0 }))
                }
                min={0}
                maxFractionDigits={2}
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </FormField>
          </div>

          <FormField label="Adres" htmlFor="cu-addr">
            <InputTextarea
              id="cu-addr"
              value={form.address ?? ""}
              onChange={(e) =>
                setForm((p) => ({ ...p, address: e.target.value }))
              }
              rows={2}
              autoResize
              className="w-full"
            />
          </FormField>

          <FormField label="Notlar" htmlFor="cu-notes">
            <InputTextarea
              id="cu-notes"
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

      <CustomerRiskDrawer
        customer={riskCustomer}
        visible={Boolean(riskCustomer)}
        onHide={() => setRiskCustomer(null)}
      />
    </div>
  );
}

export default function CustomersPage() {
  return (
    <PermissionGate permission={PERMISSIONS.ExportCustomersView} pageLevel>
      <CustomersContent />
    </PermissionGate>
  );
}

