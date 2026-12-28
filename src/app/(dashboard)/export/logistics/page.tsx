"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { confirmDialog } from "primereact/confirmdialog";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { PermissionGate } from "@/components/auth/PermissionGate";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { ErpDataTable } from "@/components/shared/ErpDataTable";
import type { ErpColumnDef } from "@/components/shared/ErpDataTable";
import { FormErrorSummary } from "@/components/shared/FormErrorSummary";
import { FormField } from "@/components/shared/FormField";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { useAuth } from "@/features/auth/AuthContext";
import {
  createLogisticsContact,
  deleteLogisticsContact,
  getLogisticsContacts,
  updateLogisticsContact,
} from "@/features/export/logistics/api";
import { PERMISSIONS } from "@/lib/constants";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { logisticsContactSchema, validateWithZod } from "@/lib/zod";
import { showGlobalToast } from "@/app/providers";
import type {
  CreateLogisticsContactRequest,
  LogisticsContactDto,
} from "@/types/api";

const EMPTY_FORM: CreateLogisticsContactRequest = {
  companyName: "",
  contactFullName: "",
  phone: "",
  email: "",
  transportModesNote: "",
  notes: "",
};

function LogisticsContent() {
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.ExportLogisticsManage);

  const [page, setPage] = useState(0);
  const [rows, setRows] = useState(20);
  const [search, setSearch] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<LogisticsContactDto | null>(null);
  const [form, setForm] = useState<CreateLogisticsContactRequest>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const query = useQuery({
    queryKey: ["export", "logistics", { page, rows, search }],
    queryFn: () =>
      getLogisticsContacts({
        pageNumber: page + 1,
        pageSize: rows,
        search: search.trim() || undefined,
      }),
  });

  const saveMutation = useMutation({
    mutationFn: (payload: CreateLogisticsContactRequest) =>
      editing
        ? updateLogisticsContact(editing.id, payload)
        : createLogisticsContact(payload),
    onSuccess: () => {
      setDrawerOpen(false);
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: ["export", "logistics"] });
      showGlobalToast({
        severity: "success",
        summary: "Kaydedildi",
        detail: editing ? "Kontak güncellendi." : "Yeni lojistik kontağı eklendi.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteLogisticsContact,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["export", "logistics"] });
      showGlobalToast({
        severity: "success",
        summary: "Silindi",
        detail: "Lojistik kontağı silindi.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const handleSave = () => {
    const val = validateWithZod(logisticsContactSchema, form);
    if (!val.success) {
      setErrors(val.fieldErrors);
      return;
    }
    setErrors({});
    saveMutation.mutate({
      ...val.data,
      phone: val.data.phone || null,
      email: val.data.email || null,
      transportModesNote: val.data.transportModesNote || null,
      notes: val.data.notes || null,
    });
  };

  const columns = useMemo<ErpColumnDef<LogisticsContactDto>[]>(
    () => [
      { field: "companyName", header: "Firma", width: "13rem", sortable: false },
      {
        field: "contactFullName",
        header: "İlgili Kişi",
        width: "12rem",
        sortable: false,
      },
      {
        field: "phone",
        header: "Telefon",
        width: "10rem",
        sortable: false,
        body: (r) => r.phone || "-",
      },
      {
        field: "email",
        header: "E-posta",
        width: "13rem",
        sortable: false,
        body: (r) => r.email || "-",
      },
      {
        field: "transportModesNote",
        header: "Taşıma Türleri",
        width: "12rem",
        sortable: false,
        body: (r) => r.transportModesNote || "-",
      },
    ],
    [],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="m-0 text-xl font-semibold tracking-tight text-slate-900">
            Lojistik Kontakları
          </h1>
          <p className="m-0 mt-1 text-sm text-slate-500">
            Nakliye firmaları, temsilciler ve taşıma modu notları.
          </p>
        </div>
        {canManage ? (
          <Button
            type="button"
            label="Yeni Kontak"
            icon="pi pi-plus"
            size="small"
            onClick={() => {
              setEditing(null);
              setForm({ ...EMPTY_FORM });
              setErrors({});
              setDrawerOpen(true);
            }}
          />
        ) : null}
      </div>

      {query.isError && !query.data ? (
        <QueryErrorState
          error={query.error}
          entityName="Lojistik Kontakları"
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : (
        <ErpDataTable<LogisticsContactDto>
        data={query.data?.items ?? []}
        columns={columns}
        dataKey="id"
        loading={query.isLoading || query.isFetching}
        lazy
        totalRecords={query.data?.totalCount ?? 0}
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
        searchPlaceholder="Firma veya kişi ara..."
        exportFilename="lojistik-kontaklari"
        onRowClick={
          canManage
            ? (r) => {
                setEditing(r);
                setForm({
                  companyName: r.companyName,
                  contactFullName: r.contactFullName,
                  phone: r.phone ?? "",
                  email: r.email ?? "",
                  transportModesNote: r.transportModesNote ?? "",
                  notes: r.notes ?? "",
                });
                setErrors({});
                setDrawerOpen(true);
              }
            : undefined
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
                        companyName: r.companyName,
                        contactFullName: r.contactFullName,
                        phone: r.phone ?? "",
                        email: r.email ?? "",
                        transportModesNote: r.transportModesNote ?? "",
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
                        header: "Kontak Sil",
                        message: `"${r.companyName}" kontağını silmek istediğinize emin misiniz?`,
                        acceptLabel: "Sil",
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
        title={editing ? "Kontağı Düzenle" : "Yeni Lojistik Kontağı"}
        onSave={handleSave}
        saving={saveMutation.isPending}
      >
        <div className="space-y-4">
          <FormErrorSummary errors={errors} />
          <FormField
            label="Firma Adı"
            htmlFor="lg-comp"
            required
            error={errors.companyName}
          >
            <InputText
              id="lg-comp"
              value={form.companyName}
              onChange={(e) =>
                setForm((p) => ({ ...p, companyName: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField
            label="İlgili Kişi"
            htmlFor="lg-person"
            required
            error={errors.contactFullName}
          >
            <InputText
              id="lg-person"
              value={form.contactFullName}
              onChange={(e) =>
                setForm((p) => ({ ...p, contactFullName: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Telefon" htmlFor="lg-phone">
              <InputText
                id="lg-phone"
                value={form.phone ?? ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, phone: e.target.value }))
                }
                className="w-full"
              />
            </FormField>
            <FormField label="E-posta" htmlFor="lg-email" error={errors.email}>
              <InputText
                id="lg-email"
                type="email"
                value={form.email ?? ""}
                onChange={(e) =>
                  setForm((p) => ({ ...p, email: e.target.value }))
                }
                className="w-full"
              />
            </FormField>
          </div>
          <FormField label="Taşıma Modları Notu" htmlFor="lg-modes">
            <InputText
              id="lg-modes"
              value={form.transportModesNote ?? ""}
              onChange={(e) =>
                setForm((p) => ({ ...p, transportModesNote: e.target.value }))
              }
              placeholder="Örn: Karayolu / Komple TIR / Parsiyel"
              className="w-full"
            />
          </FormField>
          <FormField label="Notlar" htmlFor="lg-notes">
            <InputTextarea
              id="lg-notes"
              value={form.notes ?? ""}
              onChange={(e) =>
                setForm((p) => ({ ...p, notes: e.target.value }))
              }
              rows={3}
              autoResize
              className="w-full"
            />
          </FormField>
        </div>
      </DetailDrawer>
    </div>
  );
}

export default function LogisticsPage() {
  return (
    <PermissionGate permission={PERMISSIONS.ExportLogisticsView} pageLevel>
      <LogisticsContent />
    </PermissionGate>
  );
}

